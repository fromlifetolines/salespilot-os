import { Building2, ChevronDown, ShieldAlert } from 'lucide-react';
import type { MonthlyReport, Tenant } from '../types/salespilot';
import { formatNtd, formatNumber } from '../utils/format';

interface TopStatusBarProps {
  tenants: Tenant[];
  activeTenant: Tenant;
  report: MonthlyReport;
  killSwitchActive: boolean;
  onSelectTenant: (tenantId: string) => void;
  onRequestToggleKillSwitch: () => void;
}

export function TopStatusBar({
  tenants,
  activeTenant,
  report,
  killSwitchActive,
  onSelectTenant,
  onRequestToggleKillSwitch,
}: TopStatusBarProps) {
  return (
    <header
      className={`sticky top-0 z-30 flex h-[52px] w-full items-center justify-between gap-3 border-b bg-canvas px-3 sm:px-4 ${
        killSwitchActive ? 'border-semantic-error' : 'border-hairline'
      }`}
    >
      {/* Left: Brand mark + Multi-Tenant Switcher */}
      <div className="flex min-w-0 flex-1 items-center gap-2 sm:flex-initial sm:gap-3">
        <a
          href="#/brain"
          className="flex min-h-[44px] shrink-0 items-center gap-2 rounded-sm text-ink no-underline sm:min-h-0"
        >
          <span className="flex h-7 w-7 items-center justify-center rounded-sm bg-primary text-[11px] font-semibold tracking-tight text-on-primary mono-metric">
            SP
          </span>
          <div className="hidden flex-col leading-none sm:flex">
            <span className="text-[13px] font-semibold tracking-tight text-ink">
              SalesPilot OS
            </span>
            <span className="mt-0.5 text-[10px] font-medium text-ink-subtle">
              AI 虛擬行銷業務部
            </span>
          </div>
        </a>

        <span className="hidden h-5 w-px bg-hairline sm:inline-block" aria-hidden="true" />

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
            className="h-[36px] w-full min-w-0 max-w-[190px] cursor-pointer truncate whitespace-nowrap rounded-sm border border-hairline-strong bg-surface-1 pl-8 pr-7 text-[13px] font-medium leading-[34px] text-ink transition-colors hover:bg-surface-2 sm:h-[32px] sm:w-[216px] sm:max-w-none sm:leading-[30px] [appearance:none] [-webkit-appearance:none]"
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

        <span
          className={`sp-badge hidden sm:inline-flex shrink-0 whitespace-nowrap mono-metric ${
            activeTenant.complianceLevel === 'high-risk'
              ? 'border border-semantic-error-border bg-semantic-error-bg text-semantic-error'
              : 'border border-hairline bg-surface-1 text-ink-muted'
          }`}
        >
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              activeTenant.complianceLevel === 'high-risk'
                ? 'bg-semantic-error'
                : 'bg-semantic-success'
            }`}
          />
          {activeTenant.complianceLevel === 'high-risk' ? '高風險硬鎖' : '一般合規'}
        </span>
      </div>

      {/* Center: Live Financial Reconciliation Ticker */}
      <div
        aria-label="即時財務對帳條"
        className="hidden items-center divide-x divide-hairline rounded-sm border border-hairline bg-surface-1 px-2 py-1 lg:flex"
      >
        <div className="flex items-baseline gap-1.5 px-2.5">
          <span className="text-[11px] font-medium text-ink-muted">本月進線</span>
          <span className="mono-metric text-[13px] font-semibold text-ink">
            {formatNumber(report.monthlyLeads)}
          </span>
        </div>
        <div className="flex items-baseline gap-1.5 px-2.5">
          <span className="text-[11px] font-medium text-ink-muted">約定會議</span>
          <span className="mono-metric text-[13px] font-semibold text-ink">
            {formatNumber(report.bookedMeetings)}
          </span>
        </div>
        <div className="flex items-baseline gap-1.5 px-2.5">
          <span className="text-[11px] font-medium text-ink-muted">替代業務薪資</span>
          <span className="mono-metric text-[13px] font-semibold text-semantic-success">
            {formatNtd(report.replacedSalesSalaryNtd)}
          </span>
        </div>
        <div className="flex items-baseline gap-1.5 px-2.5">
          <span className="text-[11px] font-medium text-ink-muted">LINE 省費</span>
          <span className="mono-metric text-[13px] font-semibold text-accent-action">
            {formatNtd(report.lineCostSavedNtd)}
          </span>
        </div>
      </div>

      {/* Right: Physical Tactile Toggle Global Kill Switch (44px x 24px with >=44px mobile touch area) */}
      <div className="flex shrink-0 items-center gap-2">
        <div className="flex items-center gap-1 text-right">
          <ShieldAlert
            className={`h-3.5 w-3.5 ${
              killSwitchActive ? 'text-semantic-error' : 'text-ink-subtle'
            }`}
            aria-hidden="true"
          />
          <span
            className={`text-[11px] font-medium sm:text-[12px] ${
              killSwitchActive ? 'text-semantic-error' : 'text-ink-muted'
            }`}
          >
            <span className="sm:hidden">煞車</span>
            <span className="hidden sm:inline">全局 Kill Switch</span>
          </span>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={killSwitchActive}
          aria-label={killSwitchActive ? '解除全局 Kill Switch' : '啟動全局 Kill Switch'}
          onClick={onRequestToggleKillSwitch}
          className="inline-flex min-h-[44px] min-w-[44px] shrink-0 cursor-pointer items-center justify-center sm:min-h-0 sm:min-w-0"
        >
          <span
            aria-hidden="true"
            className={`relative inline-flex h-[24px] w-[44px] items-center rounded-full border transition-colors ${
              killSwitchActive
                ? 'border-semantic-error bg-semantic-error'
                : 'border-hairline-strong bg-surface-2 hover:bg-hairline'
            }`}
          >
            <span
              className={`inline-block h-[18px] w-[18px] rounded-full bg-canvas transition-transform ${
                killSwitchActive ? 'translate-x-[22px]' : 'translate-x-[2px]'
              }`}
            />
          </span>
        </button>
      </div>
    </header>
  );
}
