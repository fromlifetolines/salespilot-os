-- =============================================================================
-- SalesPilot OS — Wave 6A Migration (idempotent / safe to re-run)
-- Real column types verified against live Supabase OpenAPI schema (Step 0):
--   - public.leads.id         = bigint (int8)
--   - public.leads.tenant_key = text
--   - RLS helper              = public.user_can_access_tenant(text)
--   - Existing consent col    = public.leads.consent_marketing (boolean)
-- Safe guarantees: NO DROP TABLE, NO DELETE FROM, NO TRUNCATE, NO anon grants.
-- =============================================================================

-- 0) Pre-flight guards
DO $$
DECLARE
  has_unique boolean;
BEGIN
  SELECT EXISTS (
    SELECT 1
    FROM pg_constraint c
    JOIN pg_class t ON t.oid = c.conrelid
    JOIN pg_namespace n ON n.oid = t.relnamespace
    JOIN pg_attribute a ON a.attrelid = t.oid AND a.attnum = ANY (c.conkey)
    WHERE n.nspname = 'public'
      AND t.relname = 'tenants'
      AND c.contype IN ('p', 'u')
      AND array_length(c.conkey, 1) = 1
      AND a.attname = 'tenant_key'
  ) INTO has_unique;

  IF NOT has_unique THEN
    ALTER TABLE public.tenants
      ADD CONSTRAINT tenants_tenant_key_unique UNIQUE (tenant_key);
  END IF;
END
$$;

DO $$
BEGIN
  IF to_regprocedure('public.user_can_access_tenant(text)') IS NULL THEN
    RAISE EXCEPTION 'Missing required function public.user_can_access_tenant(text). Please execute docs/phase3-migration.sql first.';
  END IF;
END
$$;

-- 1) Extend public.leads with optional nullable attribution columns (safe for legacy Make #1)
ALTER TABLE public.leads
  ADD COLUMN IF NOT EXISTS utm_source text,
  ADD COLUMN IF NOT EXISTS utm_medium text,
  ADD COLUMN IF NOT EXISTS utm_campaign text,
  ADD COLUMN IF NOT EXISTS utm_content text,
  ADD COLUMN IF NOT EXISTS utm_term text,
  ADD COLUMN IF NOT EXISTS gclid text,
  ADD COLUMN IF NOT EXISTS fbclid text,
  ADD COLUMN IF NOT EXISTS landing_path text,
  ADD COLUMN IF NOT EXISTS referrer_url text,
  ADD COLUMN IF NOT EXISTS attribution_captured_at timestamptz,
  ADD COLUMN IF NOT EXISTS idempotency_key text;

-- Idempotent length CHECK constraints (NOT VALID avoids scanning unexpected legacy rows; new/updated rows strictly enforced)
DO $$
DECLARE
  chk record;
BEGIN
  FOR chk IN
    SELECT * FROM (VALUES
      ('leads_utm_source_len_chk',    'char_length(utm_source) <= 500'),
      ('leads_utm_medium_len_chk',    'char_length(utm_medium) <= 500'),
      ('leads_utm_campaign_len_chk',  'char_length(utm_campaign) <= 500'),
      ('leads_utm_content_len_chk',   'char_length(utm_content) <= 500'),
      ('leads_utm_term_len_chk',      'char_length(utm_term) <= 500'),
      ('leads_gclid_len_chk',         'char_length(gclid) <= 500'),
      ('leads_fbclid_len_chk',        'char_length(fbclid) <= 500'),
      ('leads_landing_path_len_chk',  'char_length(landing_path) <= 500'),
      ('leads_referrer_url_len_chk',  'char_length(referrer_url) <= 500'),
      ('leads_idem_key_len_chk',      'char_length(idempotency_key) <= 200')
    ) AS v(con_name, con_expr)
  LOOP
    IF NOT EXISTS (
      SELECT 1
      FROM pg_constraint c
      JOIN pg_class t ON t.oid = c.conrelid
      JOIN pg_namespace n ON n.oid = t.relnamespace
      WHERE n.nspname = 'public'
        AND t.relname = 'leads'
        AND c.conname = chk.con_name
    ) THEN
      EXECUTE format(
        'ALTER TABLE public.leads ADD CONSTRAINT %I CHECK (%s) NOT VALID',
        chk.con_name,
        chk.con_expr
      );
    END IF;
  END LOOP;
END
$$;

-- Partial unique index excluding NULL and empty string (protects legacy Make #1)
CREATE UNIQUE INDEX IF NOT EXISTS idx_leads_tenant_idem
  ON public.leads (tenant_key, idempotency_key)
  WHERE idempotency_key IS NOT NULL AND idempotency_key <> '';

CREATE INDEX IF NOT EXISTS idx_leads_tenant_utm
  ON public.leads (tenant_key, utm_source, utm_campaign);

-- 2) Topic tags table (matches leads.id bigint + leads.tenant_key text)
CREATE TABLE IF NOT EXISTS public.lead_topic_tags (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_key text NOT NULL,
  lead_id bigint NOT NULL REFERENCES public.leads(id) ON DELETE CASCADE,
  topic_slug text NOT NULL CHECK (topic_slug ~ '^[a-z0-9][a-z0-9_-]{0,63}$'),
  topic_label text NOT NULL CHECK (length(btrim(topic_label)) BETWEEN 1 AND 80),
  source text NOT NULL CHECK (source IN ('manual', 'rule', 'form')),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_key, lead_id, topic_slug)
);

