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
  { stepNum: '1', label: '設定企業大腦', tab: 'brain' },
  { stepNum: '2', label: '審批 LINE 回覆', tab: 'command' },
  { stepNum: '3', label: '產出廣告切角', tab: 'ads' },
  { stepNum: '4', label: '看真實戰報', tab: 'reports' },
];

export function OnboardingGuideBar({
  activeTab,
  collapsed,
  onToggleCollapse,
  onNavigate,
}: OnboardingGuideBarProps) {
  return (
    <div
      aria-label="4 步通關引導條"
      className="no-print border-b border-hairline bg-surface-1 px-3 py-1 sm:px-4"
    >
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-ink-subtle">
            <Compass className="h-3 w-3 text-ink-subtle" />
            快速上手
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
                      className={`inline-flex h-[24px] items-center gap-1 rounded-sm border px-2 text-[11px] font-medium transition-transform active:scale-[0.98] ${
                        isActive
                          ? 'border-ink-muted bg-canvas text-ink'
                          : 'border-transparent bg-transparent text-ink-subtle hover:border-hairline hover:bg-canvas hover:text-ink-muted'
                      }`}
                    >
                      <span className="mono-metric text-[10px] opacity-75">{step.stepNum}.</span>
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
          className="inline-flex h-[24px] shrink-0 items-center gap-1 rounded-xs px-2 text-[11px] font-medium text-ink-subtle hover:bg-canvas hover:text-ink-muted"
        >
          {collapsed ? (
            <>
              展開導覽
              <ChevronDown className="h-3.5 w-3.5" />
            </>
          ) : (
            <>
              收合導覽
              <ChevronUp className="h-3.5 w-3.5" />
            </>
          )}
        </button>
      </div>
    </div>
  );
}
