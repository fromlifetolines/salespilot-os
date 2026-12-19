-- =============================================================================
-- SalesPilot OS — Wave 6B Migration (idempotent / safe to re-run)
-- Real Schema Alignment (from Wave 6A Step 0):
--   - Tenant column : tenant_key text
--   - leads PK      : id bigint (int8)
--   - RLS helper    : public.user_can_access_tenant(text)
--   - Consent field : public.leads.consent_marketing (boolean)
-- Safe guarantees: NO DROP TABLE, NO DELETE FROM, NO TRUNCATE, NO anon grants.
-- Defaults are strictly FAIL-CLOSED: emergency_pause = true, live_send_enabled = false.
-- =============================================================================

-- 0) Pre-flight guards (fail-closed if Wave 1/3 helper missing)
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

-- 1) Automation safety controls per tenant (fail-closed defaults; no frontend DELETE)
CREATE TABLE IF NOT EXISTS public.tenant_automation_controls (
  tenant_key text PRIMARY KEY REFERENCES public.tenants(tenant_key) ON DELETE CASCADE,
  emergency_pause boolean NOT NULL DEFAULT true,
  live_send_enabled boolean NOT NULL DEFAULT false,
  daily_touch_cap_per_lead int NOT NULL DEFAULT 1 CHECK (daily_touch_cap_per_lead BETWEEN 1 AND 5),
  quiet_hours_enabled boolean NOT NULL DEFAULT true,
  quiet_hours_start text NOT NULL DEFAULT '21:00' CHECK (quiet_hours_start ~ '^(?:[01][0-9]|2[0-3]):[0-5][0-9]$'),
  quiet_hours_end text NOT NULL DEFAULT '09:00' CHECK (quiet_hours_end ~ '^(?:[01][0-9]|2[0-3]):[0-5][0-9]$'),
  timezone text NOT NULL DEFAULT 'Asia/Taipei' CHECK (
    timezone IN ('Asia/Taipei', 'Asia/Tokyo', 'Asia/Singapore', 'Asia/Hong_Kong', 'UTC')
  ),
  updated_at timestamptz NOT NULL DEFAULT now()
);

REVOKE ALL ON public.tenant_automation_controls FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.tenant_automation_controls TO authenticated;
GRANT ALL ON public.tenant_automation_controls TO service_role;
ALTER TABLE public.tenant_automation_controls ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "tenant_automation_controls_select" ON public.tenant_automation_controls;
CREATE POLICY "tenant_automation_controls_select"
  ON public.tenant_automation_controls
  FOR SELECT
  TO authenticated
  USING (public.user_can_access_tenant(tenant_key));

DROP POLICY IF EXISTS "tenant_automation_controls_insert" ON public.tenant_automation_controls;
CREATE POLICY "tenant_automation_controls_insert"
  ON public.tenant_automation_controls
  FOR INSERT
  TO authenticated
  WITH CHECK (public.user_can_access_tenant(tenant_key));

DROP POLICY IF EXISTS "tenant_automation_controls_update" ON public.tenant_automation_controls;
CREATE POLICY "tenant_automation_controls_update"
  ON public.tenant_automation_controls
  FOR UPDATE
  TO authenticated
  USING (public.user_can_access_tenant(tenant_key))
  WITH CHECK (public.user_can_access_tenant(tenant_key));

DROP POLICY IF EXISTS "tenant_automation_controls_delete" ON public.tenant_automation_controls;

-- 2) Nurture queue jobs (bigint lead_id FK, server-side writes ONLY via service_role)
CREATE TABLE IF NOT EXISTS public.nurture_queue_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_key text NOT NULL,
  lead_id bigint NOT NULL REFERENCES public.leads(id) ON DELETE CASCADE,
  step_key text NOT NULL CHECK (char_length(step_key) BETWEEN 1 AND 120),
  channel text NOT NULL CHECK (channel IN ('line_push', 'email', 'owner_alert')),
  scheduled_for timestamptz NOT NULL,
  status text NOT NULL CHECK (
    status IN (
      'pending_approval',
      'approved',
      'sending',
      'dry_run',
      'sent',
      'failed',
      'paused_kill_switch',
      'blocked_no_consent',
      'blocked_quiet_hours',
      'blocked_cap',
      'duplicate_skipped',
      'cancelled'
    )
  ),
  idempotency_key text CHECK (idempotency_key IS NULL OR char_length(idempotency_key) <= 200),
  payload_preview jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(payload_preview) = 'object'),
  error_message text CHECK (error_message IS NULL OR char_length(error_message) <= 300),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Active idempotency lock excludes failed/cancelled so retries can recover safely
CREATE UNIQUE INDEX IF NOT EXISTS idx_nurture_jobs_tenant_idem_active
  ON public.nurture_queue_jobs (tenant_key, idempotency_key)
  WHERE idempotency_key IS NOT NULL
    AND idempotency_key <> ''
    AND status NOT IN ('failed', 'cancelled');

CREATE INDEX IF NOT EXISTS idx_nurture_jobs_schedule_lookup
  ON public.nurture_queue_jobs (tenant_key, status, scheduled_for ASC);

-- Read-only for authenticated users; writes strictly through Edge Functions using service_role
REVOKE ALL ON public.nurture_queue_jobs FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.nurture_queue_jobs TO authenticated;
GRANT ALL ON public.nurture_queue_jobs TO service_role;
ALTER TABLE public.nurture_queue_jobs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "nurture_queue_jobs_select" ON public.nurture_queue_jobs;
CREATE POLICY "nurture_queue_jobs_select"
  ON public.nurture_queue_jobs
  FOR SELECT
  TO authenticated
  USING (
    public.user_can_access_tenant(tenant_key)
    AND EXISTS (
      SELECT 1 FROM public.leads l
      WHERE l.id = nurture_queue_jobs.lead_id
        AND l.tenant_key = nurture_queue_jobs.tenant_key
    )
  );

DROP POLICY IF EXISTS "nurture_queue_jobs_insert" ON public.nurture_queue_jobs;
DROP POLICY IF EXISTS "nurture_queue_jobs_update" ON public.nurture_queue_jobs;
DROP POLICY IF EXISTS "nurture_queue_jobs_delete" ON public.nurture_queue_jobs;
