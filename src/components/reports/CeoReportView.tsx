import { useState } from 'react';
import {
  Check,
  CheckCircle2,
  Globe,
  Printer,
  Send,
  Share2,
  ShieldAlert,
} from 'lucide-react';
import type {
  GeoOpportunityQuery,
  ReportSeverity,
  TenantWorkspaceBundle,
} from '../../types/salespilot';
import { formatNtd, formatNumber } from '../../utils/format';

interface CeoReportViewProps {
  bundle: TenantWorkspaceBundle;
  onSendGeoQueryToApproval: (query: GeoOpportunityQuery) => void;
}

const SEVERITY_ORDER: readonly ReportSeverity[] = [
  'Critical',
  'High',
  'Medium',
  'Low',
] as const;

const SEVERITY_STYLES: Record<ReportSeverity, string> = {
  Critical: 'border-semantic-error-border bg-semantic-error-bg text-semantic-error',
  High: 'border-semantic-warning/30 bg-semantic-warning-bg text-semantic-warning',
  Medium: 'border-accent-action/30 bg-surface-1 text-accent-action',
  Low: 'border-hairline bg-surface-1 text-ink-muted',
};

export function CeoReportView({
  bundle,
  onSendGeoQueryToApproval,
}: CeoReportViewProps) {
  const { tenant, report, approvals } = bundle;
  const [severityFilter, setSeverityFilter] = useState<'ALL' | ReportSeverity>('ALL');
  const [checkedWins, setCheckedWins] = useState<Record<string, boolean>>({});
  const [sentQueries, setSentQueries] = useState<Record<string, boolean>>({});

  const liveHardLockedCount = approvals.filter(
    (a) => a.complianceScan.status === 'hard_locked',
  ).length;
  const totalIntercepted = (report.blockedViolationsCount ?? 0) + liveHardLockedCount;

  const filteredIssues =
    severityFilter === 'ALL'
      ? report.issues
      : report.issues.filter((item) => item.severity === severityFilter);

  const handlePrintPdf = () => {
    window.print();
  };

  const handleSendGeo = (item: GeoOpportunityQuery) => {
    onSendGeoQueryToApproval(item);
    setSentQueries((prev) => ({ ...prev, [item.id]: true }));
  };

  return (
    <div className="mx-auto w-full max-w-[1440px] space-y-5">
      {/* Print-only executive header */}
      <div className="hidden border-b-2 border-primary pb-3 print:block">
        <div className="flex items-baseline justify-between">
          <h1 className="text-[22px] font-bold text-ink">
            SalesPilot OS｜CEO 白話數據月報
          </h1>
          <span className="mono-metric text-[12px] text-ink-muted">{report.periodLabel}</span>
        </div>
        <p className="mt-1 text-[13px] text-ink-muted">
          企業租戶：{tenant.name}（{tenant.industry} · {tenant.city}）
        </p>
      </div>

      {/* Screen Header */}
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-hairline pb-4 print:hidden">
        <div>
          <span className="mono-metric text-[11px] font-semibold tracking-wider text-ink-subtle">
            4. CEO MONTHLY REPORT
          </span>
          <h1 className="mt-1 text-[24px] font-semibold tracking-[-0.025em] text-ink">
            CEO 白話數據月報
          </h1>
          <p className="mt-1 text-[13px] text-ink-muted">
            {tenant.name} · {report.periodLabel}（不談複雜廣告指標，只呈現進線、約會、省薪與攔截風險）
          </p>
        </div>

        <button
          type="button"
          onClick={handlePrintPdf}
          className="sp-btn-primary no-print"
        >
          <Printer className="h-3.5 w-3.5" />
          匯出 CEO 級 PDF 戰報
        </button>
      </div>

      {/* 4 CEO Plain-Language KPI Cards */}
      <section aria-label="CEO 四大核心指標" className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="sp-card p-4">
          <div className="text-[12px] font-medium text-ink-muted">本月進線詢價</div>
          <div className="mono-metric mt-2 text-[28px] font-semibold leading-none text-ink">
            {formatNumber(report.monthlyLeads)}
          </div>
          <div className="mt-2 text-[12px] text-ink-subtle">
            平均首次回應 <span className="mono-metric font-medium text-ink">{report.avgFirstResponseSec}s</span>（2 分鐘 SLA 內）
          </div>
        </div>

        <div className="sp-card p-4">
          <div className="text-[12px] font-medium text-ink-muted">自動約成會議／初診</div>
          <div className="mono-metric mt-2 text-[28px] font-semibold leading-none text-accent-action">
            {formatNumber(report.bookedMeetings)}
          </div>
          <div className="mt-2 text-[12px] text-ink-subtle">
            進線轉預約率{' '}
            <span className="mono-metric font-medium text-ink">
              {Math.round((report.bookedMeetings / Math.max(1, report.monthlyLeads)) * 100)}%
            </span>
          </div>
        </div>

        <div className="sp-card p-4">
          <div className="text-[12px] font-medium text-ink-muted">替代初階業務薪資</div>
          <div className="mono-metric mt-2 text-[28px] font-semibold leading-none text-semantic-success">
            {formatNtd(report.replacedSalesSalaryNtd)}
          </div>
          <div className="mt-2 text-[12px] text-ink-subtle">
            另靠 0 元 Reply 省下 LINE 費{' '}
            <span className="mono-metric font-medium text-ink">
              {formatNtd(report.lineCostSavedNtd)}
            </span>
          </div>
        </div>

        <div className="sp-card p-4">
          <div className="text-[12px] font-medium text-ink-muted">合規防線攔截違規數</div>
          <div className="mono-metric mt-2 text-[28px] font-semibold leading-none text-semantic-error">
            {formatNumber(totalIntercepted)}
          </div>
          <div className="mt-2 text-[12px] text-ink-subtle">
            避免台灣廣告裁罰與客訴風險
          </div>
        </div>
      </section>

      {/* Plain-Language Executive Summary */}
      <section className="sp-card p-5">
        <h2 className="text-[15px] font-semibold text-ink">本月一句話白話總結</h2>
        <p className="mt-2 text-[14px] leading-relaxed text-ink-muted">
          {report.executiveSummary}
        </p>
      </section>

      {/* Severity Issues + 7-Day Quick Wins */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* Severity Issues (7 cols) */}
        <section aria-label="嚴重度分級檢核清單" className="sp-card p-5 xl:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline pb-3">
            <div className="flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 text-ink" />
              <h2 className="text-[15px] font-semibold text-ink">嚴重度分級檢核清單</h2>
            </div>

            <div className="no-print flex flex-wrap gap-1">
              <button
                type="button"
                onClick={() => setSeverityFilter('ALL')}
                className={`h-[26px] rounded-xs border px-2 text-[11px] font-medium ${
                  severityFilter === 'ALL'
                    ? 'border-primary bg-primary text-on-primary'
                    : 'border-hairline bg-surface-1 text-ink-muted hover:text-ink'
                }`}
              >
                全部 ({report.issues.length})
              </button>
              {SEVERITY_ORDER.map((sev) => (
                <button
                  key={sev}
                  type="button"
                  onClick={() => setSeverityFilter(sev)}
                  className={`h-[26px] rounded-xs border px-2 text-[11px] font-medium mono-metric ${
                    severityFilter === sev
                      ? 'border-primary bg-primary text-on-primary'
                      : 'border-hairline bg-surface-1 text-ink-muted hover:text-ink'
                  }`}
                >
                  {sev}
                </button>
              ))}
            </div>
          </div>

          {filteredIssues.length === 0 ? (
            <div className="mt-4 rounded-sm border border-dashed border-hairline-strong bg-surface-1 p-5 text-center text-[13px] text-ink-muted">
              此嚴重度層級目前無待處理異常項目。
            </div>
          ) : (
            <div className="mt-3.5 space-y-2.5">
              {filteredIssues.map((issue) => (
                <div
                  key={issue.id}
                  className="rounded-md border border-hairline bg-surface-1/60 p-3.5"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`sp-badge border mono-metric ${SEVERITY_STYLES[issue.severity]}`}
                    >
                      {issue.severity}
                    </span>
                    <h3 className="text-[14px] font-semibold text-ink">{issue.title}</h3>
                  </div>
                  <p className="mt-1.5 text-[13px] text-ink-muted">
                    <strong className="text-ink">商業影響：</strong>
                    {issue.plainImpact}
                  </p>
                  <p className="mt-1 text-[12px] text-ink-muted">
                    <strong className="text-ink">建議動作：</strong>
                    {issue.recommendedAction}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* 7-Day Quick Wins (5 cols) */}
        <section aria-label="本週 7 天 Quick Wins 行動清單" className="sp-card p-5 xl:col-span-5">
          <div className="flex items-center justify-between border-b border-hairline pb-3">
            <h2 className="text-[15px] font-semibold text-ink">本週 7 天 Quick Wins 行動清單</h2>
            <span className="mono-metric text-[12px] text-ink-muted">
              {Object.values(checkedWins).filter(Boolean).length} / {report.quickWins7Days.length}
            </span>
          </div>

          <ul className="mt-3.5 space-y-2.5">
            {report.quickWins7Days.map((win) => {
              const done = Boolean(checkedWins[win.id]);
              return (
                <li
                  key={win.id}
                  className={`rounded-md border p-3.5 transition-colors ${
                    done
                      ? 'border-semantic-success/30 bg-semantic-success-bg/50'
                      : 'border-hairline bg-surface-1/60'
                  }`}
                >
                  <label className="flex cursor-pointer items-start gap-2.5">
                    <input
                      type="checkbox"
                      checked={done}
                      onChange={(e) =>
                        setCheckedWins((prev) => ({
                          ...prev,
                          [win.id]: e.target.checked,
                        }))
                      }
                      className="mt-1"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <span
                          className={`text-[13px] font-semibold ${
                            done ? 'text-semantic-success line-through' : 'text-ink'
                          }`}
                        >
                          {win.title}
                        </span>
                        <span className="mono-metric rounded-xs border border-hairline bg-canvas px-1.5 py-0.5 text-[10px] text-ink-muted">
                          {win.effort === 'low' ? '低投入' : '中投入'}
                        </span>
                      </div>
                      <p className="mt-1 text-[12px] leading-relaxed text-ink-muted">
                        {win.expectedOutcome}
                      </p>
                    </div>
                  </label>
                </li>
              );
            })}
          </ul>
        </section>
      </div>

      {/* GSC Official Site + Social Dual-Track GEO Table */}
      <section
        aria-label="GSC 官網與社群雙軌高曝光低點擊 GEO 問句反哺表"
        className="sp-card p-5"
      >
        <div className="border-b border-hairline pb-3">
          <h2 className="text-[15px] font-semibold text-ink">
            GSC 官網＋IG／TikTok／YouTube 雙軌高曝光低點擊 GEO 問句反哺表
          </h2>
          <p className="mt-0.5 text-[12px] text-ink-muted">
            找出「客戶一直在搜、曝光很高，但點擊率偏低」的問句，一鍵送入 A04 產出首句直給答案的 GEO 草稿。
          </p>
        </div>

        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[680px] border-collapse text-left text-[13px]">
            <thead>
              <tr className="border-b border-hairline text-[12px] font-medium text-ink-muted">
                <th className="py-2.5 pr-3">雙軌來源</th>
                <th className="py-2.5 pr-3">高曝光問句</th>
                <th className="py-2.5 pr-3 text-right">月曝光</th>
                <th className="py-2.5 pr-3 text-right">點擊率</th>
                <th className="py-2.5 pr-3 text-right">平均排名</th>
                <th className="py-2.5 pr-3">GEO 反哺建議</th>
                <th className="no-print py-2.5 text-right">動作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-hairline">
              {report.geoOpportunityQueries.map((item) => {
                const isSent = Boolean(sentQueries[item.id]);
                return (
                  <tr key={item.id} className="align-top">
                    <td className="py-3 pr-3">
                      <span
                        className={`sp-badge border whitespace-nowrap ${
                          item.track === 'official_site'
                            ? 'border-hairline bg-surface-1 text-ink'
                            : 'border-accent-action/30 bg-canvas text-accent-action'
                        }`}
                      >
                        {item.track === 'official_site' ? (
                          <>
                            <Globe className="h-3 w-3" />
                            官網 GSC
                          </>
                        ) : (
                          <>
                            <Share2 className="h-3 w-3" />
                            社群 IG/TT/YT
                          </>
                        )}
                      </span>
                    </td>
                    <td className="py-3 pr-3 font-medium text-ink">{item.query}</td>
                    <td className="mono-metric py-3 pr-3 text-right font-semibold text-ink">
                      {formatNumber(item.impressions)}
                    </td>
                    <td className="mono-metric py-3 pr-3 text-right text-semantic-warning">
                      {item.ctrPct.toFixed(1)}%
                    </td>
                    <td className="mono-metric py-3 pr-3 text-right text-ink-muted">
                      #{item.avgPosition.toFixed(1)}
                    </td>
                    <td className="py-3 pr-3 text-[12px] text-ink-muted">
                      {item.recommendedAction}
                    </td>
                    <td className="no-print py-3 text-right">
                      <button
                        type="button"
                        onClick={() => handleSendGeo(item)}
                        className={
                          isSent
                            ? 'inline-flex h-[30px] items-center gap-1 whitespace-nowrap rounded-sm border border-semantic-success/30 bg-semantic-success-bg px-2.5 text-[11px] font-medium text-semantic-success'
                            : 'inline-flex h-[30px] items-center gap-1 whitespace-nowrap rounded-sm border border-hairline bg-canvas px-2.5 text-[11px] font-medium text-ink hover:bg-surface-1'
                        }
                      >
                        {isSent ? (
                          <>
                            <Check className="h-3 w-3" />
                            已送審批
                          </>
                        ) : (
                          <>
                            <Send className="h-3 w-3" />
                            轉 GEO 草稿
                          </>
                        )}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {Object.values(sentQueries).some(Boolean) && (
          <div className="no-print mt-3 flex items-center gap-1.5 text-[12px] font-medium text-semantic-success">
            <CheckCircle2 className="h-3.5 w-3.5" />
            已將選取的高曝光問句寫入「1. 業務指揮台」待審批佇列。
          </div>
        )}
      </section>
    </div>
  );
}
