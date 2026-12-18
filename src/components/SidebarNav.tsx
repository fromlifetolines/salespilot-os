import type { ComponentType } from 'react';
import {
  Brain,
  FileBarChart2,
  Megaphone,
  PanelLeftClose,
  PanelLeftOpen,
  Radar,
  RotateCcw,
  Users,
} from 'lucide-react';
import type { RouteTabId } from '../types/salespilot';

export interface NavItemConfig {
  id: RouteTabId;
  indexLabel: string;
  label: string;
  shortLabel: string;
  hash: string;
  icon: ComponentType<{ className?: string }>;
}

export const CORE_NAV_ITEMS: readonly NavItemConfig[] = [
  {
    id: 'brain',
    indexLabel: '0',
    label: '企業大腦',
    shortLabel: '大腦',
    hash: '#/brain',
    icon: Brain,
  },
  {
    id: 'command',
    indexLabel: '1',
    label: '業務指揮台',
    shortLabel: '指揮台',
    hash: '#/command',
    icon: Radar,
  },
  {
    id: 'ads',
    indexLabel: '2',
    label: '廣告彈藥庫',
    shortLabel: '彈藥庫',
    hash: '#/ads',
    icon: Megaphone,
  },
  {
    id: 'reports',
    indexLabel: '3',
    label: '真實戰報',
    shortLabel: '戰報',
    hash: '#/reports',
    icon: FileBarChart2,
  },
] as const;

interface SidebarNavProps {
  activeTab: RouteTabId;
  isLiveMode: boolean;
  isAdmin: boolean;
  collapsed: boolean;
  pendingApprovalsCount: number;
  resetFeedback: string | null;
  onNavigate: (tab: RouteTabId) => void;
  onToggleCollapse: () => void;
  onResetDemoData: () => void;
}

