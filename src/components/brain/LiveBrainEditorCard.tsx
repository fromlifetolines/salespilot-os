import { useEffect, useState } from 'react';
import { CheckCircle2, Cloud, Plus, Save, ShieldAlert, X } from 'lucide-react';
import { useViewMode } from '../../contexts/ViewModeContext';
import {
  DEFAULT_LIVE_FORBIDDEN_WORDS,
  type LiveDispatchResult,
  type LiveTenantBrainPayload,
} from '../../services/supabaseAdapter';
import type { CompanyBrain, ComplianceLevel, Tenant } from '../../types/salespilot';

interface LiveBrainEditorCardProps {
  tenant: Tenant;
  brain: CompanyBrain;
  saving: boolean;
  saveResult: LiveDispatchResult | null;
  onSaveToCloud: (payload: LiveTenantBrainPayload) => Promise<void>;
}

export function LiveBrainEditorCard({
  tenant,
  brain,
  saving,
  saveResult,
  onSaveToCloud,
}: LiveBrainEditorCardProps) {
  const { isExpertView } = useViewMode();
  const [companyName, setCompanyName] = useState(tenant.name);
  const [positioning, setPositioning] = useState(brain.positioning);
  const [summary, setSummary] = useState(brain.summary);
  const [pricingRules, setPricingRules] = useState(
    brain.quoteHandoffRedline.aiQuotableRange,
  );
  const [tone, setTone] = useState(brain.brandVoice.tone);
  const [complianceLevel, setComplianceLevel] = useState<ComplianceLevel>(
    tenant.complianceLevel,
  );
  const [forbiddenWords, setForbiddenWords] = useState<string[]>(
    brain.brandVoice.forbiddenWords.length > 0
      ? brain.brandVoice.forbiddenWords
      : [...DEFAULT_LIVE_FORBIDDEN_WORDS],
  );
  const [newWordInput, setNewWordInput] = useState('');

  useEffect(() => {
    setCompanyName(tenant.name);
    setPositioning(brain.positioning);
    setSummary(brain.summary);
    setPricingRules(brain.quoteHandoffRedline.aiQuotableRange);
    setTone(brain.brandVoice.tone);
    setComplianceLevel(tenant.complianceLevel);
    setForbiddenWords(
      brain.brandVoice.forbiddenWords.length > 0
        ? brain.brandVoice.forbiddenWords
        : [...DEFAULT_LIVE_FORBIDDEN_WORDS],
    );
  }, [tenant.id, tenant.name, tenant.complianceLevel, brain]);

  const handleAddForbiddenWord = () => {
    const trimmed = newWordInput.trim();
    if (!trimmed) return;
    if (!forbiddenWords.includes(trimmed)) {
      setForbiddenWords((prev) => [...prev, trimmed]);
    }
    setNewWordInput('');
  };

  const handleRemoveForbiddenWord = (word: string) => {
    setForbiddenWords((prev) => prev.filter((item) => item !== word));
  };

  const handleResetDefaultBlacklist = () => {
    setForbiddenWords((prev) =>
      Array.from(new Set([...DEFAULT_LIVE_FORBIDDEN_WORDS, ...prev])),
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    await onSaveToCloud({
      name: companyName,
      positioning,
      summary,
      pricingRules,
      tone,
      forbiddenWords,
      complianceLevel,
    });
  };

  return (
    <section
      aria-label="LIVE 雲端企業大腦即時讀寫"
      className="sp-card p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-hairline pb-4">
        <div>
          {isExpertView && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="sp-badge border border-semantic-success/30 bg-semantic-success-bg text-semantic-success mono-metric">
                <Cloud className="h-3 w-3" />
                Supabase tenants 即時讀寫
              </span>
              <span className="mono-metric text-[11px] text-ink-subtle">
                tenant_key = {tenant.tenantKey ?? tenant.id}
              </span>
            </div>
          )}
          <h2 className="mt-1 text-[18px] font-semibold text-ink">
            {isExpertView
              ? '雲端企業大腦核心設定（供 Make #1 即時讀取）'
              : '雲端企業大腦設定（AI 角色定位）'}
          </h2>
          <p className="mt-1 text-[13px] text-ink-muted">
            {isExpertView
              ? '修改後直接寫入 Supabase 資料庫，下一次客戶從 LINE 進線時 Gemini 會立即依據此內容撰寫草稿並遵守禁語黑名單。'
              : '儲存後，下一次客戶傳訊時 AI 就會用這份介紹、報價原則與禁語規範來寫草稿。'}
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="mt-4 space-y-4">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <label
              htmlFor="live-company-name"
              className="mb-1.5 block text-[12px] font-medium text-ink"
            >
              公司／品牌名稱
            </label>
            <input
              id="live-company-name"
              type="text"
              required
              disabled={saving}
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              className="h-[40px] w-full rounded-sm border border-hairline-strong bg-canvas px-3 text-[13px] text-ink disabled:opacity-50"
            />
          </div>

          <div>
            <label
              htmlFor="live-compliance-level"
              className="mb-1.5 block text-[12px] font-medium text-ink"
            >
              合規風控等級
            </label>
            <select
              id="live-compliance-level"
              disabled={saving}
              value={complianceLevel}
              onChange={(e) => setComplianceLevel(e.target.value as ComplianceLevel)}
              className="h-[40px] w-full rounded-sm border border-hairline-strong bg-canvas px-3 text-[13px] text-ink disabled:opacity-50"
            >
              <option value="normal">一般商業合規（命中禁語黃燈提示）</option>
              <option value="high-risk">高風險產業硬鎖（醫美／保健／金融命中強制鎖定）</option>
            </select>
          </div>
        </div>

        <div>
          <label
            htmlFor="live-positioning"
            className="mb-1.5 block text-[12px] font-medium text-ink"
          >
            {isExpertView ? '一句話核心定位（System Prompt 角色定義）' : '一句話核心定位'}
          </label>
          <input
            id="live-positioning"
            type="text"
            required
            disabled={saving}
            value={positioning}
            onChange={(e) => setPositioning(e.target.value)}
            className="h-[40px] w-full rounded-sm border border-hairline-strong bg-canvas px-3 text-[13px] text-ink disabled:opacity-50"
          />
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <label
              htmlFor="live-summary"
              className="mb-1.5 block text-[12px] font-medium text-ink"
            >
              服務介紹與差異化賣點
            </label>
            <textarea
              id="live-summary"
              rows={3}
              disabled={saving}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="尚未設定服務介紹與差異化賣點，請輸入公司主力服務與真實優勢。"
              className="w-full rounded-sm border border-hairline-strong bg-canvas p-3 text-[13px] leading-relaxed text-ink placeholder:text-ink-subtle disabled:opacity-50"
            />
          </div>

          <div>
            <label
              htmlFor="live-pricing-rules"
              className="mb-1.5 block text-[12px] font-medium text-ink"
            >
              報價原則與轉真人邊界
            </label>
            <textarea
              id="live-pricing-rules"
              rows={3}
              disabled={saving}
              value={pricingRules}
              onChange={(e) => setPricingRules(e.target.value)}
              placeholder="尚未設定報價原則與轉真人邊界，請至企業大腦補齊。"
              className="w-full rounded-sm border border-hairline-strong bg-canvas p-3 text-[13px] leading-relaxed text-ink placeholder:text-ink-subtle disabled:opacity-50"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="live-tone"
            className="mb-1.5 block text-[12px] font-medium text-ink"
          >
            回覆語氣指引
          </label>
          <input
            id="live-tone"
            type="text"
            disabled={saving}
            value={tone}
            onChange={(e) => setTone(e.target.value)}
            className="h-[40px] w-full rounded-sm border border-hairline-strong bg-canvas px-3 text-[13px] text-ink disabled:opacity-50"
          />
        </div>

        {/* Forbidden Words & Compliance Blacklist */}
        <div className="rounded-md border border-hairline bg-surface-1 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[12px] font-semibold text-ink">
              禁語與合規黑名單（{forbiddenWords.length} 個，儲存後供 Make #1 約束 AI 語氣）
            </span>
            <button
              type="button"
              disabled={saving}
              onClick={handleResetDefaultBlacklist}
              className="text-[12px] font-medium text-accent-action hover:underline disabled:opacity-50"
            >
              補齊預設黑名單（絕對、保證、100%、省超多、全台第一）
            </button>
          </div>

          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {forbiddenWords.map((word) => (
              <span
                key={word}
                className="inline-flex items-center gap-1 rounded-xs border border-semantic-error-border bg-semantic-error-bg px-2 py-1 text-[12px] font-medium text-semantic-error"
              >
                {word}
                <button
                  type="button"
                  disabled={saving}
                  aria-label={`移除禁語 ${word}`}
                  onClick={() => handleRemoveForbiddenWord(word)}
                  className="hover:text-ink disabled:opacity-50"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
          </div>

          <div className="mt-3 flex gap-2">
            <input
              type="text"
              disabled={saving}
              value={newWordInput}
              onChange={(e) => setNewWordInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddForbiddenWord();
                }
              }}
              placeholder="輸入要禁止 AI 說出的字詞後按加入"
              className="h-[38px] flex-1 rounded-sm border border-hairline-strong bg-canvas px-3 text-[13px] text-ink disabled:opacity-50"
            />
            <button
              type="button"
              disabled={saving}
              onClick={handleAddForbiddenWord}
              className="sp-btn-secondary h-[38px]"
            >
              <Plus className="h-3.5 w-3.5" />
              加入黑名單
            </button>
          </div>
        </div>

        {saveResult && (
          <div
            role="status"
            className={`flex items-center gap-2 rounded-sm border px-3 py-2.5 text-[12px] font-medium ${
              saveResult.ok
                ? 'border-semantic-success/30 bg-semantic-success-bg text-semantic-success'
                : 'border-semantic-error-border bg-semantic-error-bg text-semantic-error'
            }`}
          >
            {saveResult.ok ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <ShieldAlert className="h-4 w-4 shrink-0" />
            )}
            <span>{saveResult.message}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-hairline pt-4">
          <span className="text-[12px] text-ink-subtle">
            最後同步時間：<span className="mono-metric">{brain.lastUpdatedAt}</span>
          </span>
          <button
            type="submit"
            disabled={saving}
            aria-disabled={saving}
            className="sp-btn-primary min-h-[44px] md:min-h-[36px]"
          >
            <Save className="h-3.5 w-3.5" />
            {saving ? '正在同步至雲端大腦...' : '儲存企業大腦設定'}
          </button>
        </div>
      </form>
    </section>
  );
}
