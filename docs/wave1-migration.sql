-- ============================================================================
-- SalesPilot OS — 波次 1 專業防彈層 Migration SQL
-- （追蹤體檢 × 0–100 健檢評分 × 11 產業模板 × 稽核快照留痕）
-- 執行方式：全選複製貼入 Supabase Dashboard → SQL Editor → 按 Run（可安全重複執行）
-- 安全說明：
--   1. 不更動 Make #1/#2、Edge Function generate-ad-copy 與既有 leads.deal_* / ad_performance_snapshots 結構。
--   2. Make #1 後續任何 UPSERT 禁止覆蓋 tenants.industry_key 與 tenants.audit_checks。
--   3. audit_snapshots 採 Append-only 稽核軌跡，僅開放 authenticated 租戶成員 SELECT / INSERT。
-- ============================================================================

-- 0. 前置防呆：確保 public.tenants(tenant_key) 具備 UNIQUE / PRIMARY KEY 約束
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint c
    JOIN pg_class t ON t.oid = c.conrelid
    JOIN pg_namespace n ON n.oid = t.relnamespace
    JOIN pg_attribute a ON a.attrelid = t.oid AND a.attnum = ANY(c.conkey)
    WHERE n.nspname = 'public'
      AND t.relname = 'tenants'
      AND a.attname = 'tenant_key'
      AND c.contype IN ('u', 'p')
      AND array_length(c.conkey, 1) = 1
  ) THEN
    ALTER TABLE public.tenants
      ADD CONSTRAINT tenants_tenant_key_unique UNIQUE (tenant_key);
  END IF;
END $$;

-- 1. 擴充 public.tenants：產業模板鍵與最新草稿檢核狀態（無原始 CSV、無個資）
ALTER TABLE public.tenants
  ADD COLUMN IF NOT EXISTS industry_key text NOT NULL DEFAULT 'general',
  ADD COLUMN IF NOT EXISTS audit_checks jsonb NOT NULL DEFAULT '{}'::jsonb;

-- 2. 新建 public.audit_snapshots（Append-only 正式健檢歷史快照）
CREATE TABLE IF NOT EXISTS public.audit_snapshots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_key text NOT NULL REFERENCES public.tenants(tenant_key) ON DELETE RESTRICT,
  audit_type text NOT NULL CHECK (audit_type IN ('tracking', 'google_ads', 'meta_ads', 'combined')),
  verified_score numeric(5,2) CHECK (verified_score IS NULL OR (verified_score >= 0 AND verified_score <= 100)),
  coverage_pct numeric(5,2) NOT NULL CHECK (coverage_pct >= 0 AND coverage_pct <= 100),
  pass_count integer NOT NULL DEFAULT 0,
  warn_count integer NOT NULL DEFAULT 0,
  fail_count integer NOT NULL DEFAULT 0,
  unverified_count integer NOT NULL DEFAULT 0,
  payload jsonb NOT NULL,
  created_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_audit_snapshots_tenant_type_created
  ON public.audit_snapshots (tenant_key, audit_type, created_at DESC);

-- 3. 開啟 RLS：僅允許 user_can_access_tenant(tenant_key) 之 authenticated 帳號 SELECT / INSERT
ALTER TABLE public.audit_snapshots ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "mt_select_audit_snapshots" ON public.audit_snapshots;
CREATE POLICY "mt_select_audit_snapshots"
  ON public.audit_snapshots FOR SELECT TO authenticated
  USING (public.user_can_access_tenant(tenant_key));

DROP POLICY IF EXISTS "mt_insert_audit_snapshots" ON public.audit_snapshots;
CREATE POLICY "mt_insert_audit_snapshots"
  ON public.audit_snapshots FOR INSERT TO authenticated
  WITH CHECK (public.user_can_access_tenant(tenant_key));

-- 刻意不建立 UPDATE / DELETE policy，維持稽核歷史快照不可竄改。
