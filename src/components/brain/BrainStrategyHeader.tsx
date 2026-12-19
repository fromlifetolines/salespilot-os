import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Lock,
  Sparkles,
  Unlock,
} from 'lucide-react';
import { useViewMode } from '../../contexts/ViewModeContext';
import type { CompanyBrain, GrowthPhase, Tenant } from '../../types/salespilot';

interface BrainStrategyHeaderProps {
  tenant: Tenant;
  brain: CompanyBrain;
  killSwitchActive: boolean;
  onChangePhase: (phase: GrowthPhase) => void;
}

interface PhaseDefinition {
  phase: GrowthPhase;
  code: string;
  title: string;
  summary: string;
  modules: string[];
}

const PHASE_DEFINITIONS: readonly PhaseDefinition[] = [
  {
    phase: 1,
    code: 'PHASE 1',
    title: '生存收單',
    summary: '2 分鐘必回＋LINE 接待（0 元分流待接通 v2）',
    modules: ['A01 進線初篩', 'A02 LINE 回覆（待接通 v2）', 'A05 台灣禁語硬攔截'],
  },
  {
    phase: 2,
    code: 'PHASE 2',
    title: '品牌內容',
    summary: 'SEO／GEO 問句＋短影音',
    modules: ['A03 21 天 Email 培育', 'A04 GEO 實體問答產文', '雙軌高曝光問句追蹤'],
  },
  {
    phase: 3,
    code: 'PHASE 3',
    title: 'LTV 復購',
    summary: '熟客回購＋口碑轉介紹',
    modules: ['熟客週期喚醒劇本', '滿意度評價與轉介紹自動化'],
  },
] as const;

