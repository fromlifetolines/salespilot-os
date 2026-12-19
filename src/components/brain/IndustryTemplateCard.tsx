import { useState } from 'react';
import { CheckCircle2, Layers } from 'lucide-react';
import {
  getIndustryTemplate,
  INDUSTRY_TEMPLATES,
  type IndustryTemplate,
} from '../../data/industryTemplates';
import type { LiveDispatchResult } from '../../services/supabaseAdapter';
import type { Tenant } from '../../types/salespilot';

interface IndustryTemplateCardProps {
  tenant: Tenant;
  isLiveMode: boolean;
  saving?: boolean;
  saveResult?: LiveDispatchResult | null;
  onApplyTemplate: (template: IndustryTemplate) => Promise<void> | void;
}

export function IndustryTemplateCard({
  tenant,
  isLiveMode,
  saving = false,
  saveResult = null,
  onApplyTemplate,
}: IndustryTemplateCardProps) {
  const currentTpl = getIndustryTemplate(tenant.industryKey);
  const [selectedKey, setSelectedKey] = useState(currentTpl.key);
  const [pendingConfirm, setPendingConfirm] = useState<IndustryTemplate | null>(null);

  const existingAov = tenant.unitEconomics?.avgOrderValue ?? 0;

  const handleSelectChange = (key: string) => {
    const nextTpl = getIndustryTemplate(key);
    setSelectedKey(nextTpl.key);
    setPendingConfirm(nextTpl);
  };

  const handleConfirmApply = async () => {
    if (!pendingConfirm) return;
    await onApplyTemplate(pendingConfirm);
    setPendingConfirm(null);
  };

  return (
    <section aria-label="套用 11 大產業參考模板" className="sp-card p-5">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-hairline pb-3">
        <div className="flex items-start gap-2.5">
          <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-sm border border-hairline bg-surface-1 text-ink">
            <Layers className="h-3.5 w-3.5" />
          </div>
          <div>
            <h2 className="text-[16px] font-semibold tracking-[-0.015em] text-ink">
              產業開箱參考模板（11 產業）
            </h2>
            <p className="mt-0.5 text-[12px] text-ink-muted">
              切換後須經您確認才會套用，不會靜默覆蓋既有內容，也不會修改已填寫之平均客單價。
            </p>
          </div>
        </div>
        <span className="sp-badge border border-hairline bg-surface-1 text-ink-muted mono-metric">
          目前：{currentTpl.label}
        </span>
      </div>

      <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="min-w-0 flex-1">
          <label
            htmlFor="brain-industry-template"
            className="mb-1.5 block text-[12px] font-medium text-ink"
          >
            選擇產業參考模板
          </label>
          <select
            id="brain-industry-template"
            value={selectedKey}
            onChange={(e) => handleSelectChange(e.target.value)}
            className="min-h-[44px] w-full rounded-sm border border-hairline-strong bg-canvas px-3 text-[16px] text-ink md:min-h-[38px] md:text-[13px]"
          >
            {INDUSTRY_TEMPLATES.map((tpl) => (
              <option key={tpl.key} value={tpl.key}>
                {tpl.label}（{tpl.complianceMode === 'strict' ? '高風險硬鎖' : '一般合規'}）
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={() => setPendingConfirm(getIndustryTemplate(selectedKey))}
          className="sp-btn-secondary min-h-[44px] shrink-0 md:min-h-[38px]"
        >
          預覽套用項目
        </button>
      </div>

      <div className="mt-3 grid grid-cols-1 gap-2 rounded-sm border border-hairline bg-surface-1 p-3 text-[12px] text-ink-muted md:grid-cols-2">
        <div>
          <span className="font-semibold text-ink">主力轉換目標：</span>
          {currentTpl.primaryConversionGoal}
        </div>
        <div>
          <span className="font-semibold text-ink">業務交接 SLA：</span>
          {currentTpl.handoffSlaNote}
        </div>
        <div className="md:col-span-2">
          <span className="font-semibold text-ink">3 切角撰寫重心：</span>
          {currentTpl.angleFocusHint}
        </div>
      </div>

      {/* Explicit Confirmation Card (never silently overwrite) */}
      {pendingConfirm && (
        <div
          role="region"
          aria-label="確認套用產業模板"
          className="mt-4 rounded-sm border border-primary bg-canvas p-4 text-[12px]"
        >
          <div className="font-semibold text-ink">
            確認套用「{pendingConfirm.label}」參考模板？（{isLiveMode ? '寫入雲端' : '本機 DEMO'}）
          </div>
          <ul className="mt-2 list-disc space-y-1 pl-4 text-ink-muted">
            <li>
              合規等級將設為：
              <strong className="text-ink">
                {pendingConfirm.complianceLevel === 'high-risk' ? '高風險硬鎖' : '一般合規'}
              </strong>
            </li>
            <li>
              合併建議禁語包（保留原有禁語，不刪除）：{pendingConfirm.forbiddenWords.join('、')}
            </li>
            <li>
              建議初值：毛利率 <span className="mono-metric">{pendingConfirm.suggestedGrossMarginPct}%</span>、成交週期{' '}
              <span className="mono-metric">{pendingConfirm.suggestedSalesCycleDays}</span> 天
              {existingAov > 0
                ? `（已偵測您已設定客單價 ${existingAov}，將保留不覆蓋）`
                : '（平均客單價維持 0，絕不填入假業績）'}
            </li>
            <li>「2. 廣告彈藥庫」的預設提示句將同步更新為該產業範例。</li>
          </ul>
          <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setPendingConfirm(null)}
              className="sp-btn-secondary min-h-[44px] md:min-h-[34px]"
            >
              取消
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleConfirmApply()}
              className="sp-btn-primary min-h-[44px] md:min-h-[34px]"
            >
              {saving ? '正在套用...' : '確認套用模板'}
            </button>
          </div>
        </div>
      )}

      {saveResult && (
        <div
          role="status"
          className={`mt-3 flex items-center gap-2 rounded-sm border px-3 py-2 text-[12px] ${
            saveResult.ok
              ? 'border-semantic-success/30 bg-semantic-success-bg text-semantic-success'
              : 'border-semantic-error-border bg-semantic-error-bg text-semantic-error'
          }`}
        >
          {saveResult.ok && <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />}
          <span>{saveResult.message}</span>
        </div>
      )}
    </section>
  );
}
