import { BookOpen, Brain, FileBarChart2, Radar, ShieldCheck } from 'lucide-react';
import type { RouteTabId, ViewPerspective } from '../types/salespilot';
import { getVisibleNavItems } from './SidebarNav';

interface MobileNavProps {
  activeTab: RouteTabId;
  viewMode: ViewPerspective;
  pendingApprovalsCount: number;
  onNavigate: (tab: RouteTabId) => void;
  onChangeViewMode: (mode: ViewPerspective) => void;
  onOpenManual: () => void;
}

export function MobileRouteStrip({
  activeTab,
  viewMode,
  onNavigate,
  onChangeViewMode,
}: Pick<MobileNavProps, 'activeTab' | 'viewMode' | 'onNavigate' | 'onChangeViewMode'>) {
  const visibleItems = getVisibleNavItems(viewMode);

  return (
    <div className="no-print flex items-center justify-between gap-2 border-b border-hairline bg-surface-1 px-3 py-1.5 md:hidden">
      <nav
        aria-label="行動版分頁列"
        className="flex min-w-0 flex-1 gap-1.5 overflow-x-auto"
      >
        {visibleItems.map((item) => {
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
              className={`inline-flex min-h-[40px] shrink-0 items-center gap-1 whitespace-nowrap rounded-sm border px-2.5 text-[12px] font-medium no-underline ${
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

      <button
        type="button"
        onClick={() => onChangeViewMode(viewMode === 'boss' ? 'agency' : 'boss')}
        className="inline-flex min-h-[36px] shrink-0 items-center whitespace-nowrap rounded-sm border border-hairline bg-canvas px-2 text-[11px] font-semibold text-ink"
      >
        {viewMode === 'boss' ? '切完整' : '切極簡'}
      </button>
    </div>
  );
}

const AGENCY_BOTTOM_TABS: ReadonlyArray<{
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

const BOSS_BOTTOM_TABS: ReadonlyArray<{
  id: RouteTabId;
  label: string;
  hash: string;
  icon: typeof Brain;
}> = [
  { id: 'brain', label: '大腦', hash: '#/brain', icon: Brain },
  { id: 'command', label: '審批', hash: '#/command', icon: Radar },
  { id: 'reports', label: '月報', hash: '#/reports', icon: FileBarChart2 },
];

export function MobileBottomNav({
  activeTab,
  viewMode,
  pendingApprovalsCount,
  onNavigate,
  onOpenManual,
}: Pick<
  MobileNavProps,
  'activeTab' | 'viewMode' | 'pendingApprovalsCount' | 'onNavigate' | 'onOpenManual'
>) {
  const tabs = viewMode === 'boss' ? BOSS_BOTTOM_TABS : AGENCY_BOTTOM_TABS;

  return (
    <nav
      aria-label="手機極速審批導覽"
      className="no-print fixed inset-x-0 bottom-0 z-30 grid h-[60px] grid-cols-4 border-t border-hairline bg-canvas md:hidden"
    >
      {tabs.map((tab) => {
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

      {viewMode === 'boss' && (
        <button
          type="button"
          onClick={onOpenManual}
          className="flex min-h-[48px] flex-col items-center justify-center gap-1 text-[12px] font-medium text-ink-muted"
        >
          <BookOpen className="h-[18px] w-[18px]" />
          <span>手冊</span>
        </button>
      )}
    </nav>
  );
}
