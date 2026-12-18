import { useEffect, useState } from 'react';
import {
  Activity,
  CheckCircle2,
  Database,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Save,
  ShieldCheck,
  Webhook,
} from 'lucide-react';
import type {
  IntegrationPreview,
  TenantWorkspaceBundle,
} from '../../types/salespilot';
import { formatNtd } from '../../utils/format';

interface IntegrationsViewProps {
  bundle: TenantWorkspaceBundle;
  dataMode: 'mock' | 'supabase';
  onUpdateIntegrations: (patch: Partial<IntegrationPreview>) => void;
}

function maskSecretInput(raw: string, prefix: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return `${prefix}••••••••••••sandbox`;
  if (trimmed.includes('••••')) return trimmed;
  const tail = trimmed.slice(-4);
  return `${prefix}••••••••••••${tail}`;
}

export function IntegrationsView({
  bundle,
  dataMode,
  onUpdateIntegrations,
}: IntegrationsViewProps) {
  const { tenant } = bundle;
  const { integrations } = tenant;

  const [llmProvider, setLlmProvider] = useState(integrations.byokLlmProvider);
  const [llmKeyInput, setLlmKeyInput] = useState(integrations.byokKeyMasked);
  const [lineTokenInput, setLineTokenInput] = useState(
    integrations.lineChannelTokenMasked ?? 'line_oa_••••••••••••mock',
  );
  const [budgetCapNtd, setBudgetCapNtd] = useState(
    integrations.monthlyBudgetCapNtd ?? 3000,
  );
  const [showMaskedValues, setShowMaskedValues] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);
  const [webhookTestMsg, setWebhookTestMsg] = useState<string | null>(null);

  useEffect(() => {
    setLlmProvider(integrations.byokLlmProvider);
    setLlmKeyInput(integrations.byokKeyMasked);
    setLineTokenInput(integrations.lineChannelTokenMasked ?? 'line_oa_••••••••••••mock');
    setBudgetCapNtd(integrations.monthlyBudgetCapNtd ?? 3000);
    setSaveFeedback(null);
    setWebhookTestMsg(null);
    // Reset local form feedback only when switching tenants
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tenant.id]);

  const handleSaveByok = (e: React.FormEvent) => {
    e.preventDefault();
    const maskedLlm = maskSecretInput(llmKeyInput, 'key_');
    const maskedLine = maskSecretInput(lineTokenInput, 'line_oa_');
    onUpdateIntegrations({
      byokLlmProvider: llmProvider,
      byokKeyMasked: maskedLlm,
      lineChannelTokenMasked: maskedLine,
      monthlyBudgetCapNtd: Math.max(500, Math.round(budgetCapNtd)),
    });
    setLlmKeyInput(maskedLlm);
    setLineTokenInput(maskedLine);
    setSaveFeedback(
      `已儲存 ${tenant.shortName} 的 BYOK 遮罩設定與月預算硬熔斷上限（${formatNtd(
        Math.max(500, Math.round(budgetCapNtd)),
      )}）至本機沙盒。`,
    );
  };

  const handleSimulateWebhookPing = () => {
    const latency = 38 + Math.floor(Math.random() * 26);
    setWebhookTestMsg(
      `Webhook 模擬驗簽通過（HTTP 200 · ${latency}ms · 0 輪詢即時觸發 · Break 重試策略已就緒）`,
    );
  };

  return (
    <div className="mx-auto w-full max-w-[1440px] space-y-5">
      {/* Header + Phase 1/2 Mode Banner */}
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-hairline pb-4">
        <div>
          <span className="mono-metric text-[11px] font-semibold tracking-wider text-ink-subtle">
            5. INTEGRATIONS &amp; BYOK
          </span>
          <h1 className="mt-1 text-[24px] font-semibold tracking-[-0.025em] text-ink">
            系統接線與 BYOK 設定預覽
          </h1>
          <p className="mt-1 text-[13px] text-ink-muted">
            黑盒 Make.com 接線狀態、Supabase 多租戶隔離契約與企業主自有金鑰（BYOK）預算熔斷控管。
          </p>
        </div>

        <span className="sp-badge border border-accent-action/30 bg-canvas px-3 py-1.5 text-[12px] font-semibold text-accent-action mono-metric">
          Phase 1 沙盒模擬模式｜Phase 2 一鍵切換正式雲端
        </span>
      </div>

      {/* Black-box Make.com & Supabase Cards */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Make.com Black-box Hub */}
        <section aria-label="Make.com 黑盒中樞狀態" className="sp-card p-5">
          <div className="flex items-start justify-between gap-2 border-b border-hairline pb-3">
            <div className="flex items-center gap-2">
              <Webhook className="h-4 w-4 text-ink" />
              <h2 className="text-[16px] font-semibold text-ink">Make.com 黑盒中樞連線狀態</h2>
            </div>
            <span className="sp-badge border border-semantic-success/30 bg-semantic-success-bg text-semantic-success mono-metric">
              Webhook 就緒
            </span>
          </div>

          <p className="mt-3 text-[13px] leading-relaxed text-ink-muted">
            依 SPEC.md 原則，底層工作流維持黑盒封裝（不暴露複雜節點畫布給企業主），僅開放核心可靠性與熔斷狀態檢視：
          </p>

          <dl className="mt-3.5 space-y-2 text-[13px]">
            <div className="flex items-center justify-between rounded-sm border border-hairline bg-surface-1 px-3 py-2">
              <dt className="font-medium text-ink">觸發架構</dt>
              <dd className="mono-metric text-[12px] font-semibold text-semantic-success">
                0 輪詢 Webhook 架構（即時推播）
              </dd>
            </div>

            <div className="flex items-center justify-between rounded-sm border border-hairline bg-surface-1 px-3 py-2">
              <dt className="font-medium text-ink">異常保護策略</dt>
              <dd className="flex items-center gap-2">
                <span className="mono-metric text-[12px] font-semibold text-ink">
                  {integrations.makeBreakRetryEnabled !== false
                    ? 'Break 異常重試開啟'
                    : 'Break 重試暫停'}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateIntegrations({
                      makeBreakRetryEnabled: !(integrations.makeBreakRetryEnabled !== false),
                    })
                  }
                  className="h-[24px] rounded-xs border border-hairline bg-canvas px-2 text-[11px] font-medium text-ink-muted hover:text-ink"
                >
                  切換
                </button>
              </dd>
            </div>

            <div className="flex items-center justify-between rounded-sm border border-hairline bg-surface-1 px-3 py-2">
              <dt className="font-medium text-ink">付費廣告 API 權限鎖</dt>
              <dd className="mono-metric text-[12px] font-semibold text-semantic-warning">
                {integrations.adAccountMode === 'paused_locked'
                  ? 'PAUSED 安全鎖（禁止自動扣款）'
                  : 'Read-Only 稽核模式'}
              </dd>
            </div>
          </dl>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={handleSimulateWebhookPing}
              className="sp-btn-secondary h-[32px] text-[12px]"
            >
              <Activity className="h-3.5 w-3.5" />
              模擬 Webhook 驗簽連線測試
            </button>
          </div>

          {webhookTestMsg && (
            <div
              role="status"
              className="mt-3 flex items-center gap-1.5 rounded-sm border border-semantic-success/30 bg-semantic-success-bg px-3 py-2 text-[12px] font-medium text-semantic-success"
            >
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
              <span>{webhookTestMsg}</span>
            </div>
          )}
        </section>

        {/* Supabase Multi-Tenant Isolation */}
        <section aria-label="Supabase 多租戶隔離狀態" className="sp-card p-5">
          <div className="flex items-start justify-between gap-2 border-b border-hairline pb-3">
            <div className="flex items-center gap-2">
              <Database className="h-4 w-4 text-ink" />
              <h2 className="text-[16px] font-semibold text-ink">
                Supabase 多租戶隔離與資料抽象層
              </h2>
            </div>
            <span className="mono-metric sp-badge border border-hairline bg-surface-1 text-ink">
              VITE_DATA_MODE={dataMode}
            </span>
          </div>

          <p className="mt-3 text-[13px] leading-relaxed text-ink-muted">
            全站 6 大頁面皆透過統一的 <code className="mono-metric text-[12px]">dataAdapter.ts</code>{' '}
            介面讀寫，Phase 2 切換至 Supabase 雲端資料庫時 UI 零重寫。
          </p>

          <div className="mt-3.5 space-y-2 text-[12px]">
            <div className="flex items-center justify-between rounded-sm border border-hairline bg-surface-1 px-3 py-2">
              <span className="font-medium text-ink">Row-Level Security（RLS）隔離鍵</span>
              <span className="mono-metric font-semibold text-accent-action">
                tenant_id = &quot;{tenant.id}&quot;
              </span>
            </div>

            <div className="flex items-center justify-between rounded-sm border border-hairline bg-surface-1 px-3 py-2">
              <span className="font-medium text-ink">LINE 驗簽與防重去重層</span>
              <span className="mono-metric text-ink-muted">
                Supabase Edge Function（Phase 2 預留）
              </span>
            </div>

            <div className="flex items-center justify-between rounded-sm border border-hairline bg-surface-1 px-3 py-2">
              <span className="font-medium text-ink">合規審核日誌與個資法第 8 條留痕</span>
              <span className="inline-flex items-center gap-1 font-semibold text-semantic-success">
                <ShieldCheck className="h-3.5 w-3.5" />
                不可篡改 Append-Only 設計
              </span>
            </div>
          </div>
        </section>
      </div>

      {/* BYOK Credentials & Monthly Hard Budget Circuit Breaker */}
      <section aria-label="企業主 BYOK 金鑰與預算熔斷設定" className="sp-card p-5">
        <div className="flex flex-wrap items-start justify-between gap-2 border-b border-hairline pb-3">
          <div className="flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-ink" />
            <div>
              <h2 className="text-[16px] font-semibold text-ink">
                企業主 BYOK 自有金鑰與月預算硬熔斷設定
              </h2>
              <p className="mt-0.5 text-[12px] text-ink-muted">
                LLM API、LINE OA 與廣告帳單完全歸屬客戶自有帳號，平台不代墊變動費用。
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowMaskedValues((prev) => !prev)}
            className="inline-flex h-[30px] items-center gap-1 rounded-sm border border-hairline bg-surface-1 px-2.5 text-[12px] font-medium text-ink-muted hover:text-ink"
          >
            {showMaskedValues ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            {showMaskedValues ? '隱藏遮罩值' : '檢視遮罩值'}
          </button>
        </div>

        <form onSubmit={handleSaveByok} className="mt-4 space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label htmlFor="byok-line-token" className="mb-1 block text-[12px] font-medium text-ink">
                LINE Channel Access Token（BYOK）
              </label>
              <input
                id="byok-line-token"
                type={showMaskedValues ? 'text' : 'password'}
                value={lineTokenInput}
                onChange={(e) => setLineTokenInput(e.target.value)}
                placeholder="貼上測試用 LINE Channel Token（存檔自動遮罩）"
                className="h-[36px] w-full rounded-sm border border-hairline-strong bg-canvas px-3 text-[13px] mono-metric"
              />
            </div>

            <div>
              <label htmlFor="byok-llm-provider" className="mb-1 block text-[12px] font-medium text-ink">
                LLM 供應商選擇
              </label>
              <select
                id="byok-llm-provider"
                value={llmProvider}
                onChange={(e) => setLlmProvider(e.target.value)}
                className="h-[36px] w-full rounded-sm border border-hairline-strong bg-canvas px-3 text-[13px] text-ink"
              >
                <option value="Gemini 2.5 Flash (BYOK)">Gemini 2.5 Flash (BYOK)</option>
                <option value="Gemini 2.5 Pro (BYOK)">Gemini 2.5 Pro (BYOK)</option>
                <option value="OpenAI GPT-4o mini (BYOK)">OpenAI GPT-4o mini (BYOK)</option>
                <option value="Claude 3.7 Sonnet (BYOK)">Claude 3.7 Sonnet (BYOK)</option>
              </select>
            </div>

            <div>
              <label htmlFor="byok-llm-key" className="mb-1 block text-[12px] font-medium text-ink">
                OpenAI / Claude / Gemini API Key
              </label>
              <input
                id="byok-llm-key"
                type={showMaskedValues ? 'text' : 'password'}
                value={llmKeyInput}
                onChange={(e) => setLlmKeyInput(e.target.value)}
                placeholder="貼上測試用 API Key（存檔自動遮罩）"
                className="h-[36px] w-full rounded-sm border border-hairline-strong bg-canvas px-3 text-[13px] mono-metric"
              />
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between text-[12px]">
                <label htmlFor="byok-budget-cap" className="font-medium text-ink">
                  月預算硬熔斷上限（達 100% 自動暫停 AI 呼叫）
                </label>
                <span className="mono-metric font-semibold text-semantic-error">
                  {formatNtd(budgetCapNtd)} / 月
                </span>
              </div>
              <input
                id="byok-budget-cap"
                type="number"
                min={500}
                max={50000}
                step={500}
                value={budgetCapNtd}
                onChange={(e) => setBudgetCapNtd(Number(e.target.value))}
                className="h-[36px] w-full rounded-sm border border-hairline-strong bg-canvas px-3 text-[13px] mono-metric"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-hairline pt-4">
            <div className="flex items-center gap-1.5 text-[12px] text-ink-subtle">
              <Lock className="h-3.5 w-3.5 shrink-0" />
              <span>
                Phase 1 沙盒僅於本機保存遮罩字串，絕不寫入程式碼或傳輸至外部；Phase 2 將交由 Supabase Vault 加密託管。
              </span>
            </div>

            <button type="submit" className="sp-btn-primary">
              <Save className="h-3.5 w-3.5" />
              儲存 BYOK 與熔斷設定
            </button>
          </div>

          {saveFeedback && (
            <div
              role="status"
              className="flex items-center gap-1.5 rounded-sm border border-semantic-success/30 bg-semantic-success-bg px-3 py-2 text-[12px] font-medium text-semantic-success"
            >
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
              <span>{saveFeedback}</span>
            </div>
          )}
        </form>
      </section>
    </div>
  );
}
