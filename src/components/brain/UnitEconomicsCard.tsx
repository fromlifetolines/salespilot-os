import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Coins, Save } from 'lucide-react';
import { useViewMode } from '../../contexts/ViewModeContext';
import {
  computeUnitEconomics,
  DEFAULT_UNIT_ECONOMICS,
} from '../../services/adDiagnostics';
import type { LiveDispatchResult } from '../../services/supabaseAdapter';
import type { Tenant, UnitEconomics } from '../../types/salespilot';

interface UnitEconomicsCardProps {
  tenant: Tenant;
  isLiveMode: boolean;
  saving?: boolean;
  saveResult?: LiveDispatchResult | null;
  onSaveUnitEconomics: (ue: UnitEconomics) => Promise<void> | void;
}

const CURRENCY_OPTIONS = ['TWD', 'USD', 'HKD', 'JPY'] as const;

export function UnitEconomicsCard({
  tenant,
  isLiveMode,
  saving = false,
  saveResult = null,
  onSaveUnitEconomics,
}: UnitEconomicsCardProps) {
  const { isExpertView } = useViewMode();
  const initial = tenant.unitEconomics ?? {
    ...DEFAULT_UNIT_ECONOMICS,
    avgOrderValue: 0,
  };

  const [avgOrderValueRaw, setAvgOrderValueRaw] = useState(
    initial.avgOrderValue > 0 ? String(initial.avgOrderValue) : '0',
  );
  const [grossMarginRaw, setGrossMarginRaw] = useState(String(initial.grossMarginPct));
  const [salesCycleRaw, setSalesCycleRaw] = useState(String(initial.salesCycleDays));
  const [currency, setCurrency] = useState(initial.currency || 'TWD');
  const [inlineError, setInlineError] = useState<string | null>(null);

  useEffect(() => {
    const next = tenant.unitEconomics ?? DEFAULT_UNIT_ECONOMICS;
    setAvgOrderValueRaw(String(next.avgOrderValue));
    setGrossMarginRaw(String(next.grossMarginPct));
    setSalesCycleRaw(String(next.salesCycleDays));
    setCurrency(next.currency || 'TWD');
    setInlineError(null);
  }, [tenant.id, tenant.unitEconomics]);

  const parsed: UnitEconomics = useMemo(
    () => ({
      avgOrderValue: Number.isFinite(Number(avgOrderValueRaw))
        ? Number(avgOrderValueRaw)
        : 0,
      grossMarginPct: Number.isFinite(Number(grossMarginRaw))
        ? Number(grossMarginRaw)
        : 0,
      salesCycleDays: Number.isFinite(Number(salesCycleRaw))
        ? Number(salesCycleRaw)
        : 0,
      currency: currency.toUpperCase() || 'TWD',
    }),
    [avgOrderValueRaw, grossMarginRaw, salesCycleRaw, currency],
  );

  const derived = useMemo(() => computeUnitEconomics(parsed), [parsed]);
  const nf = useMemo(() => new Intl.NumberFormat('zh-TW'), []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!Number.isFinite(parsed.avgOrderValue) || parsed.avgOrderValue < 0) {
      setInlineError(
        '儲存失敗，平均客單價不可為負數，請輸入 0 或以上之有效金額後重試。',
      );
      return;
    }
    if (
      !Number.isFinite(parsed.grossMarginPct) ||
      parsed.grossMarginPct < 0 ||
      parsed.grossMarginPct > 100
    ) {
      setInlineError(
        '儲存失敗，毛利率須介於 0% 至 100% 之間，請調整數值後重試。',
      );
      return;
    }
    if (!Number.isFinite(parsed.salesCycleDays) || parsed.salesCycleDays < 0) {
      setInlineError(
        '儲存失敗，平均成交天數不可為負數，請輸入 0 或以上之整數後重試。',
      );
      return;
    }
    setInlineError(null);
    await onSaveUnitEconomics({
      avgOrderValue: Math.max(0, parsed.avgOrderValue),
      grossMarginPct: Math.max(0, Math.min(100, parsed.grossMarginPct)),
      salesCycleDays: Math.max(0, Math.round(parsed.salesCycleDays)),
      currency: parsed.currency,
    });
  };

  return (
    <section
      aria-label="單位經濟參數設定"
      className="sp-card p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-hairline pb-3">
        <div className="flex items-start gap-2.5">
          <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-sm border border-hairline bg-surface-1 text-ink">
            <Coins className="h-3.5 w-3.5" />
          </div>
          <div>
            <h2 className="text-[16px] font-semibold tracking-[-0.015em] text-ink">
              單位經濟參數（單一來源）
            </h2>
            <p className="mt-0.5 text-[12px] text-ink-muted">
              設定後供「3. 真實戰報」統一計算保本 ROAS、保本 CPA 與歸因延遲天數。填寫 0 代表尚未設定，絕不填入假業績。
            </p>
          </div>
        </div>
        {isExpertView && (
          <span className="mono-metric text-[11px] uppercase tracking-wider text-ink-subtle">
            {isLiveMode ? 'SRC: TENANTS.UNIT_ECONOMICS' : 'SRC: DEMO_LOCAL'}
          </span>
        )}
      </div>

      <form onSubmit={(e) => void handleSubmit(e)} noValidate className="mt-4 space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="ue-aov"
              className="mb-1.5 block text-[12px] font-medium text-ink"
            >
              平均客單價（0 代表未設定）
            </label>
            <input
              id="ue-aov"
              type="number"
              min={0}
              step="any"
              inputMode="decimal"
              value={avgOrderValueRaw}
              onChange={(e) => {
                setAvgOrderValueRaw(e.target.value);
                if (inlineError) setInlineError(null);
              }}
              className="min-h-[44px] w-full rounded-sm border border-hairline-strong bg-canvas px-3 text-[16px] text-ink mono-metric md:min-h-[38px] md:text-[13px]"
            />
          </div>

          <div>
            <label
              htmlFor="ue-margin"
              className="mb-1.5 block text-[12px] font-medium text-ink"
            >
              毛利率 %（0–100）
            </label>
            <input
              id="ue-margin"
              type="number"
              min={0}
              max={100}
              step="any"
              inputMode="decimal"
              value={grossMarginRaw}
              onChange={(e) => {
                setGrossMarginRaw(e.target.value);
                if (inlineError) setInlineError(null);
              }}
              className="min-h-[44px] w-full rounded-sm border border-hairline-strong bg-canvas px-3 text-[16px] text-ink mono-metric md:min-h-[38px] md:text-[13px]"
            />
          </div>

          <div>
            <label
              htmlFor="ue-cycle"
              className="mb-1.5 block text-[12px] font-medium text-ink"
            >
              平均成交天數（歸因延遲保護）
            </label>
            <input
              id="ue-cycle"
              type="number"
              min={0}
              step={1}
              inputMode="numeric"
              value={salesCycleRaw}
              onChange={(e) => {
                setSalesCycleRaw(e.target.value);
                if (inlineError) setInlineError(null);
              }}
              className="min-h-[44px] w-full rounded-sm border border-hairline-strong bg-canvas px-3 text-[16px] text-ink mono-metric md:min-h-[38px] md:text-[13px]"
            />
          </div>

          <div>
            <label
              htmlFor="ue-currency"
              className="mb-1.5 block text-[12px] font-medium text-ink"
            >
              預設幣別
            </label>
            <select
              id="ue-currency"
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
              className="min-h-[44px] w-full rounded-sm border border-hairline-strong bg-canvas px-3 text-[16px] text-ink mono-metric md:min-h-[38px] md:text-[13px]"
            >
              {CURRENCY_OPTIONS.map((code) => (
                <option key={code} value={code}>
                  {code}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Live Break-even Preview */}
        <div className="grid grid-cols-1 gap-3 border-t border-hairline pt-4 sm:grid-cols-2">
          <div className="rounded-sm border border-hairline bg-surface-1 px-4 py-3">
            <div className="text-[11px] font-medium text-ink-muted">
              換算保本 ROAS（1 ÷ 毛利率）
            </div>
            <div className="mono-metric mt-1 text-[20px] font-semibold text-ink">
              {derived.breakEvenRoas !== null ? `${derived.breakEvenRoas}x` : '尚未設定'}
            </div>
          </div>

          <div className="rounded-sm border border-hairline bg-surface-1 px-4 py-3">
            <div className="text-[11px] font-medium text-ink-muted">
              換算保本 CPA 上限（客單價 × 毛利率）
            </div>
            <div className="mono-metric mt-1 text-[20px] font-semibold text-ink">
              {derived.breakEvenCpa !== null
                ? `${derived.currency} ${nf.format(derived.breakEvenCpa)}`
                : '尚未設定'}
            </div>
          </div>
        </div>

        {inlineError && (
          <p role="alert" className="text-[12px] font-medium text-semantic-error">
            {inlineError}
          </p>
        )}

        {saveResult && (
          <div
            role="status"
            className={`flex items-center gap-2 rounded-sm border px-3 py-2 text-[12px] ${
              saveResult.ok
                ? 'border-semantic-success/30 bg-semantic-success-bg text-semantic-success'
                : 'border-semantic-error-border bg-semantic-error-bg text-semantic-error'
            }`}
          >
            {saveResult.ok && <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />}
            <span>{saveResult.message}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-end gap-2">
          <button
            type="submit"
            disabled={saving}
            aria-disabled={saving}
            className="sp-btn-primary min-h-[44px] w-full sm:w-auto md:min-h-[36px]"
          >
            <Save className="h-3.5 w-3.5" />
            {saving ? '正在同步單位經濟...' : '儲存單位經濟參數'}
          </button>
        </div>
      </form>
    </section>
  );
}