export function SidebarNav({
  activeTab,
  isLiveMode,
  isAdmin,
  collapsed,
  pendingApprovalsCount,
  resetFeedback,
  onNavigate,
  onToggleCollapse,
  onResetDemoData,
}: SidebarNavProps) {
  return (
    <aside
      aria-label="主導覽列"
      className={`hidden shrink-0 flex-col justify-between border-r border-hairline bg-surface-1 transition-[width] duration-150 md:flex ${
        collapsed ? 'w-[64px]' : 'w-[220px]'
      }`}
    >
      <div className="p-2.5">
        <div
          className={`mb-2 flex items-center ${
            collapsed ? 'justify-center' : 'justify-between px-2'
          }`}
        >
          {!collapsed && (
            <span className="text-[11px] font-semibold tracking-wider text-ink-subtle">
              四大核心支柱
            </span>
          )}
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={collapsed ? '展開側邊導覽列' : '收合側邊導覽列'}
            title={collapsed ? '展開側邊導覽列' : '收合側邊導覽列'}
            className="flex h-7 w-7 items-center justify-center rounded-sm text-ink-muted transition-colors hover:bg-surface-2 hover:text-ink"
          >
            {collapsed ? (
              <PanelLeftOpen className="h-4 w-4" />
            ) : (
              <PanelLeftClose className="h-4 w-4" />
            )}
          </button>
        </div>

        <nav className="space-y-1">
          {CORE_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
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
                title={collapsed ? `${item.indexLabel}. ${item.label}` : undefined}
                className={`group flex h-[38px] items-center rounded-sm text-[13px] font-medium no-underline transition-colors ${
                  collapsed ? 'justify-center px-0' : 'justify-between px-2.5'
                } ${
                  isActive
                    ? 'bg-canvas text-ink shadow-[inset_0_0_0_1px_var(--color-hairline)]'
                    : 'text-ink-muted hover:bg-surface-2 hover:text-ink'
                }`}
              >
                <span className="flex min-w-0 items-center gap-2.5">
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      isActive ? 'text-ink' : 'text-ink-subtle group-hover:text-ink-muted'
                    }`}
                  />
                  {!collapsed && (
                    <span className="truncate">
                      <span className="mono-metric mr-1.5 text-[11px] text-ink-subtle">
                        {item.indexLabel}.
                      </span>
                      {item.label}
                    </span>
                  )}
                </span>

                {!collapsed && item.id === 'command' && pendingApprovalsCount > 0 && (
                  <span className="mono-metric ml-1.5 inline-flex h-5 min-w-[20px] items-center justify-center rounded-xs bg-semantic-warning-bg px-1.5 text-[11px] font-semibold text-semantic-warning">
                    {pendingApprovalsCount}
                  </span>
                )}
              </a>
            );
          })}
        </nav>

        {/* Admin-only Agency Center entry (strictly gated by VITE_ADMIN_EMAILS) */}
        {isLiveMode && isAdmin && (
          <div className="mt-4 border-t border-hairline pt-3">
            {!collapsed && (
              <div className="mb-1.5 px-2 text-[10px] font-semibold tracking-wider text-ink-subtle">
                管理員專區
              </div>
            )}
            <a
              href="#/admin"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('admin');
              }}
              aria-current={activeTab === 'admin' ? 'page' : undefined}
              title={collapsed ? '代理商管理中心' : undefined}
              className={`group flex h-[38px] items-center rounded-sm text-[13px] font-medium no-underline transition-colors ${
                collapsed ? 'justify-center px-0' : 'gap-2.5 px-2.5'
              } ${
                activeTab === 'admin'
                  ? 'bg-canvas text-ink shadow-[inset_0_0_0_1px_var(--color-hairline)]'
                  : 'text-ink-muted hover:bg-surface-2 hover:text-ink'
              }`}
            >
              <Users className="h-4 w-4 shrink-0" />
              {!collapsed && <span className="truncate">代理商管理中心</span>}
            </a>
          </div>
        )}
      </div>

      {/* Bottom Data Mode & Sync / Reset Action */}
      <div className="border-t border-hairline p-2.5">
        {!collapsed ? (
          <div className="space-y-2 rounded-md border border-hairline bg-canvas p-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-medium text-ink-muted">執行模式</span>
              <span
                className={`mono-metric rounded-xs px-1.5 py-0.5 text-[11px] font-medium ${
                  isLiveMode
                    ? 'bg-semantic-success-bg text-semantic-success'
                    : 'bg-surface-1 text-ink'
                }`}
              >
                {isLiveMode ? 'LIVE' : 'DEMO'}
              </span>
            </div>
            <p className="text-[11px] leading-snug text-ink-subtle">
              {isLiveMode
                ? '已透過 Supabase Auth 驗證，讀寫真實多租戶資料。'
                : '公開展示模式：使用本機範例資料，零真實客戶個資請求。'}
            </p>
            <button
              type="button"
              onClick={onResetDemoData}
              className="flex h-[32px] w-full items-center justify-center gap-1.5 rounded-sm border border-hairline bg-surface-1 text-[12px] font-medium text-ink-muted transition-transform active:scale-[0.98] hover:border-hairline-strong hover:bg-surface-2 hover:text-ink"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {isLiveMode ? '同步雲端資料' : '重置 DEMO 資料'}
            </button>
            {resetFeedback && (
              <p className="text-[11px] font-medium text-semantic-success" role="status">
                {resetFeedback}
              </p>
            )}
          </div>
        ) : (
          <div className="flex flex-col items-center gap-2">
            <button
              type="button"
              onClick={onResetDemoData}
              title={isLiveMode ? '同步雲端資料' : '重置 DEMO 資料'}
              aria-label={isLiveMode ? '同步雲端資料' : '重置 DEMO 資料'}
              className="flex h-9 w-9 items-center justify-center rounded-sm border border-hairline bg-canvas text-ink-muted transition-colors hover:bg-surface-2 hover:text-ink"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>
    </aside>
  );
}