CREATE INDEX IF NOT EXISTS idx_lead_topic_tags_lookup
  ON public.lead_topic_tags (tenant_key, lead_id, created_at DESC);

REVOKE ALL ON public.lead_topic_tags FROM PUBLIC, anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.lead_topic_tags TO authenticated;
GRANT ALL ON public.lead_topic_tags TO service_role;
ALTER TABLE public.lead_topic_tags ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "lead_topic_tags_select" ON public.lead_topic_tags;
CREATE POLICY "lead_topic_tags_select"
  ON public.lead_topic_tags
  FOR SELECT
  TO authenticated
  USING (
    public.user_can_access_tenant(tenant_key)
    AND EXISTS (
      SELECT 1 FROM public.leads l
      WHERE l.id = lead_topic_tags.lead_id
        AND l.tenant_key = lead_topic_tags.tenant_key
    )
  );

DROP POLICY IF EXISTS "lead_topic_tags_insert" ON public.lead_topic_tags;
CREATE POLICY "lead_topic_tags_insert"
  ON public.lead_topic_tags
  FOR INSERT
  TO authenticated
  WITH CHECK (
    public.user_can_access_tenant(tenant_key)
    AND EXISTS (
      SELECT 1 FROM public.leads l
      WHERE l.id = lead_topic_tags.lead_id
        AND l.tenant_key = lead_topic_tags.tenant_key
    )
  );

DROP POLICY IF EXISTS "lead_topic_tags_update" ON public.lead_topic_tags;
CREATE POLICY "lead_topic_tags_update"
  ON public.lead_topic_tags
  FOR UPDATE
  TO authenticated
  USING (
    public.user_can_access_tenant(tenant_key)
    AND EXISTS (
      SELECT 1 FROM public.leads l
      WHERE l.id = lead_topic_tags.lead_id
        AND l.tenant_key = lead_topic_tags.tenant_key
    )
  )
  WITH CHECK (
    public.user_can_access_tenant(tenant_key)
    AND EXISTS (
      SELECT 1 FROM public.leads l
      WHERE l.id = lead_topic_tags.lead_id
        AND l.tenant_key = lead_topic_tags.tenant_key
    )
  );

DROP POLICY IF EXISTS "lead_topic_tags_delete" ON public.lead_topic_tags;
CREATE POLICY "lead_topic_tags_delete"
  ON public.lead_topic_tags
  FOR DELETE
  TO authenticated
  USING (
    public.user_can_access_tenant(tenant_key)
    AND EXISTS (
      SELECT 1 FROM public.leads l
      WHERE l.id = lead_topic_tags.lead_id
        AND l.tenant_key = lead_topic_tags.tenant_key
    )
  );

