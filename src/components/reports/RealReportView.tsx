import { useMemo, useState } from 'react';
import {
  Calculator,
  Check,
  Download,
  Printer,
  RefreshCw,
} from 'lucide-react';
import { evaluateLeadIntent } from '../../services/leadIntentScoring';
import {
  calculateRoasDiagnostics,
  generateMonthlyRenewalReportHtml,
} from '../../services/roasDiagnostics';
import type { TenantWorkspaceBundle } from '../../types/salespilot';
import { triggerBlobDownload } from '../../utils/brainExport';
import { formatNtd, formatNumber } from '../../utils/format';

interface RealReportViewProps {
  bundle: TenantWorkspaceBundle;
  isLiveMode: boolean;
  syncLoading?: boolean;
  onRefreshLive?: () => void;
}

function formatDurationMs(ms: number): string {
  const totalSec = Math.max(0, Math.round(ms / 1000));
  if (totalSec < 60) return `${totalSec} 秒`;
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  if (mins < 60) return `${mins} 分 ${secs} 秒`;
  const hrs = Math.floor(mins / 60);
  const remMins = mins % 60;
  return `${hrs} 小時 ${remMins} 分`;
}

export function RealReportView({
  bundle,
  isLiveMode,
  syncLoading = false,
  onRefreshLive,
}: RealReportViewProps) {
  const { tenant, leads, approvals } = bundle;

  // No-API ROAS / Break-even CPA / MER quick diagnostic inputs
  const [adSpendNtd, setAdSpendNtd] = useState(30000);
  const [clicks, setClicks] = useState(1200);
  const [conversions, setConversions] = useState(8);
  const [avgOrderValueNtd, setAvgOrderValueNtd] = useState(
    tenant.avgOrderValueNtd > 0 ? Math.min(tenant.avgOrderValueNtd, 120000) : 18000,
  );
  const [grossMarginPct, setGrossMarginPct] = useState(55);
  const [exportNotice, setExportNotice] = useState<string | null>(null);

  // Strictly real stats derived from actual approval_tasks & leads records (zero fake inflation)
  const realStats = useMemo(() => {
    const totalInquiries = Math.max(approvals.length, leads.length);
    const approvedTasks = approvals.filter((a) => a.status === 'approved');
    const pendingTasks = approvals.filter((a) => a.status === 'pending');
    const rejectedTasks = approvals.filter((a) => a.status === 'rejected');

    const decidedCount = approvedTasks.length + rejectedTasks.length;
    const approvalRateLabel =
      decidedCount > 0
        ? `${Math.round((approvedTasks.length / decidedCount) * 100)}%（${approvedTasks.length}/${decidedCount}）`
        : '尚無已審批紀錄';

    const highIntentCount = leads.filter((lead) => {
      const evalRes = evaluateLeadIntent({
        text: `${lead.contextLabel} ${lead.inquirySummary}`,
        icpGrade: lead.icpGrade,
        stage: lead.stage,
        hasStitchedIdentity: lead.identityStitchStatus === 'matched_line_email',
      });
      return evalRes.level === 'high';
    }).length;

    // Real average handling time from sentAt - createdAt on approved tasks
    const validDurationsMs: number[] = [];
    for (const task of approvedTasks) {
      if (task.sentAt && task.createdAt) {
        const start = Date.parse(task.createdAt);
        const end = Date.parse(task.sentAt);
        if (Number.isFinite(start) && Number.isFinite(end) && end >= start) {
          validDurationsMs.push(end - start);
        }
      }
    }
    const avgResponseTimeLabel =
      validDurationsMs.length > 0
        ? formatDurationMs(
            validDurationsMs.reduce((sum, d) => sum + d, 0) / validDurationsMs.length,
          )
        : '尚無已送出時間紀錄';

    // Transparent benchmark formulas (strictly proportional to real record counts)
    const MINUTES_SAVED_PER_HANDLED_TASK = 8;
    const savedHours = Number(
      ((approvedTasks.length * MINUTES_SAVED_PER_HANDLED_TASK) / 60).toFixed(1),
    );
    const LINE_TRADITIONAL_PUSH_COST_PER_INQUIRY = 2.4 * 0.18; // 2.4 push msgs x NT$0.18
    const lineSavingsNtd = Math.round(
      totalInquiries * LINE_TRADITIONAL_PUSH_COST_PER_INQUIRY,
    );

    return {
      totalInquiries,
      approvedCount: approvedTasks.length,
      pendingCount: pendingTasks.length,
      highIntentCount,
      approvalRateLabel,
      avgResponseTimeLabel,
      savedHours,
      lineSavingsNtd,
      minutesBenchmark: MINUTES_SAVED_PER_HANDLED_TASK,
    };
  }, [approvals, leads]);

  const roas = useMemo(
    () =>
      calculateRoasDiagnostics({
        adSpendNtd,
        clicks,
        conversions,
        avgOrderValueNtd,
        grossMarginPct,
      }),
    [adSpendNtd, clicks, conversions, avgOrderValueNtd, grossMarginPct],
  );

  const handleDownloadHtmlReport = () => {
    const html = generateMonthlyRenewalReportHtml({
      tenantName: tenant.name,
      tenantKey: tenant.tenantKey ?? tenant.id,
      industry: tenant.industry,
      isLiveMode,
      generatedAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
      totalInquiries: realStats.totalInquiries,
      approvedCount: realStats.approvedCount,
      pendingCount: realStats.pendingCount,
      highIntentCount: realStats.highIntentCount,
      approvalRateLabel: realStats.approvalRateLabel,
      avgResponseTimeLabel: realStats.avgResponseTimeLabel,
      savedHours: realStats.savedHours,
      lineSavingsNtd: realStats.lineSavingsNtd,
      roas,
      roasInput: {
        adSpendNtd,
        clicks,
        conversions,
        avgOrderValueNtd,
        grossMarginPct,
      },
    });
    const safeKey = (tenant.tenantKey ?? tenant.id).replace(/[^a-zA-Z0-9_-]/g, '');
    triggerBlobDownload(
      `SalesPilot-月度戰報-${safeKey}.html`,
      html,
      'text/html;charset=utf-8',
    );
    setExportNotice(`已下載 SalesPilot-月度戰報-${safeKey}.html（開啟即可列印另存 PDF）`);
  };

  const verdictBadgeClass =
    roas.verdict === 'scale'
      ? 'border-semantic-success/30 bg-semantic-success-bg text-semantic-success'
      : roas.verdict === 'stop_loss'
        ? 'border-semantic-error-border bg-semantic-error-bg text-semantic-error'
        : 'border-semantic-warning/30 bg-semantic-warning-bg text-semantic-warning';

  return (
    <div className="mx-auto w-full max-w-[1440px] space-y-6">
      {/* Print-only executive header */}
      <div className="hidden border-b border-primary pb-3 print:block">
        <h1 className="text-[22px] font-bold text-ink">
          {tenant.name}｜SalesPilot OS 月度真實戰報
        </h1>
        <p className="mt-1 text-[12px] text-ink-muted">
          租戶代碼：{tenant.tenantKey ?? tenant.id} ｜ 資料模式：
          {isLiveMode ? 'Supabase LIVE 真實紀錄' : 'DEMO 範例資料'}
        </p>
      </div>

      {/* Screen Header */}
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-hairline pb-4 print:hidden">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="mono-metric text-[11px] font-semibold tracking-wider text-ink-subtle">
              3. REAL PERFORMANCE REPORT
            </span>
            <span
              className={`sp-badge border mono-metric ${
                isLiveMode
                  ? 'border-semantic-success/30 bg-semantic-success-bg text-semantic-success'
                  : 'border-hairline bg-surface-1 text-ink-muted'
              }`}
            >
              {isLiveMode ? 'Supabase LIVE 真實統計（零灌水）' : 'DEMO 範例試算資料'}
            </span>
          </div>
          <h1 className="mt-1 text-[24px] font-semibold tracking-[-0.025em] text-ink">
            真實戰報與 ROAS 診斷
          </h1>
          <p className="mt-1 text-[13px] text-ink-muted">
            直接由當前租戶（{tenant.name}）的真實資料庫紀錄彙整，資料筆數少時誠實顯示真實數字，絕不混入假數據。
          </p>
        </div>

        <div className="no-print flex flex-wrap items-center gap-2">
          {isLiveMode && onRefreshLive && (
            <button
              type="button"
              disabled={syncLoading}
              onClick={onRefreshLive}
              className="sp-btn-secondary min-h-[40px] md:min-h-[36px]"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${syncLoading ? 'animate-spin' : ''}`} />
              重新同步
            </button>
          )}
          <button
            type="button"
            onClick={handleDownloadHtmlReport}
            className="sp-btn-secondary min-h-[40px] md:min-h-[36px]"
          >
            <Download className="h-3.5 w-3.5" />
            匯出月度戰報 HTML
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="sp-btn-primary min-h-[40px] md:min-h-[36px]"
          >
            <Printer className="h-3.5 w-3.5" />
            列印 ／ 另存 PDF
          </button>
        </div>
      </div>

      {exportNotice && (
        <div
          role="status"
          className="no-print flex items-center gap-2 rounded-sm border border-semantic-success/30 bg-semantic-success-bg px-3 py-2 text-[12px] font-medium text-semantic-success"
        >
          <Check className="h-4 w-4 shrink-0" />
          <span>{exportNotice}</span>
        </div>
      )}

      {/* 4 Strictly Real KPI Cards */}
      <section aria-label="真實營運四大核心數字" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="sp-card p-5">
          <div className="text-[12px] font-medium text-ink-muted">累計進線數</div>
          <div className="mono-metric mt-2 text-[28px] font-semibold leading-none text-ink">
            {formatNumber(realStats.totalInquiries)}
          </div>
          <div className="mt-2 text-[12px] text-ink-subtle">
            來源：{isLiveMode ? 'Supabase approval_tasks / leads' : 'DEMO 紀錄'}
          </div>
        </div>

        <div className="sp-card p-5">
          <div className="text-[12px] font-medium text-ink-muted">已核准送出數</div>
          <div className="mono-metric mt-2 text-[28px] font-semibold leading-none text-semantic-success">
            {formatNumber(realStats.approvedCount)}
          </div>
          <div className="mt-2 text-[12px] text-ink-subtle">
            審批核准率：<span className="mono-metric text-ink">{realStats.approvalRateLabel}</span>
          </div>
        </div>

        <div className="sp-card p-5">
          <div className="text-[12px] font-medium text-ink-muted">待處理草稿數</div>
          <div className="mono-metric mt-2 text-[28px] font-semibold leading-none text-semantic-warning">
            {formatNumber(realStats.pendingCount)}
          </div>
          <div className="mt-2 text-[12px] text-ink-subtle">
            平均處理時間：<span className="mono-metric text-ink">{realStats.avgResponseTimeLabel}</span>
          </div>
        </div>

        <div className="sp-card p-5">
          <div className="text-[12px] font-medium text-ink-muted">高意圖潛客數</div>
          <div className="mono-metric mt-2 text-[28px] font-semibold leading-none text-semantic-error">
            {formatNumber(realStats.highIntentCount)}
          </div>
          <div className="mt-2 text-[12px] text-ink-subtle">
            由意圖引擎依報價／預約訊號即時判定
          </div>
        </div>
      </section>

      {/* Transparent Benchmark: Saved Hours & 0-Cost Reply vs Paid Push */}
      <section aria-label="透明基準省時與省費核算" className="sp-card p-5">
        <div className="border-b border-hairline pb-3">
          <h2 className="text-[16px] font-semibold text-ink">
            透明基準核算：預估省下人工工時與 LINE 省費
          </h2>
          <p className="mt-0.5 text-[12px] text-ink-muted">
            所有估算公式完全公開，嚴格按當前真實筆數換算，不預設誇大數字。
          </p>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="rounded-md border border-hairline bg-surface-1 p-4">
            <div className="text-[12px] font-medium text-ink-muted">預估省下人工工時</div>
            <div className="mono-metric mt-1.5 text-[24px] font-semibold text-ink">
              {realStats.savedHours.toFixed(1)} 小時
            </div>
            <p className="mt-1.5 text-[12px] text-ink-subtle">
              計算基準：已核准送出 <span className="mono-metric">{realStats.approvedCount}</span> 筆 × 每筆人工初篩與擬稿{' '}
              <span className="mono-metric">{realStats.minutesBenchmark}</span> 分鐘 ÷ 60。
            </p>
          </div>

          <div className="rounded-md border border-hairline bg-surface-1 p-4">
            <div className="text-[12px] font-medium text-ink-muted">
              0 元 Reply 秒回 vs. 付費推播省費試算
            </div>
            <div className="mono-metric mt-1.5 text-[24px] font-semibold text-accent-action">
              {formatNtd(realStats.lineSavingsNtd)}
            </div>
            <p className="mt-1.5 text-[12px] text-ink-subtle">
              計算基準：累計進線 <span className="mono-metric">{realStats.totalInquiries}</span> 筆 × 傳統外包平均 2.4 則 Push × 2026/11 超額單價 NT$0.18。
            </p>
          </div>
        </div>
      </section>

      {/* No-API Ad ROAS / Break-even CPA / MER Quick Diagnostics */}
      <section
        aria-label="免 API 廣告投報率快速診斷器"
        className="sp-card p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline pb-3">
          <div className="flex items-center gap-2">
            <Calculator className="h-4 w-4 text-accent-action" />
            <div>
              <h2 className="text-[16px] font-semibold text-ink">
                免 API 廣告投報率（ROAS ／ 保本 CPA ／ MER）快速診斷器
              </h2>
              <p className="mt-0.5 text-[12px] text-ink-muted">
                免串接 Meta／Google 廣告帳號，直接輸入本月實績立即得出加減碼紅綠燈判定。
              </p>
            </div>
          </div>

          <span className={`sp-badge border mono-metric ${verdictBadgeClass}`}>
            判定：{roas.verdictLabel}
          </span>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <div>
            <label htmlFor="roas-spend" className="mb-1 block text-[12px] font-medium text-ink">
              本月廣告花費 (NT$)
            </label>
            <input
              id="roas-spend"
              type="number"
              min={0}
              step={1000}
              value={adSpendNtd}
              onChange={(e) => setAdSpendNtd(Number(e.target.value))}
              className="h-[38px] w-full rounded-sm border border-hairline-strong bg-canvas px-3 text-[13px] mono-metric"
            />
          </div>

          <div>
            <label htmlFor="roas-clicks" className="mb-1 block text-[12px] font-medium text-ink">
              廣告點擊數
            </label>
            <input
              id="roas-clicks"
              type="number"
              min={0}
              step={50}
              value={clicks}
              onChange={(e) => setClicks(Number(e.target.value))}
              className="h-[38px] w-full rounded-sm border border-hairline-strong bg-canvas px-3 text-[13px] mono-metric"
            />
          </div>

          <div>
            <label htmlFor="roas-conv" className="mb-1 block text-[12px] font-medium text-ink">
              實際成交筆數
            </label>
            <input
              id="roas-conv"
              type="number"
              min={0}
              step={1}
              value={conversions}
              onChange={(e) => setConversions(Number(e.target.value))}
              className="h-[38px] w-full rounded-sm border border-hairline-strong bg-canvas px-3 text-[13px] mono-metric"
            />
          </div>

          <div>
            <label htmlFor="roas-aov" className="mb-1 block text-[12px] font-medium text-ink">
              平均客單價 (NT$)
            </label>
            <input
              id="roas-aov"
              type="number"
              min={0}
              step={1000}
              value={avgOrderValueNtd}
              onChange={(e) => setAvgOrderValueNtd(Number(e.target.value))}
              className="h-[38px] w-full rounded-sm border border-hairline-strong bg-canvas px-3 text-[13px] mono-metric"
            />
          </div>

          <div>
            <label htmlFor="roas-margin" className="mb-1 block text-[12px] font-medium text-ink">
              商品／服務毛利率 (%)
            </label>
            <input
              id="roas-margin"
              type="number"
              min={5}
              max={95}
              step={5}
              value={grossMarginPct}
              onChange={(e) => setGrossMarginPct(Number(e.target.value))}
              className="h-[38px] w-full rounded-sm border border-hairline-strong bg-canvas px-3 text-[13px] mono-metric"
            />
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="rounded-md border border-hairline bg-surface-1 p-3.5">
            <div className="text-[11px] font-medium text-ink-muted">實際 ROAS ／ 保本 ROAS</div>
            <div className="mono-metric mt-1 text-[20px] font-semibold text-ink">
              {roas.actualRoas}x{' '}
              <span className="text-[13px] font-normal text-ink-subtle">
                / {roas.breakEvenRoas}x
              </span>
            </div>
          </div>

          <div className="rounded-md border border-hairline bg-surface-1 p-3.5">
            <div className="text-[11px] font-medium text-ink-muted">實際 CPA ／ 保本 CPA</div>
            <div className="mono-metric mt-1 text-[20px] font-semibold text-ink">
              {formatNtd(roas.actualCpaNtd)}{' '}
              <span className="text-[12px] font-normal text-ink-subtle">
                / {formatNtd(roas.breakEvenCpaNtd)}
              </span>
            </div>
          </div>

          <div className="rounded-md border border-hairline bg-surface-1 p-3.5">
            <div className="text-[11px] font-medium text-ink-muted">MER 效率比 ／ 點擊轉換率</div>
            <div className="mono-metric mt-1 text-[20px] font-semibold text-accent-action">
              {roas.merRatio}x{' '}
              <span className="text-[12px] font-normal text-ink-subtle">
                ({roas.conversionRatePct}%)
              </span>
            </div>
          </div>

          <div className="rounded-md border border-hairline bg-surface-1 p-3.5">
            <div className="text-[11px] font-medium text-ink-muted">預估廣告後毛利淨貢獻</div>
            <div
              className={`mono-metric mt-1 text-[20px] font-semibold ${
                roas.netContributionNtd >= 0 ? 'text-semantic-success' : 'text-semantic-error'
              }`}
            >
              {roas.netContributionNtd >= 0 ? '+' : ''}
              {formatNtd(roas.netContributionNtd)}
            </div>
          </div>
        </div>

        <div className="mt-3 rounded-sm border border-hairline bg-surface-1 px-3.5 py-2.5 text-[13px] leading-relaxed text-ink-muted">
          <strong className="text-ink">診斷建議：</strong>
          {roas.actionAdvice}
        </div>
      </section>
    </div>
  );
}
