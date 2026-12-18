import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  Clock,
  ShieldAlert,
  SlidersHorizontal,
} from 'lucide-react';
import type { AgentMode, TenantWorkspaceBundle } from '../../types/salespilot';
import { formatNumber } from '../../utils/format';

interface AgentsRosterViewProps {
  bundle: TenantWorkspaceBundle;
  killSwitchActive: boolean;
  onToggleAgent: (agentId: string, enabled: boolean) => void;
  onSetAgentMode: (agentId: string, mode: AgentMode) => void;
  onUpdateLinePushUsed: (pushUsed: number) => void;
}

export function AgentsRosterView({
  bundle,
  killSwitchActive,
  onToggleAgent,
  onSetAgentMode,
  onUpdateLinePushUsed,
}: AgentsRosterViewProps) {
  const { tenant, agents } = bundle;
  const { lineQuota } = tenant;

  const usagePct = Math.round((lineQuota.pushUsed / lineQuota.monthlyPushLimit) * 100);
  const isWarning = usagePct >= lineQuota.alertThresholdPct && usagePct < 100;
  const isOverLimit = usagePct >= 100;

  const enabledCount = agents.filter((a) => a.enabled).length;
  const totalHours = agents.reduce((sum, a) => sum + a.todayWorkHours, 0);
  const totalProcessed = agents.reduce((sum, a) => sum + a.todayProcessedCount, 0);

  return (
    <div className="mx-auto w-full max-w-[1440px] space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-hairline pb-4">
        <div>
          <span className="mono-metric text-[11px] font-semibold tracking-wider text-ink-subtle">
            2. AI AGENTS ROSTER
          </span>
          <h1 className="mt-1 text-[24px] font-semibold tracking-[-0.025em] text-ink">
            AI 虛擬員工花名冊（A01–A05）
          </h1>
          <p className="mt-1 text-[13px] text-ink-muted">
            逐一控制五位虛擬員工的授權模式（實習生審批 vs. 正職自動執行）與 LINE 輕用量 200 則成本守門員。
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 rounded-md border border-hairline bg-canvas px-4 py-2 text-[12px]">
          <span>
            啟用中：<strong className="mono-metric text-ink">{enabledCount} / {agents.length}</strong>
          </span>
          <span className="h-3.5 w-px bg-hairline" aria-hidden="true" />
          <span>
            今日總工時：<strong className="mono-metric text-accent-action">{totalHours.toFixed(1)}h</strong>
          </span>
          <span className="h-3.5 w-px bg-hairline" aria-hidden="true" />
          <span>
            今日處理：<strong className="mono-metric text-ink">{formatNumber(totalProcessed)} 件</strong>
          </span>
        </div>
      </div>

      {/* LINE 200-Message Light Plan Gatekeeper */}
      <section aria-label="LINE 輕用量 200 則守門員" className="sp-card p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="h-4 w-4 text-ink" />
              <h2 className="text-[15px] font-semibold text-ink">
                LINE 輕用量 200 則守門員（可拖拉實測 80% 自動降級防呆）
              </h2>
            </div>
            <p className="mt-1 text-[12px] text-ink-muted">
              {lineQuota.planName} · 本月 0 元 Reply 免費回覆已累計{' '}
              <strong className="mono-metric text-ink">{formatNumber(lineQuota.freeReplyUsed)} 則</strong>
              （不扣 Push 額度）。
            </p>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onUpdateLinePushUsed(74)}
              className="h-[28px] rounded-xs border border-hairline bg-surface-1 px-2 text-[11px] font-medium text-ink-muted hover:bg-surface-2 hover:text-ink mono-metric"
            >
              74 則 (安全)
            </button>
            <button
              type="button"
              onClick={() => onUpdateLinePushUsed(164)}
              className="h-[28px] rounded-xs border border-semantic-warning/30 bg-semantic-warning-bg px-2 text-[11px] font-medium text-semantic-warning mono-metric"
            >
              164 則 (82% 警戒)
            </button>
            <button
              type="button"
              onClick={() => onUpdateLinePushUsed(205)}
              className="h-[28px] rounded-xs border border-semantic-error-border bg-semantic-error-bg px-2 text-[11px] font-medium text-semantic-error mono-metric"
            >
              205 則 (超額攔截)
            </button>
          </div>
        </div>

        <div className="mt-4">
          <div className="flex items-baseline justify-between text-[12px]">
            <label htmlFor="line-quota-slider" className="font-medium text-ink">
              本月已消耗 Push 推播數
            </label>
            <span
              className={`mono-metric text-[15px] font-semibold ${
                isOverLimit
                  ? 'text-semantic-error'
                  : isWarning
                    ? 'text-semantic-warning'
                    : 'text-semantic-success'
              }`}
            >
              {lineQuota.pushUsed} / {lineQuota.monthlyPushLimit} 則（{usagePct}%）
            </span>
          </div>

          {/* Visual Bar with 80% threshold marker */}
          <div className="relative mt-2 h-3 w-full overflow-hidden rounded-full bg-surface-2">
            <div
              className={`h-full rounded-full transition-all duration-150 ${
                isOverLimit
                  ? 'bg-semantic-error'
                  : isWarning
                    ? 'bg-semantic-warning'
                    : 'bg-semantic-success'
              }`}
              style={{ width: `${Math.min(100, usagePct)}%` }}
            />
            <div
              title="80% 自動告警與降級警戒線（160 則）"
              className="absolute inset-y-0 left-[80%] w-0.5 bg-ink"
            />
          </div>

          <input
            id="line-quota-slider"
            type="range"
            min={0}
            max={220}
            step={1}
            value={lineQuota.pushUsed}
            onChange={(e) => onUpdateLinePushUsed(Number(e.target.value))}
            className="mt-3 w-full cursor-pointer accent-primary"
          />

          <div
            role="status"
            className={`mt-3 flex items-start gap-2 rounded-sm border px-3 py-2 text-[12px] font-medium ${
              isOverLimit
                ? 'border-semantic-error-border bg-semantic-error-bg text-semantic-error'
                : isWarning
                  ? 'border-semantic-warning/30 bg-semantic-warning-bg text-semantic-warning'
                  : 'border-semantic-success/30 bg-semantic-success-bg text-semantic-success'
            }`}
          >
            {isOverLimit ? (
              <>
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  已達 100% 輕用量上限：A02 已硬鎖主動 Push 發送，全面改走「Email＋內部群組通知」與 0 元 Reply 回覆，確保本月 LINE 帳單維持 NT$0。
                </span>
              </>
            ) : isWarning ? (
              <>
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  已達 {usagePct}%（突破 80% / 160 則警戒線）：系統已自動觸發降級規則——非緊急追蹤改寄 Email＋內部群組通知，保留剩餘 Push 額度給高單價預約確認。
                </span>
              </>
            ) : (
              <>
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  額度充裕（{usagePct}%）：維持 0 元 Reply 5 氣泡合併策略，剩餘{' '}
                  {lineQuota.monthlyPushLimit - lineQuota.pushUsed} 則免費 Push 可用。
                </span>
              </>
            )}
          </div>
        </div>
      </section>

      {/* A01 - A05 Cards */}
      <section aria-label="五位 AI 虛擬員工卡片" className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {agents.map((agent) => {
          const isHalted = killSwitchActive;
          const isLockedByPhase = agent.phaseRequired > tenant.phase;

          return (
            <article key={agent.id} className="sp-card flex flex-col justify-between p-5">
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-hairline bg-surface-1 text-ink">
                      <Bot className="h-5 w-5" />
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="mono-metric rounded-xs bg-primary px-1.5 py-0.5 text-[11px] font-semibold text-on-primary">
                          {agent.code}
                        </span>
                        <h3 className="text-[15px] font-semibold text-ink">{agent.name}</h3>
                        {isHalted ? (
                          <span className="sp-badge border border-semantic-error-border bg-semantic-error-bg text-semantic-error mono-metric">
                            煞車凍結
                          </span>
                        ) : agent.enabled ? (
                          <span className="sp-badge border border-semantic-success/30 bg-semantic-success-bg text-semantic-success mono-metric">
                            運行中
                          </span>
                        ) : (
                          <span className="sp-badge border border-hairline bg-surface-1 text-ink-subtle mono-metric">
                            已暫停
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-[12px] font-medium text-ink-muted">
                        {agent.roleTitle}
                      </p>
                    </div>
                  </div>

                  {/* Individual On/Off Switch */}
                  <button
                    type="button"
                    role="switch"
                    aria-checked={agent.enabled}
                    aria-label={`${agent.enabled ? '停用' : '啟用'} ${agent.code} ${agent.name}`}
                    onClick={() => onToggleAgent(agent.id, !agent.enabled)}
                    className={`relative inline-flex h-[22px] w-[40px] shrink-0 cursor-pointer items-center rounded-full border transition-colors ${
                      agent.enabled
                        ? 'border-semantic-success bg-semantic-success'
                        : 'border-hairline-strong bg-surface-2'
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`inline-block h-[16px] w-[16px] rounded-full bg-canvas transition-transform ${
                        agent.enabled ? 'translate-x-[20px]' : 'translate-x-[2px]'
                      }`}
                    />
                  </button>
                </div>

                <p className="mt-3 text-[13px] leading-relaxed text-ink-muted">
                  {agent.description}
                </p>

                {isLockedByPhase && (
                  <div className="mt-2.5 rounded-xs border border-hairline bg-surface-1 px-2.5 py-1.5 text-[11px] text-ink-muted">
                    建議於 Phase {agent.phaseRequired} 解鎖啟用（可至「0. 企業大腦建檔」切換階段，亦可手動先開啟）。
                  </div>
                )}
              </div>

              <div className="mt-4 space-y-3 border-t border-hairline pt-3.5">
                {/* Intern vs Fulltime Mode Selector */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[12px] font-medium text-ink-muted">授權模式</span>
                  <div className="inline-flex rounded-sm border border-hairline bg-surface-1 p-0.5">
                    <button
                      type="button"
                      onClick={() => onSetAgentMode(agent.id, 'intern')}
                      className={`h-[28px] rounded-xs px-2.5 text-[12px] font-medium transition-colors ${
                        agent.mode === 'intern'
                          ? 'bg-canvas text-ink shadow-[inset_0_0_0_1px_var(--color-hairline)]'
                          : 'text-ink-muted hover:text-ink'
                      }`}
                    >
                      實習生（全需核准）
                    </button>
                    <button
                      type="button"
                      onClick={() => onSetAgentMode(agent.id, 'fulltime')}
                      className={`h-[28px] rounded-xs px-2.5 text-[12px] font-medium transition-colors ${
                        agent.mode === 'fulltime'
                          ? 'bg-primary text-on-primary'
                          : 'text-ink-muted hover:text-ink'
                      }`}
                    >
                      正職（低風險自動）
                    </button>
                  </div>
                </div>

                {/* Metrics Row */}
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-sm bg-surface-1 px-3 py-2 text-[12px]">
                  <span className="inline-flex items-center gap-1 text-ink-muted">
                    <Clock className="h-3.5 w-3.5" />
                    今日工時：
                    <strong className="mono-metric text-ink">
                      {agent.todayWorkHours.toFixed(1)} hrs
                    </strong>
                  </span>
                  <span className="text-ink-muted">
                    處理件數：
                    <strong className="mono-metric text-ink">{agent.todayProcessedCount} 件</strong>
                  </span>
                  <span className="mono-metric text-[11px] text-ink-subtle">
                    {agent.costProfile}
                  </span>
                </div>
              </div>
            </article>
          );
        })}
      </section>
    </div>
  );
}
