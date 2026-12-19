import { lazy, Suspense, useState } from 'react';
import {
  ArrowRight,
  Building2,
  Check,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  Plus,
  ShieldAlert,
  Users,
} from 'lucide-react';
import { INDUSTRY_TEMPLATES } from '../../data/industryTemplates';
import type {
  CreateTenantWizardPayload,
  LiveDispatchResult,
} from '../../services/supabaseAdapter';
import type {
  RouteTabId,
  Tenant,
} from '../../types/salespilot';

const SalesKitTab = lazy(() =>
  import('./SalesKitTab').then((m) => ({ default: m.SalesKitTab })),
);
const ScreenshotFramerTab = lazy(() =>
  import('./ScreenshotFramerTab').then((m) => ({ default: m.ScreenshotFramerTab })),
);

function maskEmailForDemo(email: string): string {
  const trimmed = email.trim();
  const atIdx = trimmed.indexOf('@');
  if (atIdx <= 0) return '***';
  const local = trimmed.slice(0, atIdx);
  const domain = trimmed.slice(atIdx + 1);
  const dotIdx = domain.lastIndexOf('.');
  const tld = dotIdx >= 0 ? domain.slice(dotIdx) : '.com';
  return `${local[0]}***@***${tld}`;
}

interface AgencyAdminViewProps {
  tenants: Tenant[];
  activeTenantId: string;
  adminEmail: string;
  isLiveMode: boolean;
  onSelectTenantAndOpen: (tenantId: string, targetTab?: RouteTabId) => void;
  onNavigate?: (tab: RouteTabId) => void;
  onCreateTenant: (payload: CreateTenantWizardPayload) => Promise<LiveDispatchResult>;
}

