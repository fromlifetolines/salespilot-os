import { useMemo, useState } from 'react';
import { CheckCircle2, Save, ShieldCheck } from 'lucide-react';
import { useViewMode } from '../../contexts/ViewModeContext';
import {
  computeAuditScore,
  computeSystemAutoChecks,
  getStatusDotColor,
  getStatusLabelZh,
  TRACKING_AUDIT_DEFINITIONS,
  validateAuditCheckUpdate,
} from '../../services/healthAudit';
import type { LiveDispatchResult } from '../../services/supabaseAdapter';
import type {
  AdPerformanceSnapshot,
  AuditCheckStatus,
  AuditChecksMap,
  LeadItem,
  Tenant,
} from '../../types/salespilot';

interface TrackingAuditPanelProps {
  tenant: Tenant;
  forbiddenWords: string[];
  leads: LeadItem[];
  adSnapshots: AdPerformanceSnapshot[];
  isLiveMode: boolean;
  saving?: boolean;
  onSaveAuditChecks: (nextChecks: AuditChecksMap) => Promise<LiveDispatchResult>;
}

const STATUS_OPTIONS: Array<{ value: AuditCheckStatus; label: string }> = [
  { value: 'unverified', label: '待檢測' },
  { value: 'pass', label: '通過' },
  { value: 'warn', label: '警告' },
  { value: 'fail', label: '失敗' },
];

