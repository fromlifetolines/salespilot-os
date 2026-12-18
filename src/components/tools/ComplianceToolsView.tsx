import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calculator,
  CheckCircle2,
  ShieldAlert,
  ShieldCheck,
  Wand2,
} from 'lucide-react';
import { scanComplianceAndTone } from '../../services/complianceEngine';
import { calculateLine2026Savings } from '../../services/lineCostCalculator';
import type { TenantWorkspaceBundle } from '../../types/salespilot';
import { formatNtd, formatNumber } from '../../utils/format';

interface ComplianceToolsViewProps {
  bundle: TenantWorkspaceBundle;
}

const HIGH_RISK_SAMPLES = [
  {
    id: 'medical',
    label: '醫美違規範例（醫療法）',
    text: '首先，恭喜您找到全國第一的電波療程！本院鳳凰電波保證見效、100%無痛且零恢復期，買一送一最後倒數 3 名，總的來說能永久維持緊緻回春，快點擊預約！',
  },
  {
    id: 'health-food',
    label: '保健食品誇大範例（食安法）',
    text: '這款超強植萃膠囊不僅具備排毒與燃脂療效，長期吃還能降血壓、降血糖並抗癌改善過敏體質，保證有效且零副作用，全自動放著不管就能變健康！',
  },
  {
    id: 'finance',
    label: '金融理財＋AI 腔範例（金融法）',
    text: '其次，我們的量化策略是一站式解決方案，穩賺不賠且保本保息，讓資產在半年內翻倍獲利、零風險賦能您的財富自由，最後倒數 3 名免費領取！',
  },
] as const;

