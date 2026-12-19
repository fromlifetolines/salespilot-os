-- ============================================================================
-- SalesPilot OS — Phase 4 v2 真實雙軌帳本 × CSV 快照 × 成交閉環 Migration SQL
-- 執行方式：全選複製貼入 Supabase Dashboard → SQL Editor → 按 Run（可安全重複執行）
-- 安全說明：
--   1. 不影響 Make.com 使用 service_role / sb_secret_ 寫入資料。
--   2. leads.deal_* 與 snooze_until 由網頁人工操作擁有；Make #1 UPSERT 禁止覆蓋。
--   3. ad_performance_snapshots 為 append-only，僅存清洗後匯總統計，禁存原始 CSV 或個資。
-- ============================================================================

-- 0. 前置防呆：確保 public.tenants(tenant_key) 具備 UNIQUE / PRIMARY KEY 約束，才能建立外鍵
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

-- 1. 擴充 public.tenants：新增單位經濟參數（單一來源；0 代表尚未設定，不塞假業績）
ALTER TABLE public.tenants
  ADD COLUMN IF NOT EXISTS unit_economics jsonb
  DEFAULT '{"avg_order_value": 0, "gross_margin_pct": 50, "sales_cycle_days": 14, "currency": "TWD"}'::jsonb;

-- 2. 擴充 public.leads：Phase 4 真實成交閉環 + 48h 防漏接 + Phase 5 離線轉換預留
ALTER TABLE public.leads
  ADD COLUMN IF NOT EXISTS deal_status text NOT NULL DEFAULT 'open'
    CHECK (deal_status IN ('open', 'won', 'lost')),
  ADD COLUMN IF NOT EXISTS deal_value numeric(14,2) NOT NULL DEFAULT 0
    CHECK (deal_value >= 0),
  ADD COLUMN IF NOT EXISTS deal_currency text NOT NULL DEFAULT 'TWD',
  ADD COLUMN IF NOT EXISTS lost_reason text,
  ADD COLUMN IF NOT EXISTS deal_closed_at timestamptz,
  ADD COLUMN IF NOT EXISTS deal_updated_at timestamptz,
  ADD COLUMN IF NOT EXISTS last_customer_message_at timestamptz,
  ADD COLUMN IF NOT EXISTS snooze_until timestamptz,
  -- Phase 5 歸因預留欄位（Phase 4 不強迫於介面填寫）
  ADD COLUMN IF NOT EXISTS utm_source text,
  ADD COLUMN IF NOT EXISTS utm_medium text,
  ADD COLUMN IF NOT EXISTS utm_campaign text,
  ADD COLUMN IF NOT EXISTS utm_content text,
  ADD COLUMN IF NOT EXISTS utm_term text,
  ADD COLUMN IF NOT EXISTS gclid text,
  ADD COLUMN IF NOT EXISTS fbclid text,
  ADD COLUMN IF NOT EXISTS event_id text,
  ADD COLUMN IF NOT EXISTS consent_marketing boolean NOT NULL DEFAULT false;

-- 確保舊資料表若有 updated_at 不存在也不報錯；加上實用索引
CREATE INDEX IF NOT EXISTS idx_leads_tenant_deal_status
  ON public.leads (tenant_key, deal_status, created_at DESC);

-- 3. 擴充 public.ad_campaigns：補選填 utm_content 欄位供切角追蹤
ALTER TABLE public.ad_campaigns
  ADD COLUMN IF NOT EXISTS utm_content text;

-- 4. 新建 public.ad_performance_snapshots（Append-only 廣告報表快照，SHA-256 去重）
CREATE TABLE IF NOT EXISTS public.ad_performance_snapshots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_key text NOT NULL REFERENCES public.tenants(tenant_key) ON DELETE RESTRICT,
  platform text NOT NULL CHECK (platform IN ('meta', 'google', 'other')),
  report_name text,
  date_start date,
  date_end date,
  currency text NOT NULL DEFAULT 'TWD',
  file_hash text NOT NULL,
  result_type_note text,
  summary_metrics jsonb NOT NULL,
  excluded_rows_count integer NOT NULL DEFAULT 0,
  excluded_reasons jsonb DEFAULT '{}'::jsonb,
  imported_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_key, file_hash)
);

CREATE INDEX IF NOT EXISTS idx_ad_snapshots_tenant_platform_date
  ON public.ad_performance_snapshots (tenant_key, platform, date_start DESC);

-- 5. 開啟 RLS 並建立僅限 authenticated 且具租戶存取權的隔離 Policy
ALTER TABLE public.ad_performance_snapshots ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "mt_select_ad_snapshots" ON public.ad_performance_snapshots;
CREATE POLICY "mt_select_ad_snapshots"
  ON public.ad_performance_snapshots FOR SELECT TO authenticated
  USING (public.user_can_access_tenant(tenant_key));

DROP POLICY IF EXISTS "mt_insert_ad_snapshots" ON public.ad_performance_snapshots;
CREATE POLICY "mt_insert_ad_snapshots"
  ON public.ad_performance_snapshots FOR INSERT TO authenticated
  WITH CHECK (public.user_can_access_tenant(tenant_key));

-- 注意：ad_performance_snapshots 採 Append-only 稽核設計，刻意不開放 UPDATE / DELETE 給一般前端使用者。