export function TrackingAuditPanel({
  tenant,
  forbiddenWords,
  leads,
  adSnapshots,
  isLiveMode,
  saving = false,
  onSaveAuditChecks,
}: TrackingAuditPanelProps) {
  const { isExpertView } = useViewMode();
  const [draftChecks, setDraftChecks] = useState<AuditChecksMap>(
    () => tenant.auditChecks ?? {},
  );
  const [rowErrors, setRowErrors] = useState<Record<string, string>>({});
  const [saveNotice, setSaveNotice] = useState<LiveDispatchResult | null>(null);

  // Industry benchmark signal-loss interactive slider (non-account estimate)
  const [monthlyEvents, setMonthlyEvents] = useState(500);
  const [lossPct, setLossPct] = useState(35);

  const scoreSummary = useMemo(
    () => computeAuditScore(TRACKING_AUDIT_DEFINITIONS, draftChecks),
    [draftChecks],
  );
  const systemChecks = useMemo(
    () =>
      computeSystemAutoChecks({
        tenant,
        forbiddenWords,
        leads,
        adSnapshots,
      }),
    [tenant, forbiddenWords, leads, adSnapshots],
  );

  const recoveredEvents = Math.round((monthlyEvents * lossPct) / 100);
  const clientOnlyEvents = Math.max(0, monthlyEvents - recoveredEvents);
  const clientBarScale = monthlyEvents > 0 ? clientOnlyEvents / monthlyEvents : 0;

  const updateRowField = (
    id: string,
    status: AuditCheckStatus,
    evidenceNote: string,
  ) => {
    setDraftChecks((prev) => ({
      ...prev,
      [id]: {
        status,
        evidenceNote,
        checkedAt:
          status === 'unverified' ? '' : new Date().toISOString().slice(0, 10),
      },
    }));
    if (rowErrors[id]) {
      setRowErrors((prev) => {
        const copy = { ...prev };
        delete copy[id];
        return copy;
      });
    }
    if (saveNotice) setSaveNotice(null);
  };

  const handleSaveAll = async () => {
    const errors: Record<string, string> = {};
    for (const def of TRACKING_AUDIT_DEFINITIONS) {
      const rec = draftChecks[def.id];
      const status: AuditCheckStatus = rec?.status ?? 'unverified';
      const note = rec?.evidenceNote ?? '';
      const check = validateAuditCheckUpdate(status, note);
      if (!check.ok && check.error) {
        errors[def.id] = check.error;
      }
    }
    if (Object.keys(errors).length > 0) {
      setRowErrors(errors);
      setSaveNotice({
        ok: false,
        message: '儲存已阻擋，部分已標記狀態的項目缺少查核依據（至少 4 字），請補齊紅字提示欄位後重試。',
      });
      return;
    }
    setRowErrors({});
    const res = await onSaveAuditChecks(draftChecks);
    setSaveNotice(res);
  };

  return (
    <div className="space-y-5">
      {/* Summary Score Strip */}
      <section className="sp-card p-5">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <div className="text-[12px] font-medium text-ink-muted">已核對達標分</div>
            <div className="mono-metric mt-1.5 text-[28px] font-semibold leading-none text-ink">
              {scoreSummary.verifiedScore !== null
                ? `${scoreSummary.verifiedScore}`
                : <span className="text-[16px] text-ink-subtle">覆蓋率不足，暫不計總分</span>}
            </div>
          </div>
          <div>
            <div className="text-[12px] font-medium text-ink-muted">檢核覆蓋率</div>
            <div className="mono-metric mt-1.5 text-[28px] font-semibold leading-none text-ink">
              {scoreSummary.coveragePct}%
            </div>
          </div>
          <div className="flex flex-col justify-between">
            <div className="text-[12px] text-ink-muted">
              通過 <span className="mono-metric text-ink">{scoreSummary.passCount}</span> · 警告{' '}
              <span className="mono-metric text-ink">{scoreSummary.warnCount}</span> · 失敗{' '}
              <span className="mono-metric text-ink">{scoreSummary.failCount}</span> · 待檢測{' '}
              <span className="mono-metric text-ink">{scoreSummary.unverifiedCount}</span>
            </div>
            {isExpertView && (
              <div className="sp-watermark mt-2">
                SRC: {isLiveMode ? 'TENANTS.AUDIT_CHECKS' : 'DEMO_LOCAL'} · UNVERIFIED_EXCLUDED
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Industry Benchmark Signal-Loss Slider */}
      <section className="sp-card p-5">
        <div className="flex flex-wrap items-start justify-between gap-2 border-b border-hairline pb-3">
          <div>
            <h2 className="text-[15px] font-semibold text-ink">
              追蹤訊號漏損基準試算
            </h2>
            <p className="mt-0.5 text-[12px] text-ink-muted">
              比較僅靠瀏覽器像素 vs. 導入伺服器端 CAPI / Enhanced Conversions 的常見 30%–40% 訊號落差區間。
            </p>
          </div>
          <span className="sp-watermark">
            EST: INDUSTRY_BENCHMARK · NON-ACCOUNT_DATA
          </span>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <label
              htmlFor="sig-events"
              className="mb-1 flex items-center justify-between text-[12px] font-medium text-ink"
            >
              <span>假設每月轉換事件數</span>
              <span className="mono-metric">{monthlyEvents} 筆</span>
            </label>
            <input
              id="sig-events"
              type="range"
              min={50}
              max={3000}
              step={50}
              value={monthlyEvents}
              onChange={(e) => setMonthlyEvents(Number(e.target.value))}
              className="h-9 w-full accent-primary"
            />
          </div>
          <div>
            <label
              htmlFor="sig-loss"
              className="mb-1 flex items-center justify-between text-[12px] font-medium text-ink"
            >
              <span>常見前端訊號流失基準（30%–40%）</span>
              <span className="mono-metric">{lossPct}%</span>
            </label>
            <input
              id="sig-loss"
              type="range"
              min={20}
              max={50}
              step={1}
              value={lossPct}
              onChange={(e) => setLossPct(Number(e.target.value))}
              className="h-9 w-full accent-primary"
            />
          </div>
        </div>

        <div className="mt-4 space-y-2.5 text-[12px]">
          <div>
            <div className="flex justify-between">
              <span className="text-ink-muted">僅靠前端 Pixel / gtag（推估可觀測）</span>
              <span className="mono-metric font-semibold text-ink">{clientOnlyEvents} 筆</span>
            </div>
            <div className="mt-1 h-2.5 w-full overflow-hidden rounded-xs bg-surface-2">
              <div
                className="h-full origin-left bg-ink-subtle transition-transform duration-200"
                style={{ transform: `scaleX(${clientBarScale})` }}
              />
            </div>
          </div>

          <div>
            <div className="flex justify-between">
              <span className="font-medium text-ink">
                接入伺服器端 CAPI / EC（多保留約 {recoveredEvents} 筆訊號）
              </span>
              <span className="mono-metric font-semibold text-ink">{monthlyEvents} 筆</span>
            </div>
            <div className="mt-1 h-2.5 w-full overflow-hidden rounded-xs bg-surface-2">
              <div
                className="h-full origin-left bg-primary transition-transform duration-200"
                style={{ transform: 'scaleX(1)' }}
              />
            </div>
          </div>
        </div>
      </section>

      {/* System Auto-Measured Checks (read-only, cannot be faked) */}
      <section className="sp-card p-5">
        <div className="flex items-center gap-2 border-b border-hairline pb-3">
          <ShieldCheck className="h-4 w-4 text-ink" />
          <h2 className="text-[15px] font-semibold text-ink">
            系統自動實測項（唯讀，不可手動覆蓋）
          </h2>
        </div>
        <div className="mt-3 divide-y divide-hairline">
          {systemChecks.map((item) => (
            <div
              key={item.id}
              className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-[13px]"
            >
              <div className="min-w-0 flex-1">
                <div className="font-medium text-ink">{item.label}</div>
                <div className="mt-0.5 text-[12px] text-ink-muted">{item.detail}</div>
              </div>
              <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-hairline bg-canvas px-2.5 py-0.5 text-[11px] font-medium text-ink">
                <span
                  className="h-1.5 w-1.5 rounded-full"
                  style={{ backgroundColor: getStatusDotColor(item.status) }}
                />
                {getStatusLabelZh(item.status)}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* 8 Industry Tracking Gates */}
      <section className="sp-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline pb-3">
          <div>
            <h2 className="text-[15px] font-semibold text-ink">
              追蹤與歸因 8 項行業通行門檻
            </h2>
            <p className="mt-0.5 text-[12px] text-ink-muted">
              外部平台尚未接通前預設一律為「待檢測」。改為通過／警告／失敗時，須填寫至少 4 字查核依據與日期。
            </p>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSaveAll()}
            className="sp-btn-primary min-h-[44px] md:min-h-[36px]"
          >
            <Save className="h-3.5 w-3.5" />
            {saving ? '正在儲存...' : '儲存體檢草稿'}
          </button>
        </div>

        {saveNotice && (
          <div
            role="status"
            className={`mt-3 flex items-center gap-2 rounded-sm border px-3 py-2 text-[12px] ${
              saveNotice.ok
                ? 'border-semantic-success/30 bg-semantic-success-bg text-semantic-success'
                : 'border-semantic-error-border bg-semantic-error-bg text-semantic-error'
            }`}
          >
            {saveNotice.ok && <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />}
            <span>{saveNotice.message}</span>
          </div>
        )}

        <div className="mt-3 divide-y divide-hairline">
          {TRACKING_AUDIT_DEFINITIONS.map((def) => {
            const rec = draftChecks[def.id] ?? {
              status: 'unverified' as AuditCheckStatus,
              evidenceNote: '',
              checkedAt: '',
            };
            const rowErr = rowErrors[def.id];
            return (
              <div key={def.id} className="space-y-2.5 py-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className="h-1.5 w-1.5 shrink-0 rounded-full"
                        style={{ backgroundColor: getStatusDotColor(rec.status) }}
                      />
                      <span className="text-[14px] font-semibold text-ink">
                        {def.label}
                      </span>
                      {isExpertView && (
                        <span className="sp-watermark">WT: {def.weight}</span>
                      )}
                    </div>
                    <p className="mt-1 text-[12px] text-ink-muted">{def.plainImpact}</p>
                    {isExpertView && (
                      <p className="mt-1 text-[11px] text-ink-subtle">
                        門檻：{def.threshold}｜修復指引：{def.fixGuide}
                      </p>
                    )}
                  </div>

                  <select
                    aria-label={`${def.label} 檢核狀態`}
                    value={rec.status}
                    onChange={(e) =>
                      updateRowField(
                        def.id,
                        e.target.value as AuditCheckStatus,
                        rec.evidenceNote,
                      )
                    }
                    className="min-h-[44px] shrink-0 rounded-sm border border-hairline-strong bg-canvas px-3 text-[16px] text-ink md:min-h-[34px] md:text-[12px]"
                  >
                    {STATUS_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <input
                    type="text"
                    aria-label={`${def.label} 查核依據`}
                    value={rec.evidenceNote}
                    onChange={(e) =>
                      updateRowField(def.id, rec.status, e.target.value)
                    }
                    placeholder="查核依據與日期（選填；設為通過／警告／失敗時必填，至少 4 字，例：2026-12-19 Tag Assistant 截圖確認）"
                    className={`min-h-[44px] w-full rounded-sm border bg-canvas px-3 text-[16px] text-ink md:min-h-[34px] md:text-[12px] ${
                      rowErr ? 'border-semantic-error' : 'border-hairline'
                    }`}
                  />
                  {rowErr && (
                    <p role="alert" className="mt-1 text-[12px] text-semantic-error">
                      {rowErr}
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
