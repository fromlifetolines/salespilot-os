import { Brain, FileBarChart2, Megaphone, Radar } from 'lucide-react';
import type { RouteTabId } from '../types/salespilot';

interface MobileBottomNavProps {
  activeTab: RouteTabId;
  pendingApprovalsCount: number;
  onNavigate: (tab: RouteTabId) => void;
}

const MOBILE_PILLAR_TABS: ReadonlyArray<{
  id: RouteTabId;
  label: string;
  hash: string;
  icon: typeof Brain;
}> = [
  { id: 'brain', label: '大腦', hash: '#/brain', icon: Brain },
  { id: 'command', label: '指揮台', hash: '#/command', icon: Radar },
  { id: 'ads', label: '彈藥庫', hash: '#/ads', icon: Megaphone },
  { id: 'reports', label: '戰報', hash: '#/reports', icon: FileBarChart2 },
];

export function MobileBottomNav({
  activeTab,
  pendingApprovalsCount,
  onNavigate,
}: MobileBottomNavProps) {
  return (
    <nav
      aria-label="手機極速審批導覽"
      className="no-print fixed inset-x-0 bottom-0 z-30 grid h-[60px] grid-cols-4 border-t border-hairline bg-canvas md:hidden"
    >
      {MOBILE_PILLAR_TABS.map((tab) => {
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
