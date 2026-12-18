-- ============================================================================
-- SalesPilot OS — Phase 3 多租戶量產架構升級 Migration SQL
-- 執行方式：全選複製貼入 Supabase Dashboard → SQL Editor → 按 Run
-- 說明：不影響 Make.com 使用 service_role / sb_secret_ 寫入資料
-- ============================================================================

-- 1. 擴充 tenants 支援省錢分流設定、產業別、LINE 狀態與安全暫停開關
ALTER TABLE public.tenants
  ADD COLUMN IF NOT EXISTS industry text DEFAULT '顧問與自動化服務',
  ADD COLUMN IF NOT EXISTS routing_config jsonb DEFAULT '{
    "enable_zero_cost_reply": true,
    "intercept_triggers": ["pricing_inquiry", "booking_or_deal", "complaint_negative", "forbidden_word_hit"]
  }'::jsonb,
  ADD COLUMN IF NOT EXISTS line_channel_status text DEFAULT 'connected',
  ADD COLUMN IF NOT EXISTS kill_switch boolean DEFAULT false;

-- 2. 建立 tenant_members 多租戶權限對應表（owner 僅看自己租戶；admin 可管理全部租戶）
CREATE TABLE IF NOT EXISTS public.tenant_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  tenant_key text NOT NULL,
  role text NOT NULL DEFAULT 'owner' CHECK (role IN ('owner', 'admin')),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, tenant_key)
);

-- 3. 建立 ad_campaigns 廣告彈藥庫資料表
CREATE TABLE IF NOT EXISTS public.ad_campaigns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_key text NOT NULL,
  platform text NOT NULL,
  goal text NOT NULL,
  angle text NOT NULL,
  headline text NOT NULL,
  body text NOT NULL,
  cta text NOT NULL,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'ready', 'archived')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_tenant_members_user_id ON public.tenant_members(user_id);
CREATE INDEX IF NOT EXISTS idx_ad_campaigns_tenant_key ON public.ad_campaigns(tenant_key, created_at DESC);

-- 4. 建立 RLS 輔助權限檢查函式（SECURITY DEFINER 避免 RLS 遞迴）
CREATE OR REPLACE FUNCTION public.is_agency_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.tenant_members
    WHERE user_id = auth.uid()
      AND role = 'admin'
  );
$$;

CREATE OR REPLACE FUNCTION public.user_can_access_tenant(target_tenant_key text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.tenant_members
    WHERE user_id = auth.uid()
      AND (role = 'admin' OR tenant_key = target_tenant_key)
  );
$$;

-- 5. 全面開啟五張核心資料表之 RLS
ALTER TABLE public.tenants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tenant_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.approval_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ad_campaigns ENABLE ROW LEVEL SECURITY;

-- 6. 清除舊版寫死 demo_01 或免登入過渡 Policy
DROP POLICY IF EXISTS "demo01_read_tenants" ON public.tenants;
DROP POLICY IF EXISTS "demo01_read_leads" ON public.leads;
DROP POLICY IF EXISTS "demo01_read_tasks" ON public.approval_tasks;
DROP POLICY IF EXISTS "demo01_update_tasks" ON public.approval_tasks;
DROP POLICY IF EXISTS "auth_demo01_select_tenants" ON public.tenants;
DROP POLICY IF EXISTS "auth_demo01_update_tenants" ON public.tenants;
DROP POLICY IF EXISTS "auth_demo01_select_leads" ON public.leads;
DROP POLICY IF EXISTS "auth_demo01_update_leads" ON public.leads;
DROP POLICY IF EXISTS "auth_demo01_select_tasks" ON public.approval_tasks;
DROP POLICY IF EXISTS "auth_demo01_update_tasks" ON public.approval_tasks;

-- 7. 建立多租戶隔離正式 RLS Policies（僅限 authenticated，徹底封鎖 anon）

-- tenant_members：登入者只能看自己的權限列；admin 可管理全部
DROP POLICY IF EXISTS "mt_select_tenant_members" ON public.tenant_members;
CREATE POLICY "mt_select_tenant_members"
  ON public.tenant_members FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_agency_admin());

DROP POLICY IF EXISTS "mt_manage_tenant_members" ON public.tenant_members;
CREATE POLICY "mt_manage_tenant_members"
  ON public.tenant_members FOR ALL TO authenticated
  USING (public.is_agency_admin())
  WITH CHECK (public.is_agency_admin());

-- tenants：依 tenant_members 授權讀寫；僅 admin 可新增客戶租戶
DROP POLICY IF EXISTS "mt_select_tenants" ON public.tenants;
CREATE POLICY "mt_select_tenants"
  ON public.tenants FOR SELECT TO authenticated
  USING (public.user_can_access_tenant(tenant_key));

DROP POLICY IF EXISTS "mt_update_tenants" ON public.tenants;
CREATE POLICY "mt_update_tenants"
  ON public.tenants FOR UPDATE TO authenticated
  USING (public.user_can_access_tenant(tenant_key))
  WITH CHECK (public.user_can_access_tenant(tenant_key));

DROP POLICY IF EXISTS "mt_insert_tenants" ON public.tenants;
CREATE POLICY "mt_insert_tenants"
  ON public.tenants FOR INSERT TO authenticated
  WITH CHECK (public.is_agency_admin());

-- leads：依 tenant_members 隔離
DROP POLICY IF EXISTS "mt_select_leads" ON public.leads;
CREATE POLICY "mt_select_leads"
  ON public.leads FOR SELECT TO authenticated
  USING (public.user_can_access_tenant(tenant_key));

DROP POLICY IF EXISTS "mt_write_leads" ON public.leads;
CREATE POLICY "mt_write_leads"
  ON public.leads FOR UPDATE TO authenticated
  USING (public.user_can_access_tenant(tenant_key))
  WITH CHECK (public.user_can_access_tenant(tenant_key));

-- approval_tasks：依 tenant_members 隔離
DROP POLICY IF EXISTS "mt_select_approval_tasks" ON public.approval_tasks;
CREATE POLICY "mt_select_approval_tasks"
  ON public.approval_tasks FOR SELECT TO authenticated
  USING (public.user_can_access_tenant(tenant_key));

DROP POLICY IF EXISTS "mt_update_approval_tasks" ON public.approval_tasks;
CREATE POLICY "mt_update_approval_tasks"
  ON public.approval_tasks FOR UPDATE TO authenticated
  USING (public.user_can_access_tenant(tenant_key))
  WITH CHECK (public.user_can_access_tenant(tenant_key));

-- ad_campaigns：依 tenant_members 完整 CRUD 隔離
DROP POLICY IF EXISTS "mt_all_ad_campaigns" ON public.ad_campaigns;
CREATE POLICY "mt_all_ad_campaigns"
  ON public.ad_campaigns FOR ALL TO authenticated
  USING (public.user_can_access_tenant(tenant_key))
  WITH CHECK (public.user_can_access_tenant(tenant_key));

-- ============================================================================
-- 8. 【必做】將您自己的老闆／代理商帳號綁定為 admin（請把下方信箱改成您的登入信箱後執行一次）
-- ============================================================================
-- INSERT INTO public.tenant_members (user_id, tenant_key, role)
-- SELECT id, 'demo_01', 'admin'
-- FROM auth.users
-- WHERE email = 'YOUR_ADMIN_EMAIL@example.com'
-- ON CONFLICT (user_id, tenant_key) DO UPDATE SET role = 'admin';