-- 3) Touch audit & idempotency lock table (shared enums with Wave 6B)
CREATE TABLE IF NOT EXISTS public.lead_touch_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_key text NOT NULL,
  lead_id bigint NOT NULL REFERENCES public.leads(id) ON DELETE CASCADE,
  channel text NOT NULL CHECK (channel IN ('line_reply', 'line_push', 'email', 'owner_alert')),
  template_key text CHECK (template_key IS NULL OR char_length(template_key) <= 120),
  status text NOT NULL CHECK (
    status IN (
      'draft',
      'approved',
      'sending',
      'dry_run',
      'sent',
      'failed',
      'paused_kill_switch',
      'blocked_no_consent',
      'blocked_quiet_hours',
      'blocked_cap',
      'duplicate_skipped'
    )
  ),
  idempotency_key text CHECK (idempotency_key IS NULL OR char_length(idempotency_key) <= 200),
  blocked_reason text CHECK (blocked_reason IS NULL OR char_length(blocked_reason) <= 300),
  actor_user_id uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Active lock excludes dry_run/draft/failed/blocked so dry_run never blocks future real sends
CREATE UNIQUE INDEX IF NOT EXISTS idx_touch_logs_tenant_idem_active
  ON public.lead_touch_logs (tenant_key, idempotency_key)
  WHERE idempotency_key IS NOT NULL
    AND idempotency_key <> ''
    AND status IN ('approved', 'sending', 'sent');

-- High-speed 24-hour cap lookup index
CREATE INDEX IF NOT EXISTS idx_touch_logs_cap_lookup
  ON public.lead_touch_logs (tenant_key, lead_id, channel, created_at DESC)
  WHERE status IN ('sending', 'sent');

-- Read-only for authenticated users; all inserts/locks/updates are server-side via service_role (Wave 6B Edge Function)
REVOKE ALL ON public.lead_touch_logs FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.lead_touch_logs TO authenticated;
GRANT ALL ON public.lead_touch_logs TO service_role;
ALTER TABLE public.lead_touch_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "lead_touch_logs_select" ON public.lead_touch_logs;
CREATE POLICY "lead_touch_logs_select"
  ON public.lead_touch_logs
  FOR SELECT
  TO authenticated
  USING (
    public.user_can_access_tenant(tenant_key)
    AND EXISTS (
      SELECT 1 FROM public.leads l
      WHERE l.id = lead_touch_logs.lead_id
        AND l.tenant_key = lead_touch_logs.tenant_key
    )
  );

-- Explicitly drop any previously created write policies (idempotent hardening)
DROP POLICY IF EXISTS "lead_touch_logs_insert" ON public.lead_touch_logs;
DROP POLICY IF EXISTS "lead_touch_logs_update" ON public.lead_touch_logs;
DROP POLICY IF EXISTS "lead_touch_logs_delete" ON public.lead_touch_logs;

-- =============================================================================
-- 4) Read-only duplicate lead health check SQL (commented out; NO merge/delete)
-- =============================================================================
/*
-- Check duplicate non-empty normalized emails per tenant:
SELECT tenant_key, lower(btrim(email)) AS normalized_email, count(*) AS dup_count, array_agg(id ORDER BY created_at) AS lead_ids
FROM public.leads
WHERE email IS NOT NULL AND btrim(email) <> ''
GROUP BY tenant_key, lower(btrim(email))
HAVING count(*) > 1
ORDER BY dup_count DESC;

-- Check duplicate non-empty LINE User IDs per tenant:
SELECT tenant_key, btrim(line_user_id) AS normalized_line_id, count(*) AS dup_count, array_agg(id ORDER BY created_at) AS lead_ids
FROM public.leads
WHERE line_user_id IS NOT NULL AND btrim(line_user_id) <> ''
GROUP BY tenant_key, btrim(line_user_id)
HAVING count(*) > 1
ORDER BY dup_count DESC;
*/