export function BrainStrategyHeader({
  tenant,
  brain,
  killSwitchActive,
  onChangePhase,
}: BrainStrategyHeaderProps) {
  const { isExpertView } = useViewMode();
  const score = brain.readinessScore;
  const isLow = score < 60;
  const isHigh = score > 80;

  const barColor = isLow
    ? 'bg-semantic-warning'
    : isHigh
      ? 'bg-semantic-success'
      : 'bg-accent-action';

  const statusToneClass = isLow
    ? 'border-semantic-warning/30 bg-semantic-warning-bg text-semantic-warning'
    : isHigh
      ? 'border-semantic-success/30 bg-semantic-success-bg text-semantic-success'
      : 'border-hairline bg-surface-1 text-ink-muted';

  const statusText = isLow
    ? '資料不足，建議補齊以免 AI 下錯關鍵字'
    : isHigh
      ? isExpertView
        ? '已具備精準投放與 GEO 產文資格'
        : '已具備精準投放與 AI 搜尋問答產文資格'
      : isExpertView
        ? '已達基礎接待門檻，建議補齊 VOC 與 GEO 問句提升精準度'
        : '已達基礎接待門檻，建議補齊常見問題與客戶痛點提升精準度';

  const activePhaseDef =
    PHASE_DEFINITIONS.find((item) => item.phase === tenant.phase) ?? PHASE_DEFINITIONS[0];
  const avgOrderValueUnset = (tenant.unitEconomics?.avgOrderValue ?? 0) <= 0;

  return (
    <section aria-label="企業大腦戰略狀態列" className="space-y-4">
      {/* Top Row: Title + Readiness Gauge */}
      <div className="sp-card p-5">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              {isExpertView && (
                <>
                  <span className="mono-metric text-[11px] font-semibold tracking-wider text-ink-subtle">
                    0. COMPANY BRAIN
                  </span>
                  <span className="sp-badge border border-hairline bg-surface-1 text-ink-muted">
                    第 0 層前置核心
                  </span>
                </>
              )}
              {isExpertView && brain.lastIngestSource && (
                <span className="sp-badge border border-hairline bg-canvas text-ink-muted">
                  最新匯入：{brain.lastIngestSource}
                </span>
              )}
              {killSwitchActive && (
                <span className="sp-badge border border-semantic-error-border bg-semantic-error-bg text-semantic-error mono-metric">
                  對外發送已凍結（大腦仍可編修）
                </span>
              )}
            </div>

            <h1 className="mt-1 text-[24px] font-semibold tracking-[-0.025em] text-ink">
              {isExpertView ? '企業大腦建檔引擎' : '企業大腦'}
            </h1>
            <p className="mt-1 text-[14px] text-ink-muted">
              {isExpertView
                ? `${tenant.name}（${tenant.industry} · ${tenant.city}）— 所有 A01–A05 動作強制引用此結構化知識檔。`
                : `${tenant.name}（${tenant.industry}）— 所有 AI 回覆與廣告文案都依此設定產生。`}
            </p>
            <div className="mt-2 flex items-center gap-1.5 text-[12px] text-ink-subtle">
              <Clock className="h-3.5 w-3.5" />
              <span>最後更新：</span>
              <span className="mono-metric">{brain.lastUpdatedAt}</span>
            </div>
          </div>

          {/* Brain Readiness Progress Box */}
          <div className="w-full shrink-0 rounded-md border border-hairline bg-surface-1 p-4 lg:w-[360px]">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <span className="text-[12px] font-semibold text-ink">大腦知識完整度</span>
              <div className="flex flex-wrap items-baseline justify-end gap-2">
                {avgOrderValueUnset && (
                  <span className="text-[11px] font-medium text-ink-subtle">
                    建議補齊單位經濟參數
                  </span>
                )}
                <span
                  className={`mono-metric text-[22px] font-semibold leading-none ${
                    isLow
                      ? 'text-semantic-warning'
                      : isHigh
                        ? 'text-semantic-success'
                        : 'text-accent-action'
                  }`}
                >
                  {score}%
                </span>
              </div>
            </div>

            <div
              role="progressbar"
              aria-label="企業大腦知識完整度"
              aria-valuenow={score}
              aria-valuemin={0}
              aria-valuemax={100}
              className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-hairline"
            >
              <div
                className={`h-full rounded-full transition-all duration-300 ${barColor}`}
                style={{ width: `${score}%` }}
              />
            </div>

            <div
              className={`mt-3 flex items-start gap-1.5 rounded-sm border px-2.5 py-1.5 text-[12px] font-medium ${statusToneClass}`}
            >
              {isLow ? (
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              ) : isHigh ? (
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              ) : (
                <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              )}
              <span>{statusText}</span>
            </div>
          </div>
        </div>

        {/* 3-Phase Progressive Unlock Bar */}
        <div className="mt-5 border-t border-hairline pt-4">
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
            <span className="text-[12px] font-semibold text-ink">
              三階段漸進解鎖進度（點擊可預覽各階段開通模組）
            </span>
            <span className="mono-metric text-[12px] text-ink-muted">
              {isExpertView
                ? `目前啟用：Phase ${tenant.phase} / 3（${activePhaseDef.title}）`
                : `目前啟用：階段 ${tenant.phase} / 3（${activePhaseDef.title}）`}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {PHASE_DEFINITIONS.map((item) => {
              const isSelected = tenant.phase === item.phase;
              const isUnlocked = item.phase <= tenant.phase;

              return (
                <button
                  key={item.phase}
                  type="button"
                  onClick={() => onChangePhase(item.phase)}
                  aria-pressed={isSelected}
                  className={`flex flex-col rounded-md border p-3 text-left transition-colors ${
                    isSelected
                      ? 'border-primary bg-surface-1 ring-1 ring-primary'
                      : isUnlocked
                        ? 'border-hairline bg-canvas hover:border-hairline-strong hover:bg-surface-1'
                        : 'border-hairline bg-surface-1/60 opacity-75 hover:border-hairline-strong hover:opacity-100'
                  }`}
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <span className="mono-metric text-[11px] font-semibold text-ink-subtle">
                      {isExpertView ? item.code : `階段 ${item.phase}`}
                    </span>
                    <span
                      className={`sp-badge mono-metric ${
                        isUnlocked
                          ? 'bg-semantic-success-bg text-semantic-success'
                          : 'bg-surface-2 text-ink-subtle'
                      }`}
                    >
                      {isUnlocked ? (
                        <>
                          <Unlock className="h-3 w-3" />
                          已開通
                        </>
                      ) : (
                        <>
                          <Lock className="h-3 w-3" />
                          未解鎖
                        </>
                      )}
                    </span>
                  </div>

                  <div className="mt-1.5 text-[14px] font-semibold text-ink">
                    階段{item.phase === 1 ? '一' : item.phase === 2 ? '二' : '三'}【{item.title}】
                  </div>
                  <div className="mt-0.5 text-[12px] text-ink-muted">
                    {isExpertView
                      ? item.summary
                      : item.phase === 1
                        ? '2 分鐘必回＋LINE 接待（免費即時回覆待接通）'
                        : isUnlocked
                          ? item.summary
                          : '尚未開通，切換「專家稽核」查看細項模組'}
                  </div>

                  {isExpertView && (
                    <div className="mt-2.5 flex flex-wrap gap-1">
                      {item.modules.map((mod) => (
                        <span
                          key={mod}
                          className={`rounded-xs border px-1.5 py-0.5 text-[11px] ${
                            isUnlocked
                              ? 'border-hairline bg-canvas text-ink'
                              : 'border-hairline/70 bg-surface-1 text-ink-subtle'
                          }`}
                        >
                          {mod}
                        </span>
                      ))}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
