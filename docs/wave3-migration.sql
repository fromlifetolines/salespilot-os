-- =============================================================================
-- SalesPilot OS — Wave 3 Migration (idempotent / safe to re-run)
-- Creates isolated `public.tenant_lifecycle_configs` without modifying `tenants`.
-- Pre-requisites: Wave 1 migration (`public.user_can_access_tenant(text)`).
-- =============================================================================

-- 1) Pre-flight guard: ensure `public.tenants(tenant_key)` has a single-column PK/UNIQUE constraint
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

-- 2) Pre-flight guard: ensure `public.user_can_access_tenant(text)` exists
DO $$
BEGIN
  IF to_regprocedure('public.user_can_access_tenant(text)') IS NULL THEN
    RAISE EXCEPTION 'Missing required function public.user_can_access_tenant(text). Please execute docs/wave1-migration.sql first.';
  END IF;
END
$$;

-- 3) Create `public.tenant_lifecycle_configs` (web-owned, Make #1 never reads or overwrites)
CREATE TABLE IF NOT EXISTS public.tenant_lifecycle_configs (
  tenant_key text PRIMARY KEY REFERENCES public.tenants(tenant_key) ON DELETE CASCADE,
  enabled_sequences jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(enabled_sequences) = 'object'),
  handoff_sla jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(handoff_sla) = 'object'),
  segment_notes jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(segment_notes) = 'object'),
  hygiene_checks jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(hygiene_checks) = 'object'),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 4) Row-Level Security (authenticated tenant members only)
ALTER TABLE public.tenant_lifecycle_configs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "tenant_lifecycle_configs_select" ON public.tenant_lifecycle_configs;
CREATE POLICY "tenant_lifecycle_configs_select"
  ON public.tenant_lifecycle_configs
  FOR SELECT
  TO authenticated
  USING (public.user_can_access_tenant(tenant_key));

DROP POLICY IF EXISTS "tenant_lifecycle_configs_insert" ON public.tenant_lifecycle_configs;
CREATE POLICY "tenant_lifecycle_configs_insert"
  ON public.tenant_lifecycle_configs
  FOR INSERT
  TO authenticated
  WITH CHECK (public.user_can_access_tenant(tenant_key));

DROP POLICY IF EXISTS "tenant_lifecycle_configs_update" ON public.tenant_lifecycle_configs;
CREATE POLICY "tenant_lifecycle_configs_update"
  ON public.tenant_lifecycle_configs
  FOR UPDATE
  TO authenticated
  USING (public.user_can_access_tenant(tenant_key))
  WITH CHECK (public.user_can_access_tenant(tenant_key));

DROP POLICY IF EXISTS "tenant_lifecycle_configs_delete" ON public.tenant_lifecycle_configs;
CREATE POLICY "tenant_lifecycle_configs_delete"
  ON public.tenant_lifecycle_configs
  FOR DELETE
  TO authenticated
  USING (public.user_can_access_tenant(tenant_key));
