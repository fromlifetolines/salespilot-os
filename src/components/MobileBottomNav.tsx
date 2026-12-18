import { Brain, FileBarChart2, Radar, ShieldCheck } from 'lucide-react';
import type { RouteTabId } from '../types/salespilot';
import { NAV_ITEMS } from './SidebarNav';

interface MobileNavProps {
  activeTab: RouteTabId;
  pendingApprovalsCount: number;
  onNavigate: (tab: RouteTabId) => void;
}

export function MobileRouteStrip({
  activeTab,
  onNavigate,
}: Pick<MobileNavProps, 'activeTab' | 'onNavigate'>) {
  return (
    <nav
      aria-label="行動版完整分頁列"
      className="no-print flex gap-1.5 overflow-x-auto border-b border-hairline bg-surface-1 px-3 py-1.5 md:hidden"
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
            className={`inline-flex min-h-[44px] shrink-0 items-center gap-1 whitespace-nowrap rounded-sm border px-3 text-[12px] font-medium no-underline ${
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

const MOBILE_CORE_TABS: ReadonlyArray<{
  id: RouteTabId;
  label: string;
  hash: string;
  icon: typeof Brain;
}> = [
  { id: 'brain', label: '大腦', hash: '#/brain', icon: Brain },
  { id: 'command', label: '審批', hash: '#/command', icon: Radar },
  { id: 'tools', label: '工具', hash: '#/tools', icon: ShieldCheck },
  { id: 'reports', label: '月報', hash: '#/reports', icon: FileBarChart2 },
];

export function MobileBottomNav({
  activeTab,
  pendingApprovalsCount,
  onNavigate,
}: MobileNavProps) {
  return (
    <nav
      aria-label="手機極速審批導覽"
      className="no-print fixed inset-x-0 bottom-0 z-30 grid h-[60px] grid-cols-4 border-t border-hairline bg-canvas md:hidden"
    >
      {MOBILE_CORE_TABS.map((tab) => {
        const Icon = tab.icon;
        const isActive = activeTab === tab.id;

        return (
          <a
            key={tab.id}
            href={tab.hash}
            onClick={(e) => {
              e.preventDefault();
              onNavigate(tab.id);
            }}
            aria-current={isActive ? 'page' : undefined}
            className={`relative flex min-h-[48px] flex-col items-center justify-center gap-1 text-[12px] font-medium no-underline transition-colors ${
              isActive ? 'bg-surface-1 font-semibold text-ink' : 'text-ink-muted'
            }`}
          >
            <span className="relative inline-flex items-center justify-center">
              <Icon className={`h-[18px] w-[18px] ${isActive ? 'text-ink' : 'text-ink-muted'}`} />
              {tab.id === 'command' && pendingApprovalsCount > 0 && (
                <span className="mono-metric absolute -right-3 -top-1.5 inline-flex h-[16px] min-w-[16px] items-center justify-center rounded-full bg-semantic-warning px-1 text-[10px] font-semibold text-canvas">
                  {pendingApprovalsCount}
                </span>
              )}
            </span>
            <span>{tab.label}</span>
          </a>
        );
      })}
    </nav>
  );
}
