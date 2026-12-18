import type { ComponentType } from 'react';
import {
  Bot,
  Brain,
  Cable,
  FileBarChart2,
  PanelLeftClose,
  PanelLeftOpen,
  Radar,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react';
import type { RouteTabId, ViewPerspective } from '../types/salespilot';

export interface NavItemConfig {
  id: RouteTabId;
  indexLabel: string;
  label: string;
  shortLabel: string;
  hash: string;
  bossVisible: boolean;
  icon: ComponentType<{ className?: string }>;
}

export const NAV_ITEMS: readonly NavItemConfig[] = [
  {
    id: 'brain',
    indexLabel: '0',
    label: '企業大腦建檔',
    shortLabel: '企業大腦',
    hash: '#/brain',
    bossVisible: true,
    icon: Brain,
  },
  {
    id: 'command',
    indexLabel: '1',
    label: '業務指揮台',
    shortLabel: '指揮台',
    hash: '#/command',
    bossVisible: true,
    icon: Radar,
  },
  {
    id: 'agents',
    indexLabel: '2',
    label: 'AI 虛擬員工',
    shortLabel: 'AI 員工',
    hash: '#/agents',
    bossVisible: false,
    icon: Bot,
  },
  {
    id: 'tools',
    indexLabel: '3',
    label: '合規與省費工具箱',
    shortLabel: '合規省費',
    hash: '#/tools',
    bossVisible: false,
    icon: ShieldCheck,
  },
  {
    id: 'reports',
    indexLabel: '4',
    label: 'CEO 白話月報',
    shortLabel: '戰報月報',
    hash: '#/reports',
    bossVisible: true,
    icon: FileBarChart2,
  },
  {
    id: 'architecture',
    indexLabel: '5',
    label: '系統架構與接線狀態',
    shortLabel: '架構接線',
    hash: '#/architecture',
    bossVisible: false,
    icon: Cable,
  },
] as const;

export function getVisibleNavItems(viewMode: ViewPerspective): readonly NavItemConfig[] {
  if (viewMode === 'boss') {
    return NAV_ITEMS.filter((item) => item.bossVisible);
  }
  return NAV_ITEMS;
}

interface SidebarNavProps {
  activeTab: RouteTabId;
  viewMode: ViewPerspective;
  collapsed: boolean;
  dataMode: 'mock' | 'supabase';
  pendingApprovalsCount: number;
  resetFeedback: string | null;
  onNavigate: (tab: RouteTabId) => void;
  onChangeViewMode: (mode: ViewPerspective) => void;
  onToggleCollapse: () => void;
  onResetDemoData: () => void;
}

export function SidebarNav({
  activeTab,
  viewMode,
  collapsed,
  dataMode,
  pendingApprovalsCount,
  resetFeedback,
  onNavigate,
  onChangeViewMode,
  onToggleCollapse,
  onResetDemoData,
}: SidebarNavProps) {
  const visibleItems = getVisibleNavItems(viewMode);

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
              {viewMode === 'boss' ? '老闆極簡導覽' : '代理商完整導覽'}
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
          {visibleItems.map((item) => {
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

        {!collapsed && viewMode === 'boss' && (
          <button
            type="button"
            onClick={() => onChangeViewMode('agency')}
            className="mt-3 w-full rounded-sm border border-dashed border-hairline-strong bg-transparent px-2.5 py-2 text-left text-[11px] text-ink-muted transition-colors hover:bg-surface-2 hover:text-ink"
          >
            需要進階工具或接線設定？
            <span className="mt-0.5 block font-semibold text-accent-action">
              切換至代理商完整視角（6 分頁）→
            </span>
          </button>
        )}
      </div>

      {/* Bottom DataAdapter Status & Reset Demo Action */}
      <div className="border-t border-hairline p-2.5">
        {!collapsed ? (
          <div className="space-y-2 rounded-md border border-hairline bg-canvas p-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-medium text-ink-muted">資料層模式</span>
              <span
                className={`mono-metric rounded-xs px-1.5 py-0.5 text-[11px] font-medium ${
                  dataMode === 'supabase'
                    ? 'bg-semantic-success-bg text-semantic-success'
                    : 'bg-surface-1 text-ink'
                }`}
              >
                {dataMode === 'mock' ? '[MOCK]' : 'SUPABASE'}
              </span>
            </div>
            <p className="text-[11px] leading-snug text-ink-subtle">
              {dataMode === 'supabase'
                ? '已連線 Supabase 真實多租戶資料庫與 Make #2 核准發送。'
                : '操作狀態自動寫入本機 localStorage，重整頁面不遺失。'}
            </p>
            <button
              type="button"
              onClick={onResetDemoData}
              className="flex h-[30px] w-full items-center justify-center gap-1.5 rounded-sm border border-hairline bg-surface-1 text-[12px] font-medium text-ink-muted transition-colors hover:border-hairline-strong hover:bg-surface-2 hover:text-ink"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {dataMode === 'supabase' ? '重新同步 Supabase' : '一鍵重置範例資料'}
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
              title={dataMode === 'supabase' ? '重新同步 Supabase' : '一鍵重置範例資料'}
              aria-label={dataMode === 'supabase' ? '重新同步 Supabase' : '一鍵重置範例資料'}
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