export function AgencyAdminView({
  tenants,
  activeTenantId,
  adminEmail,
  isLiveMode,
  onSelectTenantAndOpen,
  onNavigate,
  onCreateTenant,
}: AgencyAdminViewProps) {
  const [adminSubTab, setAdminSubTab] = useState<'tenants' | 'saleskit' | 'framer'>('tenants');
  const [companyName, setCompanyName] = useState('');
  const [tenantKey, setTenantKey] = useState('');
  const [industryIdx, setIndustryIdx] = useState(0);
  const [bossEmail, setBossEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitResult, setSubmitResult] = useState<LiveDispatchResult | null>(null);
  const [createdProvisionCard, setCreatedProvisionCard] = useState<{
    name: string;
    tenantKey: string;
    bossEmail: string;
    industry: string;
  } | null>(null);
  const [copiedKeyCard, setCopiedKeyCard] = useState(false);
  const [hideAdminEmail, setHideAdminEmail] = useState(false);

  const selectedPreset = INDUSTRY_TEMPLATES[industryIdx] ?? INDUSTRY_TEMPLATES[0];

  const handleSubmitWizard = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitResult(null);

    const cleanKey = tenantKey.trim().toLowerCase();
    if (!/^[a-z0-9_]{3,32}$/.test(cleanKey)) {
      setSubmitResult({
        ok: false,
        message:
          '建立失敗，tenant_key 格式不符合規範，請使用 3 至 32 碼小寫英文、數字或底線（例如 clinic_02）。',
      });
      return;
    }

    setSubmitting(true);
    const res = await onCreateTenant({
      name: companyName.trim(),
      tenantKey: cleanKey,
      industry: selectedPreset.label,
      industryKey: selectedPreset.key,
      complianceLevel: selectedPreset.complianceLevel,
      forbiddenWords: [...selectedPreset.forbiddenWords],
      bossEmail: bossEmail.trim(),
    });
    setSubmitting(false);
    setSubmitResult(res);

    if (res.ok) {
      setCreatedProvisionCard({
        name: companyName.trim(),
        tenantKey: cleanKey,
        bossEmail: bossEmail.trim(),
        industry: selectedPreset.label,
      });
      setCompanyName('');
      setTenantKey('');
      setBossEmail('');
    }
  };

  const buildProvisionText = (card: {
    name: string;
    tenantKey: string;
    bossEmail: string;
    industry: string;
  }) => {
    const prefix = `SP_${card.tenantKey.toUpperCase()}`;
    return [
      `# ${card.name}（${card.tenantKey}）Make.com 開通變數設定卡`,
      `# 產業：${card.industry}`,
      `${prefix}_TENANT_KEY=${card.tenantKey}`,
      `${prefix}_LINE_CHANNEL_TOKEN=<填入該客戶 LINE Channel Access Token>`,
      `${prefix}_MAKE_SCENARIO_1_NAME=SalesPilot #1 [${card.tenantKey}] LINE進線與AI草稿`,
      `${prefix}_MAKE_SCENARIO_2_NAME=SalesPilot #2 [${card.tenantKey}] 核准發送LINE回覆`,
      ``,
      `-- Supabase SQL（在 Authentication 建立老闆帳號 ${card.bossEmail} 後執行）：`,
      `INSERT INTO public.tenant_members (user_id, tenant_key, role)`,
      `SELECT id, '${card.tenantKey}', 'owner' FROM auth.users WHERE email = '${card.bossEmail}'`,
      `ON CONFLICT (user_id, tenant_key) DO UPDATE SET role = 'owner';`,
    ].join('\n');
  };

  const handleCopyProvisionCard = async () => {
    if (!createdProvisionCard) return;
    try {
      await navigator.clipboard.writeText(buildProvisionText(createdProvisionCard));
      setCopiedKeyCard(true);
      window.setTimeout(() => setCopiedKeyCard(false), 2000);
    } catch {
      // Clipboard fallback ignored
    }
  };

  return (
    <div className="mx-auto w-full max-w-[1440px] space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-hairline pb-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="mono-metric text-[11px] font-semibold tracking-wider text-ink-subtle">
              AGENCY ADMIN CENTER
            </span>
            <span className="sp-badge border border-semantic-success/30 bg-semantic-success-bg text-semantic-success mono-metric">
              授權管理員：{hideAdminEmail ? maskEmailForDemo(adminEmail) : adminEmail}
            </span>
            <button
              type="button"
              onClick={() => setHideAdminEmail((prev) => !prev)}
              className="inline-flex min-h-[28px] items-center gap-1 rounded-sm border border-transparent bg-transparent px-2 text-[11px] font-medium text-ink-muted hover:bg-surface-2 hover:text-ink active:scale-[0.98]"
            >
              {hideAdminEmail ? (
                <>
                  <Eye className="h-3 w-3" />
                  顯示信箱
                </>
              ) : (
                <>
                  <EyeOff className="h-3 w-3" />
                  隱藏信箱
                </>
              )}
            </button>
          </div>
          <h1 className="mt-1 text-[24px] font-semibold tracking-[-0.025em] text-ink">
            代理商管理中心（多租戶量產）
          </h1>
          <p className="mt-1 text-[13px] text-ink-muted">
            檢視並一鍵切換全部客戶工作區，或透過 3 分鐘開通精靈建立新客戶租戶與 Make.com 變數命名卡。
          </p>
        </div>
      </div>

      {/* Subtab Navigation: 3 Bottom-Border Tabs (Lazy-loaded internal tools) */}
      <nav
        aria-label="代理商管理中心子分頁"
        className="flex items-center gap-5 overflow-x-auto border-b border-hairline"
      >
        {[
          { id: 'tenants', label: '多租戶管理' },
          { id: 'saleskit', label: 'Sales Kit 武器庫' },
          { id: 'framer', label: '真實截圖裝框器' },
        ].map((tab) => {
          const active = adminSubTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              aria-current={active ? 'page' : undefined}
              onClick={() => setAdminSubTab(tab.id as 'tenants' | 'saleskit' | 'framer')}
              className={`min-h-[44px] shrink-0 whitespace-nowrap border-b-2 px-1 text-[13px] font-medium transition-colors md:min-h-[38px] ${
                active
                  ? 'border-primary text-ink'
                  : 'border-transparent text-ink-muted hover:text-ink'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </nav>

      {adminSubTab === 'saleskit' ? (
        <Suspense
          fallback={
            <div className="space-y-3" aria-busy="true" aria-label="載入 Sales Kit 武器庫">
              <div className="h-32 animate-pulse rounded-md border border-hairline bg-surface-2" />
              <div className="h-64 animate-pulse rounded-md border border-hairline bg-surface-2" />
            </div>
          }
        >
          <SalesKitTab tenants={tenants} isLiveMode={isLiveMode} onNavigate={onNavigate} />
        </Suspense>
      ) : adminSubTab === 'framer' ? (
        <Suspense
          fallback={
            <div className="space-y-3" aria-busy="true" aria-label="載入真實截圖裝框器">
              <div className="h-16 animate-pulse rounded-md border border-hairline bg-surface-2" />
              <div className="h-80 animate-pulse rounded-md border border-hairline bg-surface-2" />
            </div>
          }
        >
          <ScreenshotFramerTab tenants={tenants} />
        </Suspense>
      ) : (
        <>
      {/* Multi-Tenant Client List */}
      <section aria-label="客戶租戶列表與一鍵切換" className="sp-card p-5">
        <div className="flex items-center justify-between border-b border-hairline pb-3">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-ink" />
            <h2 className="text-[16px] font-semibold text-ink">
              已開通客戶列表（{tenants.length} 家）
            </h2>
          </div>
          <span className="mono-metric text-[11px] text-ink-subtle">
            {isLiveMode ? 'Supabase tenants（RLS 多租戶隔離）' : 'DEMO 本機範例'}
          </span>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {tenants.map((tenant) => {
            const isActive = tenant.id === activeTenantId;
            return (
              <article
                key={tenant.id}
                className={`flex flex-col justify-between rounded-md border p-4 ${
                  isActive ? 'border-primary bg-surface-1' : 'border-hairline bg-canvas'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Building2 className="h-4 w-4 shrink-0 text-ink-muted" />
                      <h3 className="text-[15px] font-semibold text-ink">{tenant.name}</h3>
                    </div>
                    <span className="mono-metric rounded-xs border border-hairline bg-canvas px-1.5 py-0.5 text-[11px] text-ink-muted">
                      {tenant.tenantKey ?? tenant.id}
                    </span>
                  </div>
                  <p className="mt-1 text-[12px] text-ink-muted">{tenant.industry}</p>
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    <span
                      className={`sp-badge border text-[11px] ${
                        tenant.complianceLevel === 'high-risk'
                          ? 'border-semantic-error-border bg-semantic-error-bg text-semantic-error'
                          : 'border-hairline bg-surface-1 text-ink-muted'
                      }`}
                    >
                      {tenant.complianceLevel === 'high-risk' ? '高風險硬鎖' : '一般合規'}
                    </span>
                    <span className="sp-badge border border-hairline bg-canvas text-[11px] text-ink-muted">
                      {tenant.routingConfig?.enableZeroCostReply !== false
                        ? '0 元秒回：開'
                        : '0 元秒回：關'}
                    </span>
                    {tenant.killSwitch && (
                      <span className="sp-badge border border-semantic-error-border bg-semantic-error-bg text-[11px] text-semantic-error">
                        已暫停回覆
                      </span>
                    )}
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between gap-2 border-t border-hairline pt-3">
                  <span className="text-[11px] font-medium text-ink-subtle">
                    {isActive ? '目前檢視中' : '點擊切換全部 4 頁資料'}
                  </span>
                  <button
                    type="button"
                    onClick={() => onSelectTenantAndOpen(tenant.id, 'command')}
                    className={
                      isActive
                        ? 'sp-btn-secondary h-[32px] px-3 text-[12px]'
                        : 'sp-btn-primary h-[32px] px-3 text-[12px]'
                    }
                  >
                    {isActive ? '前往指揮台' : '切換檢視此客戶'}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* 3-Minute New Client Onboarding Wizard */}
      <section aria-label="3 分鐘新增客戶精靈" className="sp-card p-5">
        <div className="border-b border-hairline pb-3">
          <h2 className="text-[16px] font-semibold text-ink">3 分鐘新增客戶精靈</h2>
          <p className="mt-0.5 text-[13px] text-ink-muted">
            建立新企業租戶並自動載入產業推薦禁語包，完成後立即產出該客戶專屬 Make.com 開通變數卡與權限 SQL。
          </p>
        </div>

        <form onSubmit={handleSubmitWizard} className="mt-4 space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label htmlFor="wizard-name" className="mb-1.5 block text-[12px] font-medium text-ink">
                新客戶公司／品牌名稱
              </label>
              <input
                id="wizard-name"
                type="text"
                required
                disabled={submitting}
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                placeholder="例如：星辰美學牙醫診所"
                className="h-[40px] w-full rounded-sm border border-hairline-strong bg-canvas px-3 text-[13px] text-ink"
              />
            </div>

            <div>
              <label htmlFor="wizard-key" className="mb-1.5 block text-[12px] font-medium text-ink">
                租戶代碼 tenant_key（小寫英數與底線）
              </label>
              <input
                id="wizard-key"
                type="text"
                required
                disabled={submitting}
                value={tenantKey}
                onChange={(e) => setTenantKey(e.target.value)}
                placeholder="例如：clinic_02"
                className="h-[40px] w-full rounded-sm border border-hairline-strong bg-canvas px-3 text-[13px] text-ink mono-metric"
              />
            </div>

            <div>
              <label htmlFor="wizard-industry" className="mb-1.5 block text-[12px] font-medium text-ink">
                產業別（自動套用推薦禁語包與合規等級）
              </label>
              <select
                id="wizard-industry"
                disabled={submitting}
                value={industryIdx}
                onChange={(e) => setIndustryIdx(Number(e.target.value))}
                className="min-h-[44px] w-full rounded-sm border border-hairline-strong bg-canvas px-3 text-[16px] text-ink md:min-h-[40px] md:text-[13px]"
              >
                {INDUSTRY_TEMPLATES.map((preset, idx) => (
                  <option key={preset.key} value={idx}>
                    {preset.label}（
                    {preset.complianceMode === 'strict' ? '高風險硬鎖' : '一般合規'}）
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="wizard-email" className="mb-1.5 block text-[12px] font-medium text-ink">
                客戶老闆登入 Email（用於產出 tenant_members 綁定 SQL）
              </label>
              <input
                id="wizard-email"
                type="email"
                required
                disabled={submitting}
                value={bossEmail}
                onChange={(e) => setBossEmail(e.target.value)}
                placeholder="owner@clinic02.com.tw"
                className="h-[40px] w-full rounded-sm border border-hairline-strong bg-canvas px-3 text-[13px] text-ink"
              />
            </div>
          </div>

          <div className="rounded-md border border-hairline bg-surface-1 p-3 text-[12px]">
            <span className="font-semibold text-ink">將自動帶入之產業推薦禁語包：</span>
            <span className="mono-metric ml-1 text-semantic-error">
              {selectedPreset.forbiddenWords.join('、')}
            </span>
          </div>

          {submitResult && (
            <div
              role="status"
              className={`flex items-center gap-2 rounded-sm border px-3 py-2.5 text-[12px] font-medium ${
                submitResult.ok
                  ? 'border-semantic-success/30 bg-semantic-success-bg text-semantic-success'
                  : 'border-semantic-error-border bg-semantic-error-bg text-semantic-error'
              }`}
            >
              {submitResult.ok ? (
                <CheckCircle2 className="h-4 w-4 shrink-0" />
              ) : (
                <ShieldAlert className="h-4 w-4 shrink-0" />
              )}
              <span>{submitResult.message}</span>
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={submitting}
              aria-disabled={submitting}
              className="sp-btn-primary min-h-[42px] md:min-h-[36px]"
            >
              <Plus className="h-4 w-4" />
              {submitting ? '正在寫入新租戶...' : '建立新客戶並產生 Make 開通卡'}
            </button>
          </div>
        </form>

        {createdProvisionCard && (
          <div className="mt-5 rounded-md border border-hairline-strong bg-surface-1 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-[14px] font-semibold text-ink">
                {createdProvisionCard.name} — Make.com 開通變數設定卡（集中式前綴命名）
              </h3>
              <button
                type="button"
                onClick={() => void handleCopyProvisionCard()}
                className="sp-btn-secondary h-[30px] text-[12px]"
              >
                {copiedKeyCard ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-semantic-success" />
                    已複製設定卡
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    複製變數卡與 SQL
                  </>
                )}
              </button>
            </div>
            <pre className="mt-3 overflow-x-auto rounded-sm border border-hairline bg-canvas p-3 text-[12px] leading-relaxed text-ink mono-metric">
              {buildProvisionText(createdProvisionCard)}
            </pre>
          </div>
        )}
      </section>

      <div className="flex justify-end border-t border-hairline pt-4 text-[12px]">
        <a
          href="./lp/"
          target="_blank"
          rel="noopener noreferrer"
          className="text-ink-muted hover:text-ink hover:underline"
        >
          預覽公開官網門面（./lp/）
        </a>
      </div>
        </>
      )}
    </div>
  );
}