function renderHighlightedText(
  text: string,
  dangerTerms: string[],
  warningTerms: string[],
) {
  const allTerms = [
    ...dangerTerms.map((t) => ({ term: t, kind: 'danger' as const })),
    ...warningTerms.map((t) => ({ term: t, kind: 'warning' as const })),
  ].sort((a, b) => b.term.length - a.term.length);

  if (allTerms.length === 0) {
    return <span>{text}</span>;
  }

  const escaped = allTerms.map((item) =>
    item.term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
  );
  const regex = new RegExp(`(${escaped.join('|')})`, 'g');
  const parts = text.split(regex);
  const kindMap = new Map(allTerms.map((item) => [item.term, item.kind]));

  return parts.map((part, idx) => {
    const kind = kindMap.get(part);
    if (kind === 'danger') {
      return (
        <mark
          key={`${part}-${idx}`}
          className="rounded-xs bg-semantic-error-bg px-1 py-0.5 font-semibold text-semantic-error ring-1 ring-semantic-error-border"
        >
          {part}
        </mark>
      );
    }
    if (kind === 'warning') {
      return (
        <mark
          key={`${part}-${idx}`}
          className="rounded-xs bg-semantic-warning-bg px-1 py-0.5 font-medium text-semantic-warning ring-1 ring-semantic-warning/30"
        >
          {part}
        </mark>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

export function ComplianceToolsView({ bundle }: ComplianceToolsViewProps) {
  const { tenant, brain } = bundle;

  // Left column: LINE 2026 cost calculator state
  const [friendsCount, setFriendsCount] = useState(3200);
  const [monthlyInteractions, setMonthlyInteractions] = useState(1800);
  const [broadcastsPerMonth, setBroadcastsPerMonth] = useState(3);

  // Right column: Compliance & anti-AI-slop scanner state
  const [scannerText, setScannerText] = useState<string>(HIGH_RISK_SAMPLES[0].text);
  const [rewriteNotice, setRewriteNotice] = useState<string | null>(null);

  const lineResult = useMemo(
    () =>
      calculateLine2026Savings({
        friendsCount,
        monthlyInteractions,
        broadcastsPerMonth,
      }),
    [friendsCount, monthlyInteractions, broadcastsPerMonth],
  );

  const scanResult = useMemo(
    () =>
      scanComplianceAndTone(
        scannerText,
        tenant.complianceLevel,
        brain.brandVoice.forbiddenWords,
      ),
    [scannerText, tenant.complianceLevel, brain.brandVoice.forbiddenWords],
  );

  const maxCostForBar = Math.max(1, lineResult.traditionalPlan.totalMonthlyCostNtd);
  const salesPilotBarPct = Math.round(
    (lineResult.salesPilotPlan.totalMonthlyCostNtd / maxCostForBar) * 100,
  );

  const handleFullRewrite = () => {
    setScannerText(scanResult.rewrittenFullText);
    setRewriteNotice('已完成整段台灣法規安全詞與白話去 AI 味改寫');
  };

  return (
    <div className="mx-auto w-full max-w-[1440px] space-y-5">
      {/* Header */}
      <div className="border-b border-hairline pb-4">
        <span className="mono-metric text-[11px] font-semibold tracking-wider text-ink-subtle">
          3. COMPLIANCE &amp; COST TOOLS
        </span>
        <h1 className="mt-1 text-[24px] font-semibold tracking-[-0.025em] text-ink">
          合規與省費實戰工具箱
        </h1>
        <p className="mt-1 text-[13px] text-ink-muted">
          左側試算 2026/11 台灣 LINE 官方帳號新費率年省金額；右側即時掃描 40 組台灣廣告法規禁語與 AI 腔調。
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        {/* LEFT COLUMN: LINE 2026 Cost Calculator */}
        <section aria-label="LINE 2026 省費算帳滑桿" className="sp-card flex flex-col p-5">
          <div className="flex items-center justify-between gap-2 border-b border-hairline pb-3">
            <div className="flex items-center gap-2">
              <Calculator className="h-4 w-4 text-accent-action" />
              <h2 className="text-[16px] font-semibold text-ink">
                LINE 2026/11 新制省費算帳器
              </h2>
            </div>
            <span className="mono-metric rounded-xs border border-hairline bg-surface-1 px-2 py-0.5 text-[11px] text-ink-muted">
              超額 NT$0.18 / 則
            </span>
          </div>

          {/* Sliders */}
          <div className="mt-4 space-y-4">
            <div>
              <div className="flex justify-between text-[13px]">
                <label htmlFor="calc-friends" className="font-medium text-ink">
                  LINE 官方帳號好友數
                </label>
                <span className="mono-metric font-semibold text-ink">
                  {formatNumber(friendsCount)} 人
                </span>
              </div>
              <input
                id="calc-friends"
                type="range"
                min={500}
                max={20000}
                step={100}
                value={friendsCount}
                onChange={(e) => setFriendsCount(Number(e.target.value))}
                className="mt-1.5 w-full cursor-pointer accent-primary"
              />
            </div>

            <div>
              <div className="flex justify-between text-[13px]">
                <label htmlFor="calc-interactions" className="font-medium text-ink">
                  每月進線與客服互動次數
                </label>
                <span className="mono-metric font-semibold text-ink">
                  {formatNumber(monthlyInteractions)} 次 / 月
                </span>
              </div>
              <input
                id="calc-interactions"
                type="range"
                min={200}
                max={12000}
                step={100}
                value={monthlyInteractions}
                onChange={(e) => setMonthlyInteractions(Number(e.target.value))}
                className="mt-1.5 w-full cursor-pointer accent-primary"
              />
            </div>

            <div>
              <div className="flex justify-between text-[13px]">
                <label htmlFor="calc-broadcasts" className="font-medium text-ink">
                  每月群發推播頻率
                </label>
                <span className="mono-metric font-semibold text-ink">
                  {broadcastsPerMonth} 次 / 月
                </span>
              </div>
              <input
                id="calc-broadcasts"
                type="range"
                min={0}
                max={8}
                step={1}
                value={broadcastsPerMonth}
                onChange={(e) => setBroadcastsPerMonth(Number(e.target.value))}
                className="mt-1.5 w-full cursor-pointer accent-primary"
              />
            </div>
          </div>

          {/* Savings Highlight Box */}
          <div className="mt-5 grid grid-cols-2 gap-3 rounded-md border border-hairline bg-surface-1 p-4">
            <div>
              <div className="text-[12px] font-medium text-ink-muted">預估每月省下</div>
              <div className="mono-metric mt-1 text-[22px] font-semibold text-semantic-success">
                {formatNtd(lineResult.monthlySavingsNtd)}
              </div>
            </div>
            <div>
              <div className="text-[12px] font-medium text-ink-muted">
                年度累計省費（省 {lineResult.savingsPct}%）
              </div>
              <div className="mono-metric mt-1 text-[22px] font-semibold text-accent-action">
                {formatNtd(lineResult.annualSavingsNtd)}
              </div>
            </div>
          </div>

          {/* Visual Comparison Bars */}
          <div className="mt-4 space-y-3">
            <div>
              <div className="flex items-baseline justify-between text-[12px]">
                <span className="font-medium text-ink-muted">
                  傳統外包全 Push 架構（{formatNumber(lineResult.traditionalMonthlyPush)} 則 Push）
                </span>
                <span className="mono-metric font-semibold text-semantic-error">
                  {formatNtd(lineResult.traditionalPlan.totalMonthlyCostNtd)} / 月
                </span>
              </div>
              <div className="mt-1.5 h-3 w-full overflow-hidden rounded-full bg-surface-2">
                <div className="h-full w-full rounded-full bg-semantic-error/80" />
              </div>
              <div className="mt-1 text-[11px] text-ink-subtle">
                對應費率：{lineResult.traditionalPlan.planName}
                {lineResult.traditionalPlan.overagePush > 0
                  ? `（含超額 ${formatNumber(lineResult.traditionalPlan.overagePush)} 則）`
                  : ''}
              </div>
            </div>

            <div>
              <div className="flex items-baseline justify-between text-[12px]">
                <span className="font-medium text-ink">
                  SalesPilot 0 元 Reply 5 氣泡合併＋分眾架構（僅{' '}
                  {formatNumber(lineResult.salesPilotMonthlyPush)} 則 Push）
                </span>
                <span className="mono-metric font-semibold text-semantic-success">
                  {formatNtd(lineResult.salesPilotPlan.totalMonthlyCostNtd)} / 月
                </span>
              </div>
              <div className="mt-1.5 h-3 w-full overflow-hidden rounded-full bg-surface-2">
                <div
                  className="h-full rounded-full bg-semantic-success transition-all duration-200"
                  style={{ width: `${Math.max(4, salesPilotBarPct)}%` }}
                />
              </div>
              <div className="mt-1 text-[11px] text-ink-subtle">
                免費 Reply 承接 {formatNumber(lineResult.salesPilotFreeReplyCount)} 次互動 · 建議方案：
                {lineResult.salesPilotPlan.planName}
              </div>
            </div>
          </div>

          <div className="mt-4 rounded-sm border border-hairline bg-surface-1 px-3 py-2.5 text-[12px] leading-relaxed text-ink-muted">
            <strong className="text-ink">架構建議：</strong>
            {lineResult.recommendation}
          </div>
        </section>

        {/* RIGHT COLUMN: Taiwan Ad Compliance & Anti-AI-Slop Radar */}
        <section
          aria-label="台灣廣告禁語與去 AI 味即時掃描雷達"
          className="sp-card flex flex-col p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline pb-3">
            <div className="flex items-center gap-2">
              {scanResult.status === 'passed' ? (
                <ShieldCheck className="h-4 w-4 text-semantic-success" />
              ) : (
                <ShieldAlert className="h-4 w-4 text-semantic-error" />
              )}
              <h2 className="text-[16px] font-semibold text-ink">
                台灣廣告禁語與去 AI 味掃描雷達
              </h2>
            </div>

            <span
              className={`sp-badge border mono-metric ${
                scanResult.status === 'passed'
                  ? 'border-semantic-success/30 bg-semantic-success-bg text-semantic-success'
                  : scanResult.flaggedTerms.length > 0
                    ? 'border-semantic-error-border bg-semantic-error-bg text-semantic-error'
                    : 'border-semantic-warning/30 bg-semantic-warning-bg text-semantic-warning'
              }`}
            >
              合規安全分 {scanResult.complianceScore} / 100
            </span>
          </div>

          {/* 3 One-click High-Risk Sample Buttons */}
          <div className="mt-3.5 flex flex-wrap items-center gap-1.5">
            <span className="text-[12px] text-ink-subtle">一鍵帶入高危範例：</span>
            {HIGH_RISK_SAMPLES.map((sample) => (
              <button
                key={sample.id}
                type="button"
                onClick={() => {
                  setScannerText(sample.text);
                  setRewriteNotice(null);
                }}
                className="h-[28px] rounded-sm border border-hairline bg-surface-1 px-2.5 text-[12px] font-medium text-ink-muted transition-colors hover:border-hairline-strong hover:bg-surface-2 hover:text-ink"
              >
                {sample.label}
              </button>
            ))}
          </div>

          <div className="mt-3">
            <label htmlFor="compliance-radar-textarea" className="sr-only">
              貼上廣告或回覆文案進行即時掃描
            </label>
            <textarea
              id="compliance-radar-textarea"
              rows={4}
              value={scannerText}
              onChange={(e) => {
                setScannerText(e.target.value);
                setRewriteNotice(null);
              }}
              placeholder="貼上任何 LINE 回覆、廣告文案或官網標題，立即標記台灣法規違規詞與 AI 腔調..."
              className="w-full rounded-sm border border-hairline-strong bg-canvas p-3 text-[13px] leading-relaxed text-ink"
            />
          </div>

          {/* Live Highlighted Preview */}
          <div className="mt-3 rounded-md border border-hairline bg-surface-1 p-3">
            <div className="mb-1.5 flex items-center justify-between text-[11px]">
              <span className="font-semibold text-ink-muted">即時風險標記預覽</span>
              <span className="text-ink-subtle">紅底＝法規高危禁語 ｜ 黃底＝AI 腔調建議</span>
            </div>
            <p className="text-[13px] leading-relaxed text-ink">
              {renderHighlightedText(
                scannerText,
                scanResult.flaggedTerms.map((h) => h.term),
                scanResult.aiStyleHits.map((h) => h.term),
              )}
            </p>
          </div>

          {/* Action Bar */}
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <div className="text-[12px] text-ink-muted">
              命中法規禁語{' '}
              <strong className="mono-metric text-semantic-error">
                {scanResult.flaggedTerms.length}
              </strong>{' '}
              個 · AI 腔調{' '}
              <strong className="mono-metric text-semantic-warning">
                {scanResult.aiStyleHits.length}
              </strong>{' '}
              處
            </div>

            <button
              type="button"
              disabled={
                scanResult.flaggedTerms.length === 0 && scanResult.aiStyleHits.length === 0
              }
              onClick={handleFullRewrite}
              className="sp-btn-primary h-[34px] text-[12px] disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Wand2 className="h-3.5 w-3.5" />
              一鍵整段合規與去 AI 味改寫
            </button>
          </div>

          {rewriteNotice && (
            <div
              role="status"
              className="mt-2.5 flex items-center gap-1.5 rounded-sm border border-semantic-success/30 bg-semantic-success-bg px-3 py-1.5 text-[12px] font-medium text-semantic-success"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              {rewriteNotice}
            </div>
          )}

          {/* Detailed Hit List */}
          {(scanResult.flaggedTerms.length > 0 || scanResult.aiStyleHits.length > 0) && (
            <div className="mt-3 max-h-[210px] space-y-1.5 overflow-y-auto border-t border-hairline pt-3">
              {scanResult.flaggedTerms.map((hit) => (
                <div
                  key={hit.term}
                  className="flex items-start gap-2 rounded-xs border border-semantic-error-border bg-semantic-error-bg px-2.5 py-1.5 text-[12px]"
                >
                  <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-semantic-error" />
                  <div>
                    <span className="font-semibold text-semantic-error">「{hit.term}」</span>
                    <span className="text-ink-muted"> — {hit.regulation}</span>
                    <div className="text-[11px] text-ink">
                      安全替換：<strong>{hit.safeReplacement}</strong>
                    </div>
                  </div>
                </div>
              ))}

              {scanResult.aiStyleHits.map((aiHit) => (
                <div
                  key={aiHit.term}
                  className="flex items-start gap-2 rounded-xs border border-semantic-warning/30 bg-semantic-warning-bg px-2.5 py-1.5 text-[12px]"
                >
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-semantic-warning" />
                  <div>
                    <span className="font-semibold text-semantic-warning">
                      「{aiHit.term}」
                    </span>
                    <span className="text-ink-muted"> — {aiHit.reason}</span>
                    <div className="text-[11px] text-ink">
                      白話建議：<strong>{aiHit.plainRewrite}</strong>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
