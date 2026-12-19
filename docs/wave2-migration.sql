-- ============================================================================
-- SalesPilot OS — 波次 2 Brand Kit × Logo 隔離表 × SEO Profile Migration SQL
-- 執行方式：全選複製貼入 Supabase Dashboard → SQL Editor → 按 Run（可安全重複執行）
-- 安全說明：
--   1. 不更動 Make #1/#2、Edge Function generate-ad-copy 與既有 leads.deal_* / ad_performance_snapshots / audit_snapshots 結構。
--   2. tenants.brand_kit / seo_profile 僅存輕量 JSON，禁止寫入 Base64 圖片。
--   3. Logo 資產獨立存於 public.tenant_brand_assets，防止 tenants 資料列肥大拖慢 Make #1。
--   4. Make #1 後續任何 UPSERT 禁止覆蓋 tenants.brand_kit、tenants.seo_profile 與 tenant_brand_assets。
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

-- 1. 擴充 public.tenants：輕量 Brand Kit 與 SEO Profile JSONB（禁存 Base64 圖片）
ALTER TABLE public.tenants
  ADD COLUMN IF NOT EXISTS brand_kit jsonb NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS seo_profile jsonb NOT NULL DEFAULT '{}'::jsonb;

-- 2. 新建 public.tenant_brand_assets（隔離儲存 Logo，上限約 130KB data URL）
CREATE TABLE IF NOT EXISTS public.tenant_brand_assets (
  tenant_key text NOT NULL REFERENCES public.tenants(tenant_key) ON DELETE CASCADE,
  asset_type text NOT NULL CHECK (asset_type IN ('logo')),
  mime_type text NOT NULL CHECK (mime_type IN ('image/png', 'image/webp', 'image/jpeg')),
  data_url text NOT NULL CHECK (char_length(data_url) <= 180000),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_key, asset_type)
);

-- 3. 開啟 RLS：允許具租戶存取權之 authenticated 帳號管理自己的 Logo（SELECT / INSERT / UPDATE / DELETE）
ALTER TABLE public.tenant_brand_assets ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "mt_select_brand_assets" ON public.tenant_brand_assets;
CREATE POLICY "mt_select_brand_assets"
  ON public.tenant_brand_assets FOR SELECT TO authenticated
  USING (public.user_can_access_tenant(tenant_key));

DROP POLICY IF EXISTS "mt_insert_brand_assets" ON public.tenant_brand_assets;
CREATE POLICY "mt_insert_brand_assets"
  ON public.tenant_brand_assets FOR INSERT TO authenticated
  WITH CHECK (public.user_can_access_tenant(tenant_key));

DROP POLICY IF EXISTS "mt_update_brand_assets" ON public.tenant_brand_assets;
CREATE POLICY "mt_update_brand_assets"
  ON public.tenant_brand_assets FOR UPDATE TO authenticated
  USING (public.user_can_access_tenant(tenant_key))
  WITH CHECK (public.user_can_access_tenant(tenant_key));

DROP POLICY IF EXISTS "mt_delete_brand_assets" ON public.tenant_brand_assets;
CREATE POLICY "mt_delete_brand_assets"
  ON public.tenant_brand_assets FOR DELETE TO authenticated
  USING (public.user_can_access_tenant(tenant_key));
