import { AlertOctagon, Brain, FileBarChart2, Radar } from 'lucide-react';
import type { RouteTabId } from '../types/salespilot';
import { NAV_ITEMS } from './SidebarNav';

interface MobileNavProps {
  activeTab: RouteTabId;
  killSwitchActive: boolean;
  onNavigate: (tab: RouteTabId) => void;
  onRequestToggleKillSwitch: () => void;
}

export function MobileRouteStrip({
  activeTab,
  onNavigate,
}: Pick<MobileNavProps, 'activeTab' | 'onNavigate'>) {
  return (
    <nav
      aria-label="行動版分頁列"
      className="flex gap-1.5 overflow-x-auto border-b border-hairline bg-surface-1 px-3 py-2 md:hidden"
    >
      {NAV_ITEMS.map((item) => {
        const isActive = activeTab === item.id;
        return (
          <a
            key={item.id}
            href={item.hash}
            onClick={(e) => {
              e.preventDefault();
              onNavigate(item.id);
            }}
            aria-current={isActive ? 'page' : undefined}
            className={`inline-flex h-[34px] shrink-0 items-center gap-1 rounded-sm border px-2.5 text-[12px] font-medium no-underline ${
              isActive
                ? 'border-hairline-strong bg-canvas text-ink'
                : 'border-transparent bg-transparent text-ink-muted'
            }`}
          >
            <span className="mono-metric text-[11px] text-ink-subtle">{item.indexLabel}.</span>
            {item.shortLabel}
          </a>
        );
      })}
    </nav>
  );
}

export function MobileBottomNav({
  activeTab,
  killSwitchActive,
  onNavigate,
  onRequestToggleKillSwitch,
}: MobileNavProps) {
  return (
    <nav
      aria-label="手機極速審批導覽"
      className="fixed inset-x-0 bottom-0 z-30 grid h-[58px] grid-cols-4 border-t border-hairline bg-canvas md:hidden"
    >
      <a
        href="#/command"
        onClick={(e) => {
          e.preventDefault();
          onNavigate('command');
        }}
        className={`flex min-h-[44px] flex-col items-center justify-center gap-1 text-[11px] font-medium no-underline ${
          activeTab === 'command' ? 'text-ink' : 'text-ink-muted'
        }`}
      >
        <Radar className="h-4 w-4" />
        進線審批
      </a>

      <a
        href="#/brain"
        onClick={(e) => {
          e.preventDefault();
          onNavigate('brain');
        }}
        className={`flex min-h-[44px] flex-col items-center justify-center gap-1 text-[11px] font-medium no-underline ${
          activeTab === 'brain' ? 'text-ink' : 'text-ink-muted'
        }`}
      >
        <Brain className="h-4 w-4" />
        企業大腦
      </a>

      <a
        href="#/reports"
        onClick={(e) => {
          e.preventDefault();
          onNavigate('reports');
        }}
        className={`flex min-h-[44px] flex-col items-center justify-center gap-1 text-[11px] font-medium no-underline ${
          activeTab === 'reports' ? 'text-ink' : 'text-ink-muted'
        }`}
      >
        <FileBarChart2 className="h-4 w-4" />
        CEO 戰報
      </a>

      <button
        type="button"
        onClick={onRequestToggleKillSwitch}
        className={`flex min-h-[44px] flex-col items-center justify-center gap-1 text-[11px] font-medium ${
          killSwitchActive
            ? 'bg-semantic-error-bg text-semantic-error'
            : 'text-semantic-error'
        }`}
      >
        <AlertOctagon className="h-4 w-4" />
        {killSwitchActive ? '已煞車' : '緊急煞車'}
      </button>
    </nav>
  );
}
