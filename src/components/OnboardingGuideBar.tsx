import { ArrowRight, ChevronDown, ChevronUp, Compass } from 'lucide-react';
import type { RouteTabId } from '../types/salespilot';

interface OnboardingGuideBarProps {
  activeTab: RouteTabId;
  collapsed: boolean;
  onToggleCollapse: () => void;
  onNavigate: (tab: RouteTabId) => void;
}

const GUIDE_STEPS: ReadonlyArray<{
  stepNum: string;
  label: string;
  tab: RouteTabId;
}> = [
  { stepNum: '①', label: '餵公司資料', tab: 'brain' },
  { stepNum: '②', label: '批一則 AI 回覆', tab: 'command' },
  { stepNum: '③', label: '看省下多少錢', tab: 'reports' },
];

export function OnboardingGuideBar({
  activeTab,
  collapsed,
  onToggleCollapse,
  onNavigate,
}: OnboardingGuideBarProps) {
  return (
    <div
      aria-label="3 步通關引導條"
      className="no-print border-b border-hairline bg-canvas px-3 py-1.5 sm:px-4"
    >
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-ink">
            <Compass className="h-3.5 w-3.5 text-accent-action" />
            3 步通關引導
          </span>

          {!collapsed && (
            <div className="flex flex-wrap items-center gap-1.5">
              {GUIDE_STEPS.map((step, idx) => {
                const isActive = activeTab === step.tab;
                return (
                  <div key={step.tab} className="inline-flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onNavigate(step.tab)}
                      className={`inline-flex h-[28px] items-center gap-1 rounded-sm border px-2.5 text-[12px] font-medium transition-colors ${
                        isActive
                          ? 'border-primary bg-primary text-on-primary'
                          : 'border-hairline bg-surface-1 text-ink hover:border-hairline-strong hover:bg-surface-2'
                      }`}
                    >
                      <span>{step.stepNum}</span>
                      <span>{step.label}</span>
                    </button>
                    {idx < GUIDE_STEPS.length - 1 && (
                      <ArrowRight className="h-3 w-3 text-ink-subtle" aria-hidden="true" />
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onToggleCollapse}
          aria-expanded={!collapsed}
          className="inline-flex h-[26px] shrink-0 items-center gap-1 rounded-xs px-2 text-[11px] font-medium text-ink-muted hover:bg-surface-1 hover:text-ink"
        >
          {collapsed ? (
            <>
              展開 3 步導覽
              <ChevronDown className="h-3.5 w-3.5" />
            </>
          ) : (
            <>
              收合引導
              <ChevronUp className="h-3.5 w-3.5" />
            </>
          )}
        </button>
      </div>
    </div>
  );
}
