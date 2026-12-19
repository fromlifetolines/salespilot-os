import {
  BookOpen,
  Building2,
  ChevronDown,
  LogIn,
  LogOut,
  Users,
} from 'lucide-react';
import { useViewMode } from '../contexts/ViewModeContext';
import type { RouteTabId, Tenant } from '../types/salespilot';

interface TopStatusBarProps {
  tenants: Tenant[];
  activeTenant: Tenant;
  isLiveMode: boolean;
  isAdmin: boolean;
  activeTab: RouteTabId;
  userEmail: string | null;
  killSwitchActive: boolean;
  onSelectTenant: (tenantId: string) => void;
  onNavigate: (tab: RouteTabId) => void;
  onOpenManual: () => void;
  onOpenLogin: () => void;
  onSignOut: () => void;
}

export function TopStatusBar({
  tenants,
  activeTenant,
  isLiveMode,
  isAdmin,
  activeTab,
  userEmail,
  killSwitchActive,
  onSelectTenant,
  onNavigate,
  onOpenManual,
  onOpenLogin,
  onSignOut,
}: TopStatusBarProps) {
  const { viewMode, setViewMode } = useViewMode();
  const canSwitchTenant = !isLiveMode || (isAdmin && tenants.length > 1);

  return (
    <header
      className={`sticky top-0 z-30 flex h-[52px] w-full items-center justify-between gap-2 border-b bg-canvas px-3 sm:px-4 ${
        killSwitchActive ? 'border-semantic-error' : 'border-hairline'
      }`}
    >
      {/* Left: Brand mark + Mode Badge + Tenant Display/Switcher */}
      <div className="flex min-w-0 flex-1 items-center gap-2 sm:flex-initial sm:gap-3">
        <a
          href="#/brain"
          className="flex min-h-[44px] shrink-0 items-center gap-2 rounded-sm text-ink no-underline sm:min-h-0"
        >
          <span className="flex h-7 w-7 items-center justify-center rounded-sm bg-primary text-[11px] font-semibold tracking-tight text-on-primary mono-metric">
            SP
          </span>
          <div className="hidden flex-col leading-none md:flex">
            <span className="text-[13px] font-semibold tracking-tight text-ink">
              SalesPilot OS
            </span>
            <span className="mt-0.5 text-[10px] font-medium text-ink-subtle">
              AI 虛擬行銷業務部
            </span>
          </div>
        </a>

        {/* Dual-Mode Gate Indicator */}
        <span
          title={userEmail ? `已登入帳號：${userEmail}` : '目前為公開示範假資料模式'}
          className={`sp-badge hidden shrink-0 whitespace-nowrap border sm:inline-flex mono-metric ${
            isLiveMode
              ? 'border-semantic-success/40 bg-semantic-success-bg text-semantic-success'
              : 'border-hairline bg-surface-1 text-ink-muted'
          }`}
        >
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              isLiveMode ? 'bg-semantic-success' : 'bg-ink-subtle'
            }`}
          />
          {isLiveMode ? 'LIVE 真實營運' : 'DEMO 展示模式'}
        </span>

        {canSwitchTenant ? (
          <div className="relative flex min-w-0 flex-1 items-center sm:flex-initial">
            <Building2
              className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-ink-muted"
              aria-hidden="true"
            />
            <label htmlFor="tenant-switcher" className="sr-only">
              切換企業租戶
            </label>
            <select
              id="tenant-switcher"
              value={activeTenant.id}
              onChange={(e) => onSelectTenant(e.target.value)}
              className="h-[34px] w-full min-w-0 max-w-[172px] cursor-pointer truncate whitespace-nowrap rounded-sm border border-hairline-strong bg-surface-1 pl-8 pr-7 text-[12px] font-medium leading-[32px] text-ink transition-colors hover:bg-surface-2 sm:h-[32px] sm:w-[200px] sm:max-w-none sm:text-[13px] sm:leading-[30px] [appearance:none] [-webkit-appearance:none]"
            >
              {tenants.map((tenant) => (
                <option key={tenant.id} value={tenant.id}>
                  {tenant.name}
                </option>
              ))}
            </select>
            <ChevronDown
              className="pointer-events-none absolute right-2 h-3.5 w-3.5 text-ink-muted"
              aria-hidden="true"
            />
          </div>
        ) : (
          <div className="flex min-w-0 items-center gap-1.5 rounded-sm border border-hairline bg-surface-1 px-2.5 py-1 text-[12px] font-medium text-ink">
            <Building2 className="h-3.5 w-3.5 shrink-0 text-ink-muted" />
            <span className="truncate">{activeTenant.name}</span>
          </div>
        )}
      </div>

      {/* Right: Dual View Switch + Manual + Admin Center + Login/Logout */}
      <div className="flex shrink-0 items-center gap-2">
        <div
          role="group"
          aria-label="檢視模式切換"
          className="relative hidden h-[32px] w-[164px] shrink-0 grid-cols-2 items-center rounded-sm border border-hairline bg-surface-2 p-0.5 md:inline-grid"
        >
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute bottom-0.5 left-0.5 top-0.5 w-[calc(50%-2px)] rounded-xs bg-[#171717] transition-transform duration-150 ease-out motion-reduce:transition-opacity ${
              viewMode === 'expert' ? 'translate-x-full' : 'translate-x-0'
            }`}
          />
          <button
            type="button"
            aria-pressed={viewMode === 'boss'}
            aria-label="老闆極簡：只看白話結論與關鍵動作"
            title="老闆極簡：只看白話結論與關鍵動作"
            onClick={() => setViewMode('boss')}
            className={`relative z-10 h-full whitespace-nowrap rounded-xs px-2 text-[11px] font-medium transition-transform active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-1 ${
              viewMode === 'boss'
                ? 'text-canvas'
                : 'text-[#52525B] hover:text-ink'
            }`}
          >
            老闆極簡
          </button>
          <button
            type="button"
            aria-pressed={viewMode === 'expert'}
            aria-label="專家稽核：展開技術代碼、來源浮水印與查核明細"
            title="專家稽核：展開技術代碼、來源浮水印與查核明細"
            onClick={() => setViewMode('expert')}
            className={`relative z-10 h-full whitespace-nowrap rounded-xs px-2 text-[11px] font-medium transition-transform active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-1 ${
              viewMode === 'expert'
                ? 'text-canvas'
                : 'text-[#52525B] hover:text-ink'
            }`}
          >
            專家稽核
          </button>
        </div>

        {isLiveMode && isAdmin && (
          <button
            type="button"
            onClick={() => onNavigate('admin')}
            className={`inline-flex h-[34px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-sm border px-2.5 text-[12px] font-medium transition-transform active:scale-[0.98] sm:h-[32px] ${
              activeTab === 'admin'
                ? 'border-primary bg-primary text-on-primary'
                : 'border-hairline-strong bg-surface-1 text-ink hover:bg-surface-2'
            }`}
          >
            <Users className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">代理商管理中心</span>
            <span className="sm:hidden">管理中心</span>
          </button>
        )}

        <button
          type="button"
          onClick={onOpenManual}
          aria-label="開啟操作手冊"
          className="inline-flex h-[34px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-sm border border-hairline bg-canvas px-2.5 text-[12px] font-medium text-ink transition-transform active:scale-[0.98] hover:border-hairline-strong hover:bg-surface-1 sm:h-[32px]"
        >
          <BookOpen className="h-3.5 w-3.5 text-ink-muted" />
          <span className="hidden sm:inline">操作手冊</span>
        </button>

        {isLiveMode ? (
          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex h-[34px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-sm border border-hairline-strong bg-canvas px-3 text-[12px] font-medium text-ink transition-transform active:scale-[0.98] hover:bg-surface-1 sm:h-[32px]"
          >
            <LogOut className="h-3.5 w-3.5 text-ink-muted" />
            <span>登出</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={onOpenLogin}
            className="inline-flex h-[34px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-sm bg-primary px-3 text-[12px] font-medium text-on-primary transition-transform active:scale-[0.98] hover:bg-primary-hover sm:h-[32px]"
          >
            <LogIn className="h-3.5 w-3.5" />
            <span>老闆登入</span>
          </button>
        )}
      </div>
    </header>
  );
}
