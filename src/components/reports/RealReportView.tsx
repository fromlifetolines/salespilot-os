import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Calculator,
  Check,
  Download,
  FileSpreadsheet,
  Printer,
  RefreshCw,
  Upload,
} from 'lucide-react';
import { useViewMode } from '../../contexts/ViewModeContext';
import {
  computeUnitEconomics,
  DEFAULT_UNIT_ECONOMICS,
  diagnoseCampaigns,
} from '../../services/adDiagnostics';
import {
  generateBlankSampleCsv,
  parseAdReportCsvBytes,
  type CsvParseStageReport,
} from '../../services/csvAdParser';
import {
  computeAuditScore,
  computePreFlightGate,
  getStatusLabelZh,
  GOOGLE_ADS_AUDIT_DEFINITIONS,
  META_ADS_AUDIT_DEFINITIONS,
  TRACKING_AUDIT_DEFINITIONS,
} from '../../services/healthAudit';
import { evaluateLeadIntent } from '../../services/leadIntentScoring';
import {
  calculateRoasDiagnostics,
  generateMonthlyRenewalReportHtml,
} from '../../services/roasDiagnostics';
import type { LiveDispatchResult } from '../../services/supabaseAdapter';
import type {
  AdDiagnosticVerdict,
  AdPerformanceSnapshot,
  AdSnapshotPlatform,
  AuditChecksMap,
  AuditSnapshot,
  TenantWorkspaceBundle,
  TrackingConfig,
} from '../../types/salespilot';
import { triggerBlobDownload } from '../../utils/brainExport';
import { formatNtd, formatNumber } from '../../utils/format';
import { AccountHealthPanel } from './AccountHealthPanel';
import { PreFlightStrip } from './PreFlightStrip';
import { TrackingAuditPanel } from './TrackingAuditPanel';

const TrackingHealthTab = lazy(() =>
  import('./TrackingHealthTab').then((m) => ({ default: m.TrackingHealthTab })),
);

interface RealReportViewProps {
  bundle: TenantWorkspaceBundle;
  isLiveMode: boolean;
  syncLoading?: boolean;
  savingAudit?: boolean;
  onRefreshLive?: () => void;
  onSaveAdSnapshot?: (
    snapshot: Omit<AdPerformanceSnapshot, 'id' | 'tenantKey' | 'createdAt'>,
  ) => Promise<LiveDispatchResult>;
  onSaveAuditChecks?: (nextChecks: AuditChecksMap) => Promise<LiveDispatchResult>;
  onCreateAuditSnapshot?: (
    snapshot: Omit<AuditSnapshot, 'id' | 'tenantKey' | 'createdAt'>,
  ) => Promise<LiveDispatchResult>;
  onLoadTrackingConfig?: (
    tenantKey: string,
  ) => Promise<{ ok: boolean; config: TrackingConfig | null; error?: string }>;
  onSaveTrackingConfig?: (config: TrackingConfig) => Promise<LiveDispatchResult>;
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

const VERDICT_DOT_COLOR: Record<AdDiagnosticVerdict, string> = {
  scale: '#16A34A',
  observe: '#D97706',
  stop_loss: '#DC2626',
  insufficient_data: '#71717A',
};

export function RealReportView({
  bundle,
  isLiveMode,
  syncLoading = false,
  savingAudit = false,
  onRefreshLive,
  onSaveAdSnapshot,
  onSaveAuditChecks,
  onCreateAuditSnapshot,
  onLoadTrackingConfig,
  onSaveTrackingConfig,
}: RealReportViewProps) {
  const { isExpertView, setViewMode } = useViewMode();
  const { tenant, brain, leads, approvals } = bundle;
  const snapshots = bundle.adSnapshots ?? [];
  const auditSnapshots = bundle.auditSnapshots ?? [];
  const adCampaigns = bundle.adCampaigns ?? [];
  const [activeSubTab, setActiveSubTab] = useState<
    'ledger' | 'tracking_health' | 'tracking' | 'health'
  >('ledger');
  const unitEconomics = tenant.unitEconomics ?? DEFAULT_UNIT_ECONOMICS;
  const ueDerived = useMemo(() => computeUnitEconomics(unitEconomics), [unitEconomics]);
  const currency = ueDerived.currency;

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedSnapshotId, setSelectedSnapshotId] = useState<string>('');
  const [platformHint, setPlatformHint] = useState<AdSnapshotPlatform | 'auto'>('auto');
  const [dragOver, setDragOver] = useState(false);

  // 3-stage hygiene scanner state (~0.6s opacity/transform progress)
  const [scanStage, setScanStage] = useState<0 | 1 | 2 | 3>(0);
  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [scanWarnings, setScanWarnings] = useState<string[]>([]);
  const [lastStageReport, setLastStageReport] = useState<CsvParseStageReport | null>(
    null,
  );
  const [snapshotSaveNotice, setSnapshotSaveNotice] = useState<LiveDispatchResult | null>(
    null,
  );

  // Manual scenario calculator (clearly separate from CSV/DB facts)
  const [adSpendNtd, setAdSpendNtd] = useState(0);
  const [clicks, setClicks] = useState(0);
  const [conversions, setConversions] = useState(0);
  const [avgOrderValueNtd, setAvgOrderValueNtd] = useState(unitEconomics.avgOrderValue);
  const [grossMarginPct, setGrossMarginPct] = useState(unitEconomics.grossMarginPct);
  const [exportNotice, setExportNotice] = useState<string | null>(null);

  useEffect(() => {
    setAvgOrderValueNtd(unitEconomics.avgOrderValue);
    setGrossMarginPct(unitEconomics.grossMarginPct);
  }, [tenant.id, unitEconomics.avgOrderValue, unitEconomics.grossMarginPct]);

  useEffect(() => {
    if (snapshots.length > 0 && !snapshots.some((s) => s.id === selectedSnapshotId)) {
      setSelectedSnapshotId(snapshots[0].id);
    } else if (snapshots.length === 0) {
      setSelectedSnapshotId('');
    }
  }, [snapshots, selectedSnapshotId]);

  const activeSnapshot = useMemo(
    () => snapshots.find((s) => s.id === selectedSnapshotId) ?? snapshots[0] ?? null,
    [snapshots, selectedSnapshotId],
  );

  // Previous snapshot on the same platform for CTR fatigue drop comparison
  const previousSnapshot = useMemo(() => {
    if (!activeSnapshot) return null;
    const samePlatform = snapshots.filter(
      (s) => s.platform === activeSnapshot.platform && s.id !== activeSnapshot.id,
    );
    return samePlatform[0] ?? null;
  }, [snapshots, activeSnapshot]);

  const diagnoses = useMemo(() => {
    if (!activeSnapshot) return [];
    return diagnoseCampaigns({
      snapshot: activeSnapshot,
      previousSnapshot,
      unitEconomics,
    });
  }, [activeSnapshot, previousSnapshot, unitEconomics]);

  // Strictly real operational stats + CRM won revenue from DB / adapter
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

    const wonLeads = leads.filter((l) => l.dealStatus === 'won');
    const crmWonRevenue = wonLeads.reduce(
      (sum, l) => sum + (Number.isFinite(Number(l.dealValue)) ? Number(l.dealValue) : 0),
      0,
    );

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

    const MINUTES_SAVED_PER_HANDLED_TASK = 8;
    const savedHours = Number(
      ((approvedTasks.length * MINUTES_SAVED_PER_HANDLED_TASK) / 60).toFixed(1),
    );
    const LINE_TRADITIONAL_PUSH_COST_PER_INQUIRY = 2.4 * 0.18;
    const lineSavingsNtd = Math.round(
      totalInquiries * LINE_TRADITIONAL_PUSH_COST_PER_INQUIRY,
    );

    return {
      totalInquiries,
      approvedCount: approvedTasks.length,
      pendingCount: pendingTasks.length,
      highIntentCount,
      crmWonCount: wonLeads.length,
      crmWonRevenue,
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

  const estGrossMarginRoom = useMemo(() => {
    if (!activeSnapshot || ueDerived.grossMarginRatio === null) return null;
    return Math.round(
      activeSnapshot.summaryMetrics.totalConversionValue * ueDerived.grossMarginRatio -
        activeSnapshot.summaryMetrics.totalSpend,
    );
  }, [activeSnapshot, ueDerived.grossMarginRatio]);

  const platformValue = activeSnapshot?.summaryMetrics.totalConversionValue ?? 0;
  const dualTrackDelta = platformValue - realStats.crmWonRevenue;

  const handleProcessFile = async (file: File) => {
    setScanError(null);
    setScanWarnings([]);
    setSnapshotSaveNotice(null);
    setLastStageReport(null);
    setScanning(true);
    setScanStage(1);

    const bytes = new Uint8Array(await file.arrayBuffer());
    await new Promise((r) => window.setTimeout(r, 180));
    setScanStage(2);

    const parsed = await parseAdReportCsvBytes({
      bytes,
      fileName: file.name,
      platformHint,
      expectedCurrency: currency,
      existingSnapshots: snapshots,
    });

    await new Promise((r) => window.setTimeout(r, 200));
    setScanStage(3);
    await new Promise((r) => window.setTimeout(r, 200));
    setScanning(false);

    setLastStageReport(parsed.stageReport);

    if (!parsed.ok) {
      setScanError(parsed.error ?? 'CSV 衛生檢查未通過，請確認檔案格式後重試。');
      return;
    }

    setScanWarnings(parsed.warnings);

    if (onSaveAdSnapshot) {
      const saveRes = await onSaveAdSnapshot({
        platform: parsed.platform,
        reportName: parsed.reportName,
        dateStart: parsed.dateStart,
        dateEnd: parsed.dateEnd,
        currency: parsed.currency,
        fileHash: parsed.fileHash,
        resultTypeNote: parsed.resultTypeNote,
        summaryMetrics: parsed.summaryMetrics,
        excludedRowsCount: parsed.excludedRowsCount,
        excludedReasons: parsed.excludedReasons,
      });
      setSnapshotSaveNotice(saveRes);
    }
  };

  const handleDownloadSampleCsv = () => {
    const csv = generateBlankSampleCsv();
    triggerBlobDownload(
      'SalesPilot-標準空白範例報表.csv',
      csv,
      'text/csv;charset=utf-8',
    );
    setExportNotice('已下載 SalesPilot-標準空白範例報表.csv（僅含表頭與欄位說明，零假業績）');
  };

  const handleDownloadHtmlReport = () => {
    const html = generateMonthlyRenewalReportHtml({
      tenantName: tenant.name,
      tenantKey: tenant.tenantKey ?? tenant.id,
      industry: tenant.industry,
      currency,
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
      crmWonCount: realStats.crmWonCount,
      crmWonRevenue: realStats.crmWonRevenue,
      latestSnapshot: activeSnapshot,
      diagnoses,
      roas,
      roasInput: {
        adSpendNtd,
        clicks,
        conversions,
        avgOrderValueNtd,
        grossMarginPct,
      },
      preFlightLights: computePreFlightGate({
        tenant,
        forbiddenWords: brain.brandVoice.forbiddenWords,
        leads,
        adCampaigns,
      }),
      trackingSummary: computeAuditScore(
        TRACKING_AUDIT_DEFINITIONS,
        tenant.auditChecks,
      ),
      googleAdsSummary: computeAuditScore(
        GOOGLE_ADS_AUDIT_DEFINITIONS,
        tenant.auditChecks,
      ),
      metaAdsSummary: computeAuditScore(
        META_ADS_AUDIT_DEFINITIONS,
        tenant.auditChecks,
      ),
      auditEvidenceHighlights: [
        ...TRACKING_AUDIT_DEFINITIONS,
        ...GOOGLE_ADS_AUDIT_DEFINITIONS,
        ...META_ADS_AUDIT_DEFINITIONS,
      ]
        .filter((d) => {
          const rec = tenant.auditChecks?.[d.id];
          return rec && rec.status !== 'unverified' && rec.evidenceNote.trim().length > 0;
        })
        .slice(0, 12)
        .map((d) => {
          const rec = tenant.auditChecks![d.id];
          return {
            label: d.label,
            status: getStatusLabelZh(rec.status),
            evidenceNote: rec.evidenceNote,
          };
        }),
      brandKit: tenant.brandKit ?? null,
      brandLogoDataUrl: tenant.brandLogo?.dataUrl ?? null,
    });
    const safeKey = (tenant.tenantKey ?? tenant.id).replace(/[^a-zA-Z0-9_-]/g, '');
    triggerBlobDownload(
      `SalesPilot-月度戰報-${safeKey}.html`,
      html,
      'text/html;charset=utf-8',
    );
    setExportNotice(`已下載 SalesPilot-月度戰報-${safeKey}.html（開啟即可列印另存 A4 PDF）`);
  };

  const verdictBadgeClass =
    roas.verdict === 'scale'
      ? 'border-semantic-success/30 bg-semantic-success-bg text-semantic-success'
      : roas.verdict === 'stop_loss'
        ? 'border-semantic-error-border bg-semantic-error-bg text-semantic-error'
        : 'border-semantic-warning/30 bg-semantic-warning-bg text-semantic-warning';

  const snapshotWatermark = activeSnapshot
    ? `SRC: ${activeSnapshot.platform.toUpperCase()}_CSV · ${
        activeSnapshot.dateStart ?? 'N/A'
      }–${activeSnapshot.dateEnd ?? 'N/A'} · ${activeSnapshot.currency} · EXCL: ${
        activeSnapshot.excludedRowsCount
      }`
    : 'SRC: NO_CSV_SNAPSHOT';

  const nf = useMemo(() => new Intl.NumberFormat('zh-TW'), []);

  return (
    <div className="mx-auto w-full max-w-[1440px] space-y-6">
      {/* Print-only executive header */}
      <div className="hidden border-b border-primary pb-3 print:block">
        <div className="sp-watermark">SalesPilot OS · Executive Performance Brief</div>
        <h1 className="mt-1 text-[22px] font-semibold tracking-[-0.025em] text-ink">
          {tenant.name}｜月度雙軌營運戰報
        </h1>
        <p className="sp-watermark mt-1">
          TENANT: {tenant.tenantKey ?? tenant.id} · MODE:{' '}
          {isLiveMode ? 'SUPABASE_LIVE' : 'DEMO_SANDBOX'} · {snapshotWatermark}
        </p>
      </div>

      {/* Screen Header */}
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-hairline pb-4 print:hidden">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            {isExpertView && (
              <span className="mono-metric text-[11px] font-semibold tracking-wider text-ink-subtle">
                3. REAL PERFORMANCE REPORT
              </span>
            )}
            <span
              className={`sp-badge border mono-metric ${
                isLiveMode
                  ? 'border-semantic-success/30 bg-semantic-success-bg text-semantic-success'
                  : 'border-hairline bg-surface-1 text-ink-muted'
              }`}
            >
              {isLiveMode
                ? isExpertView
                  ? 'Supabase LIVE 真實帳本'
                  : '雲端真實數據'
                : isExpertView
                  ? 'DEMO 範例沙盒'
                  : '示範資料'}
            </span>
          </div>
          <h1 className="mt-1 text-[24px] font-semibold tracking-[-0.025em] text-ink">
            {isExpertView ? '真實戰報與雙軌對帳' : '真實戰報'}
          </h1>
          <p className="mt-1 text-[13px] text-ink-muted">
            {isExpertView
              ? '區分「平台回報帳（CSV 快照）」與「CRM 實收帳（leads: won）」，所有數據附來源浮水印，禁止雙倍重複加總。'
              : '分開呈現廣告平台數字與實際成交入帳，避免重複加總看錯營收。'}
          </p>
        </div>

        <div className="no-print flex flex-wrap items-center gap-2">
          {isLiveMode && onRefreshLive && (
            <button
              type="button"
              disabled={syncLoading}
              onClick={onRefreshLive}
              className="sp-btn-secondary min-h-[44px] md:min-h-[36px]"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${syncLoading ? 'animate-spin' : ''}`} />
              重新同步
            </button>
          )}
          <button
            type="button"
            onClick={handleDownloadHtmlReport}
            className="sp-btn-secondary min-h-[44px] md:min-h-[36px]"
          >
            <Download className="h-3.5 w-3.5" />
            匯出 A4 戰報 HTML
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="sp-btn-primary min-h-[44px] md:min-h-[36px]"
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

      {/* Subtab Bar: 2 primary tabs always visible (Boss: 2 clean tabs; Expert: keeps Wave 1 score tabs) */}
      <nav
        aria-label="戰報與體檢子分頁"
        className="no-print flex items-center gap-5 overflow-x-auto border-b border-hairline"
      >
        {(isExpertView
          ? [
              { id: 'ledger', label: '雙軌對帳與 CSV' },
              { id: 'tracking_health', label: '追蹤與歸因健檢' },
              { id: 'tracking', label: '8 項門檻評分' },
              { id: 'health', label: '帳號健康評分' },
            ]
          : [
              { id: 'ledger', label: '雙軌對帳與 CSV' },
              { id: 'tracking_health', label: '追蹤與歸因健檢' },
            ]
        ).map((tab) => {
          const active = activeSubTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              aria-current={active ? 'page' : undefined}
              onClick={() =>
                setActiveSubTab(
                  tab.id as 'ledger' | 'tracking_health' | 'tracking' | 'health',
                )
              }
              className={`min-h-[44px] shrink-0 whitespace-nowrap border-b-2 px-1 text-[13px] font-medium transition-colors md:min-h-[38px] ${
                active
                  ? 'border-primary text-ink'
                  : 'border-transparent text-ink-muted hover:text-ink'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </nav>

      {activeSubTab === 'tracking_health' && (
        <Suspense
          fallback={
            <div className="space-y-3" aria-busy="true" aria-label="載入追蹤與歸因健檢">
              <div className="h-28 animate-pulse rounded-md border border-hairline bg-surface-2" />
              <div className="h-56 animate-pulse rounded-md border border-hairline bg-surface-2" />
            </div>
          }
        >
          <TrackingHealthTab
            tenant={tenant}
            isLiveMode={isLiveMode}
            loadConfig={
              onLoadTrackingConfig ?? (async () => ({ ok: true, config: null }))
            }
            saveConfig={
              onSaveTrackingConfig ??
              (async () => ({ ok: true, message: '已於本機更新追蹤健檢設定。' }))
            }
          />
        </Suspense>
      )}

      {!isExpertView && activeSubTab === 'ledger' && (
        <div className="no-print flex flex-wrap items-center justify-between gap-2 rounded-sm border border-hairline bg-canvas px-4 py-2.5 text-[12px]">
          <span className="text-ink-muted">
            目前為老闆極簡總覽，已收合資料來源浮水印與工程明細。
          </span>
          <button
            type="button"
            onClick={() => {
              setViewMode('expert');
              setActiveSubTab('tracking_health');
            }}
            className="sp-btn-secondary min-h-[36px] px-3 text-[12px]"
          >
            切換專家檢核明細
          </button>
        </div>
      )}

      {isExpertView && activeSubTab === 'tracking' && (
        <TrackingAuditPanel
          tenant={tenant}
          forbiddenWords={brain.brandVoice.forbiddenWords}
          leads={leads}
          adSnapshots={snapshots}
          isLiveMode={isLiveMode}
          saving={savingAudit}
          onSaveAuditChecks={
            onSaveAuditChecks ??
            (async () => ({ ok: true, message: '已於本機更新檢核狀態。' }))
          }
        />
      )}

      {isExpertView && activeSubTab === 'health' && (
        <AccountHealthPanel
          tenant={tenant}
          auditSnapshots={auditSnapshots}
          isLiveMode={isLiveMode}
          saving={savingAudit}
          onSaveAuditChecks={
            onSaveAuditChecks ??
            (async () => ({ ok: true, message: '已於本機更新檢核狀態。' }))
          }
          onCreateAuditSnapshot={
            onCreateAuditSnapshot ??
            (async () => ({ ok: true, message: '已於本機建立體檢快照。' }))
          }
        />
      )}

      {/* Keep Tab A mounted to preserve uploaded CSV state across subtab switches; @media print prints ONLY active tab */}
      <div className={activeSubTab === 'ledger' ? 'space-y-6' : 'hidden'}>
      {/* Wave 1: Pre-Flight 5-Light Gate Strip */}
      <PreFlightStrip
        lights={computePreFlightGate({
          tenant,
          forbiddenWords: brain.brandVoice.forbiddenWords,
          leads,
          adCampaigns,
        })}
        onJumpToTracking={() => {
          setViewMode('expert');
          setActiveSubTab('tracking');
        }}
      />

      {/* Dual-Track Horizontal Reconciliation Ruler */}
      <section aria-label="雙軌對帳差額尺" className="sp-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline pb-3">
          <div>
            <h2 className="text-[16px] font-semibold tracking-[-0.015em] text-ink">
              雙軌對帳差額尺
            </h2>
            <p className="mt-0.5 text-[12px] text-ink-muted">
              平台歸因與實收口徑不同，禁止直接相加為雙倍營收。
            </p>
          </div>
          {snapshots.length > 1 && (
            <select
              aria-label="選擇廣告 CSV 快照"
              value={activeSnapshot?.id ?? ''}
              onChange={(e) => setSelectedSnapshotId(e.target.value)}
              className="no-print min-h-[44px] rounded-sm border border-hairline-strong bg-canvas px-3 text-[16px] text-ink mono-metric md:min-h-[34px] md:text-[12px]"
            >
              {snapshots.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.platform.toUpperCase()} · {s.dateStart ?? 'N/A'}–{s.dateEnd ?? 'N/A'} ·{' '}
                  {s.reportName.slice(0, 20)}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="mt-4 grid grid-cols-1 items-stretch gap-4 lg:grid-cols-[1fr_auto_1fr]">
          {/* Left Track: Platform Attribution CSV */}
          <div className="flex flex-col justify-between rounded-sm border border-hairline bg-surface-1 p-4">
            <div>
              <div className="text-[12px] font-medium text-ink-muted">
                左軌｜廣告平台回報帳（CSV 快照）
              </div>
              <div className="mono-metric mt-2 min-h-[30px] text-[26px] font-semibold leading-tight text-ink">
                {activeSnapshot
                  ? `${activeSnapshot.currency} ${nf.format(Math.round(platformValue))}`
                  : <span className="text-ink-subtle">尚未匯入</span>}
              </div>
              <div className="mt-3 grid grid-cols-2 gap-3 border-t border-hairline pt-3 text-[12px]">
                <div>
                  <span className="text-ink-subtle">總花費</span>
                  <div className="mono-metric mt-0.5 font-semibold text-ink">
                    {activeSnapshot
                      ? `${activeSnapshot.currency} ${nf.format(
                          Math.round(activeSnapshot.summaryMetrics.totalSpend),
                        )}`
                      : '—'}
                  </div>
                </div>
                <div>
                  <span className="text-ink-subtle">Blended ROAS ／ 毛利空間</span>
                  <div className="mono-metric mt-0.5 font-semibold text-ink">
                    {activeSnapshot?.summaryMetrics.blendedRoas !== null &&
                    activeSnapshot?.summaryMetrics.blendedRoas !== undefined
                      ? `${activeSnapshot.summaryMetrics.blendedRoas}x`
                      : '—'}{' '}
                    <span className="text-ink-subtle">
                      {estGrossMarginRoom !== null
                        ? `/ ${estGrossMarginRoom >= 0 ? '+' : ''}${nf.format(estGrossMarginRoom)}`
                        : '/ 單位經濟未設'}
                    </span>
                  </div>
                </div>
              </div>
            </div>
            {isExpertView && (
              <div className="sp-watermark mt-3 border-t border-hairline pt-2">
                {snapshotWatermark}
              </div>
            )}
          </div>

          {/* Center Delta Scale */}
          <div className="flex flex-col items-center justify-center rounded-sm border border-hairline bg-canvas px-5 py-4 text-center lg:min-w-[190px]">
            <div className={isExpertView ? 'sp-watermark' : 'text-[11px] font-medium text-ink-subtle'}>
              {isExpertView ? 'TRACK DELTA' : '兩軌落差'}
            </div>
            <div className="mono-metric mt-1 text-[20px] font-semibold text-ink">
              {activeSnapshot
                ? `${dualTrackDelta >= 0 ? '+' : ''}${nf.format(Math.round(dualTrackDelta))}`
                : '—'}
            </div>
            <div className="mt-1.5 text-[11px] leading-snug text-ink-subtle">
              {activeSnapshot
                ? realStats.crmWonRevenue > 0
                  ? `落差 ${Math.round((Math.abs(dualTrackDelta) / realStats.crmWonRevenue) * 100)}%（相對實收）`
                  : 'CRM 尚未有實收成交可比對'
                : '需先匯入報表後才能比對落差'}
            </div>
          </div>

          {/* Right Track: CRM Won Only */}
          <div className="flex flex-col justify-between rounded-sm border border-hairline bg-surface-1 p-4">
            <div>
              <div className="text-[12px] font-medium text-ink-muted">
                {isExpertView ? '右軌｜CRM 真實入帳（leads: won）' : '右軌｜實際成交入帳'}
              </div>
              <div
                className={`mono-metric mt-2 min-h-[30px] text-[26px] font-semibold leading-tight ${
                  realStats.crmWonRevenue > 0 ? 'text-semantic-success' : 'text-ink'
                }`}
              >
                {currency} {nf.format(Math.round(realStats.crmWonRevenue))}
              </div>
              <div className="mt-3 grid grid-cols-2 gap-3 border-t border-hairline pt-3 text-[12px]">
                <div>
                  <span className="text-ink-subtle">已成交筆數</span>
                  <div className="mono-metric mt-0.5 font-semibold text-ink">
                    {nf.format(realStats.crmWonCount)} 筆
                  </div>
                </div>
                <div>
                  <span className="text-ink-subtle">累計進線數</span>
                  <div className="mono-metric mt-0.5 font-semibold text-ink">
                    {nf.format(realStats.totalInquiries)} 筆
                  </div>
                </div>
              </div>
            </div>
            {isExpertView && (
              <div className="sp-watermark mt-3 border-t border-hairline pt-2">
                SRC: LEADS_DB · WON_ONLY
              </div>
            )}
          </div>
        </div>
      </section>

      {/* CSV Hygiene Drag-and-Drop Zone + 3-Stage Inspector */}
      <section aria-label="CSV 衛生安檢儀" className="no-print sp-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline pb-3">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="h-4 w-4 text-ink" />
            <div>
              <h2 className="text-[16px] font-semibold tracking-[-0.015em] text-ink">
                廣告報表 CSV 匯入與 3 關衛生安檢儀
              </h2>
              <p className="mt-0.5 text-[12px] text-ink-muted">
                純瀏覽器端解析（上限 5MB），支援 UTF-8 / BOM / UTF-16LE；不將原始 CSV 或任何個資傳送至雲端。
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="指定平台格式"
              value={platformHint}
              onChange={(e) => setPlatformHint(e.target.value as AdSnapshotPlatform | 'auto')}
              className="min-h-[44px] rounded-sm border border-hairline-strong bg-canvas px-3 text-[16px] text-ink md:min-h-[34px] md:text-[12px]"
            >
              <option value="auto">自動偵測平台</option>
              <option value="meta">Meta 廣告 CSV</option>
              <option value="google">Google Ads CSV</option>
              <option value="other">其他平台</option>
            </select>
            <button
              type="button"
              onClick={handleDownloadSampleCsv}
              className="sp-btn-secondary min-h-[44px] md:min-h-[34px]"
            >
              <Download className="h-3.5 w-3.5" />
              下載標準空白範例 CSV
            </button>
          </div>
        </div>

        {/* Drag-and-Drop Box */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragOver(false);
            const dropped = e.dataTransfer.files?.[0];
            if (dropped) void handleProcessFile(dropped);
          }}
          className={`mt-4 flex flex-col items-center justify-center rounded-sm border border-dashed px-4 py-8 text-center transition-[border-color,background-color] ${
            dragOver
              ? 'border-ink bg-surface-2'
              : 'border-hairline-strong bg-surface-1'
          }`}
        >
          <Upload className="h-5 w-5 text-ink-muted" />
          <p className="mt-2 text-[13px] font-medium text-ink">
            拖放 Meta 或 Google Ads 匯出之 CSV 檔案至此
          </p>
          <p className="mt-1 text-[12px] text-ink-subtle">
            僅存清洗後匯總與活動指標；自動剔除總計列、已暫停與已移除列。
          </p>
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,.tsv,.txt"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void handleProcessFile(file);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            disabled={scanning}
            onClick={() => fileInputRef.current?.click()}
            className="sp-btn-primary mt-4 min-h-[44px] md:min-h-[36px]"
          >
            <Upload className="h-3.5 w-3.5" />
            {scanning ? '正在執行衛生安檢...' : '選擇本機 CSV 檔案'}
          </button>
        </div>

        {/* 3-Stage Diagnostic Progress Bar (opacity & transform only) */}
        {(scanning || lastStageReport) && (
          <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-3">
            {[
              { step: 1, title: '1. 編碼與表頭', desc: lastStageReport ? `${lastStageReport.encoding} · 第 ${lastStageReport.headerRowIndex + 1} 列` : '辨識 UTF-8 / UTF-16LE' },
              {
                step: 2,
                title: '2. 排除髒列',
                desc: lastStageReport
                  ? `已排除 ${lastStageReport.excludedReasons.summaryRows} 列總計、${lastStageReport.excludedReasons.inactiveRows} 列暫停活動`
                  : '剔除 Total / Paused',
              },
              {
                step: 3,
                title: '3. 雜湊去重',
                desc: lastStageReport
                  ? `保留 ${lastStageReport.keptRowsCount} 個有效活動`
                  : 'SHA-256 防重複匯入',
              },
            ].map((item) => {
              const done = scanStage >= item.step && !scanning;
              const active = scanning && scanStage >= item.step;
              return (
                <div
                  key={item.step}
                  className="rounded-sm border border-hairline bg-canvas px-3 py-2.5 transition-[opacity,transform] duration-200"
                  style={{
                    opacity: done || active ? 1 : 0.45,
                    transform: done || active ? 'translateY(0)' : 'translateY(2px)',
                  }}
                >
                  <div className="flex items-center justify-between text-[12px] font-medium text-ink">
                    <span>{item.title}</span>
                    {done && <Check className="h-3.5 w-3.5 text-semantic-success" />}
                  </div>
                  <div className="mono-metric mt-0.5 text-[11px] text-ink-subtle">
                    {item.desc}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {scanError && (
          <div
            role="alert"
            className="mt-3 flex items-start gap-2 rounded-sm border border-semantic-error-border bg-semantic-error-bg px-3 py-2.5 text-[12px] text-semantic-error"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{scanError}</span>
          </div>
        )}

        {scanWarnings.length > 0 && (
          <div className="mt-3 space-y-1.5">
            {scanWarnings.map((w) => (
              <div
                key={w}
                role="status"
                className="flex items-start gap-2 rounded-sm border border-semantic-warning/30 bg-semantic-warning-bg px-3 py-2 text-[12px] text-semantic-warning"
              >
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>{w}</span>
              </div>
            ))}
          </div>
        )}

        {snapshotSaveNotice && (
          <div
            role="status"
            className={`mt-3 rounded-sm border px-3 py-2 text-[12px] ${
              snapshotSaveNotice.ok
                ? 'border-semantic-success/30 bg-semantic-success-bg text-semantic-success'
                : 'border-semantic-error-border bg-semantic-error-bg text-semantic-error'
            }`}
          >
            {snapshotSaveNotice.message}
          </div>
        )}
      </section>

      {/* 4-State Campaign Diagnostics Table (Desktop hairline table / Mobile stacked cards) */}
      <section aria-label="4 態審慎停損診斷" className="sp-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline pb-3">
          <div>
            <h2 className="text-[16px] font-semibold tracking-[-0.015em] text-ink">
              廣告活動 4 態審慎停損診斷
            </h2>
            <p className="mt-0.5 text-[12px] text-ink-muted">
              所有加減碼與暫停動作須由人工在廣告後台執行，系統預設維持 PAUSED 不自動扣款。
            </p>
          </div>
          {isExpertView && (
            <span className="sp-watermark">
              {ueDerived.configured
                ? `BREAK-EVEN ROAS ${ueDerived.breakEvenRoas}x · CPA ${ueDerived.currency} ${nf.format(
                    ueDerived.breakEvenCpa ?? 0,
                  )} · LAG ${ueDerived.salesCycleDays}D`
                : 'UNIT_ECONOMICS: UNSET'}
            </span>
          )}
        </div>

        {diagnoses.length === 0 ? (
          <div className="mt-4 rounded-sm border border-hairline bg-surface-1 px-4 py-8 text-center">
            <p className="text-[13px] font-medium text-ink">
              尚未匯入廣告 CSV 快照，暫無活動診斷結果
            </p>
            <p className="mt-1 text-[12px] text-ink-muted">
              請於上方拖放 Meta 或 Google Ads 報表，或下載標準空白範例確認欄位格式。
            </p>
          </div>
        ) : (
          <>
            {/* Desktop 1px horizontal hairline table */}
            <div className="mt-3 hidden overflow-x-auto md:block">
              <table className="w-full border-collapse text-left text-[13px]">
                <thead>
                  <tr className="border-b border-hairline text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                    <th className="py-2.5 pr-3">活動名稱</th>
                    <th className="py-2.5 px-3 text-right">花費</th>
                    <th className="py-2.5 px-3 text-right">轉換</th>
                    <th className="py-2.5 px-3 text-right">CPA</th>
                    <th className="py-2.5 px-3 text-right">ROAS</th>
                    <th className="py-2.5 px-3">狀態判定</th>
                    <th className="py-2.5 pl-3">診斷依據與素材疲乏提醒</th>
                  </tr>
                </thead>
                <tbody>
                  {diagnoses.map((d) => (
                    <tr
                      key={d.campaignName}
                      className="sp-hover-row border-b border-hairline align-top"
                    >
                      <td className="py-3 pr-3 font-medium text-ink">
                        <div>{d.campaignName}</div>
                        {d.row.frequency !== null && (
                          <div className="sp-watermark mt-0.5">
                            FREQ {d.row.frequency.toFixed(1)} · CTR {d.row.ctrPct}%
                          </div>
                        )}
                      </td>
                      <td className="mono-metric py-3 px-3 text-right text-ink">
                        {nf.format(Math.round(d.row.spend))}
                      </td>
                      <td className="mono-metric py-3 px-3 text-right text-ink">
                        {nf.format(d.row.conversions)}
                      </td>
                      <td className="mono-metric py-3 px-3 text-right text-ink">
                        {d.actualCpa !== null ? nf.format(d.actualCpa) : '—'}
                      </td>
                      <td className="mono-metric py-3 px-3 text-right text-ink">
                        {d.actualRoas !== null ? `${d.actualRoas}x` : '—'}
                      </td>
                      <td className="py-3 px-3">
                        <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-hairline bg-canvas px-2.5 py-0.5 text-[12px] font-medium text-ink">
                          <span
                            className="h-1.5 w-1.5 shrink-0 rounded-full"
                            style={{ backgroundColor: VERDICT_DOT_COLOR[d.verdict] }}
                          />
                          {d.verdictLabel}
                        </span>
                      </td>
                      <td className="py-3 pl-3 text-[12px] leading-relaxed text-ink-muted">
                        <div>{d.reason}</div>
                        {d.creativeFatigueWarning && d.verdict !== 'observe' && (
                          <div className="mt-1 font-medium text-semantic-warning">
                            {d.creativeFatigueWarning}
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile 375px stacked diagnostic cards (zero horizontal overflow) */}
            <div className="mt-3 space-y-3 md:hidden">
              {diagnoses.map((d) => (
                <article
                  key={d.campaignName}
                  className="rounded-sm border border-hairline bg-surface-1 p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <h3 className="min-w-0 flex-1 text-[14px] font-semibold text-ink break-words">
                      {d.campaignName}
                    </h3>
                    <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-hairline bg-canvas px-2.5 py-0.5 text-[11px] font-medium text-ink">
                      <span
                        className="h-1.5 w-1.5 rounded-full"
                        style={{ backgroundColor: VERDICT_DOT_COLOR[d.verdict] }}
                      />
                      {d.verdictLabel}
                    </span>
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-2 border-t border-hairline pt-2.5 text-[12px]">
                    <div>
                      <span className="text-ink-subtle">花費</span>
                      <div className="mono-metric font-semibold text-ink">
                        {nf.format(Math.round(d.row.spend))}
                      </div>
                    </div>
                    <div>
                      <span className="text-ink-subtle">轉換 / ROAS</span>
                      <div className="mono-metric font-semibold text-ink">
                        {nf.format(d.row.conversions)} /{' '}
                        {d.actualRoas !== null ? `${d.actualRoas}x` : '—'}
                      </div>
                    </div>
                  </div>
                  <p className="mt-2.5 text-[12px] leading-relaxed text-ink-muted">
                    {d.reason}
                  </p>
                  {d.creativeFatigueWarning && (
                    <p className="mt-1 text-[12px] font-medium text-semantic-warning">
                      {d.creativeFatigueWarning}
                    </p>
                  )}
                </article>
              ))}
            </div>
          </>
        )}

        {isExpertView && (
          <div className="sp-watermark mt-3 border-t border-hairline pt-2">
            {snapshotWatermark}
          </div>
        )}
      </section>

      {/* 4 Strictly Real Operational KPI Cards */}
      <section
        aria-label="真實營運四大核心數字"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        <div className="sp-card flex flex-col justify-between p-5">
          <div>
            <div className="text-[12px] font-medium text-ink-muted">累計進線數</div>
            <div className="mono-metric mt-2 text-[28px] font-semibold leading-none text-ink">
              {formatNumber(realStats.totalInquiries)}
            </div>
          </div>
          {isExpertView && (
            <div className="sp-watermark mt-3 border-t border-hairline pt-2">
              SRC: {isLiveMode ? 'SUPABASE_TASKS_LEADS' : 'DEMO_LOCAL'}
            </div>
          )}
        </div>

        <div className="sp-card flex flex-col justify-between p-5">
          <div>
            <div className="text-[12px] font-medium text-ink-muted">已核准送出數</div>
            <div className="mono-metric mt-2 text-[28px] font-semibold leading-none text-semantic-success">
              {formatNumber(realStats.approvedCount)}
            </div>
            <div className="mt-2 text-[12px] text-ink-subtle">
              核准率：<span className="mono-metric text-ink">{realStats.approvalRateLabel}</span>
            </div>
          </div>
          {isExpertView && (
            <div className="sp-watermark mt-3 border-t border-hairline pt-2">
              SRC: APPROVAL_TASKS
            </div>
          )}
        </div>

        <div className="sp-card flex flex-col justify-between p-5">
          <div>
            <div className="text-[12px] font-medium text-ink-muted">待處理草稿數</div>
            <div className="mono-metric mt-2 text-[28px] font-semibold leading-none text-semantic-warning">
              {formatNumber(realStats.pendingCount)}
            </div>
            <div className="mt-2 text-[12px] text-ink-subtle">
              平均處理：<span className="mono-metric text-ink">{realStats.avgResponseTimeLabel}</span>
            </div>
          </div>
          {isExpertView && (
            <div className="sp-watermark mt-3 border-t border-hairline pt-2">
              SRC: APPROVAL_TASKS
            </div>
          )}
        </div>

        <div className="sp-card flex flex-col justify-between p-5">
          <div>
            <div className="text-[12px] font-medium text-ink-muted">高意圖潛客數</div>
            <div className="mono-metric mt-2 text-[28px] font-semibold leading-none text-semantic-error">
              {formatNumber(realStats.highIntentCount)}
            </div>
          </div>
          {isExpertView && (
            <div className="sp-watermark mt-3 border-t border-hairline pt-2">
              SRC: INTENT_RULE_ENGINE
            </div>
          )}
        </div>
      </section>

      {/* Transparent Benchmark: Saved Hours & PRE-V2 LINE Estimate */}
      <section aria-label="透明基準省時與省費核算" className="sp-card p-5">
        <div className="border-b border-hairline pb-3">
          <h2 className="text-[16px] font-semibold tracking-[-0.015em] text-ink">
            基準試算：預估省下人工工時與 LINE 省費
          </h2>
          <p className="mt-0.5 text-[12px] text-ink-muted">
            以下為模型推估，不併入正式財務對帳總計。
          </p>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="flex flex-col justify-between rounded-sm border border-hairline bg-surface-1 p-4">
            <div>
              <div className="text-[12px] font-medium text-ink-muted">預估省下人工工時</div>
              <div className="mono-metric mt-1.5 text-[24px] font-semibold text-ink">
                {realStats.savedHours.toFixed(1)} 小時
              </div>
              <p className="mt-1.5 text-[12px] text-ink-subtle">
                公式：已核准 <span className="mono-metric">{realStats.approvedCount}</span> 筆 ×{' '}
                <span className="mono-metric">{realStats.minutesBenchmark}</span> 分鐘 ÷ 60。
              </p>
            </div>
            {isExpertView && (
              <div className="sp-watermark mt-3 border-t border-hairline pt-2">
                EST: TIME_BENCHMARK · 8M/TASK
              </div>
            )}
          </div>

          <div className="flex flex-col justify-between rounded-sm border border-hairline bg-surface-1 p-4">
            <div>
              <div className="text-[12px] font-medium text-ink-muted">
                {isExpertView ? '0 元 Reply 秒回 vs. 付費推播省費試算' : '免費即時回覆預估省費'}
              </div>
              <div className="mono-metric mt-1.5 text-[24px] font-semibold text-ink">
                {formatNtd(realStats.lineSavingsNtd)}
              </div>
              <p className="mt-1.5 text-[12px] text-ink-subtle">
                公式：進線 <span className="mono-metric">{realStats.totalInquiries}</span> 筆 × 傳統 2.4 則 Push × NT$0.18。
              </p>
            </div>
            {isExpertView && (
              <div className="sp-watermark mt-3 border-t border-hairline pt-2">
                EST: REPLY_MODEL · PRE-V2（Make #1 v2 尚未接通，屬基準試算非實收帳單）
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Manual Scenario ROAS Calculator (clearly separated from formal ledger) */}
      <section
        aria-label="手動情境 ROAS 試算器"
        className="no-print sp-card p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline pb-3">
          <div className="flex items-center gap-2">
            <Calculator className="h-4 w-4 text-ink" />
            <div>
              <h2 className="text-[16px] font-semibold tracking-[-0.015em] text-ink">
                手動情境 ROAS 試算器（選填，不寫入對帳帳本）
              </h2>
              <p className="mt-0.5 text-[12px] text-ink-muted">
                預設帶入「0. 企業大腦」之單位經濟參數，供快速推演保本門檻。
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
              廣告花費（選填）
            </label>
            <input
              id="roas-spend"
              type="number"
              min={0}
              step={1000}
              value={adSpendNtd}
              onChange={(e) => setAdSpendNtd(Number(e.target.value))}
              className="min-h-[44px] w-full rounded-sm border border-hairline-strong bg-canvas px-3 text-[16px] mono-metric md:min-h-[38px] md:text-[13px]"
            />
          </div>

          <div>
            <label htmlFor="roas-clicks" className="mb-1 block text-[12px] font-medium text-ink">
              點擊數（選填）
            </label>
            <input
              id="roas-clicks"
              type="number"
              min={0}
              step={50}
              value={clicks}
              onChange={(e) => setClicks(Number(e.target.value))}
              className="min-h-[44px] w-full rounded-sm border border-hairline-strong bg-canvas px-3 text-[16px] mono-metric md:min-h-[38px] md:text-[13px]"
            />
          </div>

          <div>
            <label htmlFor="roas-conv" className="mb-1 block text-[12px] font-medium text-ink">
              成交筆數（選填）
            </label>
            <input
              id="roas-conv"
              type="number"
              min={0}
              step={1}
              value={conversions}
              onChange={(e) => setConversions(Number(e.target.value))}
              className="min-h-[44px] w-full rounded-sm border border-hairline-strong bg-canvas px-3 text-[16px] mono-metric md:min-h-[38px] md:text-[13px]"
            />
          </div>

          <div>
            <label htmlFor="roas-aov" className="mb-1 block text-[12px] font-medium text-ink">
              平均客單價（選填）
            </label>
            <input
              id="roas-aov"
              type="number"
              min={0}
              step={1000}
              value={avgOrderValueNtd}
              onChange={(e) => setAvgOrderValueNtd(Number(e.target.value))}
              className="min-h-[44px] w-full rounded-sm border border-hairline-strong bg-canvas px-3 text-[16px] mono-metric md:min-h-[38px] md:text-[13px]"
            />
          </div>

          <div>
            <label htmlFor="roas-margin" className="mb-1 block text-[12px] font-medium text-ink">
              毛利率 %（選填）
            </label>
            <input
              id="roas-margin"
              type="number"
              min={0}
              max={100}
              step={5}
              value={grossMarginPct}
              onChange={(e) => setGrossMarginPct(Number(e.target.value))}
              className="min-h-[44px] w-full rounded-sm border border-hairline-strong bg-canvas px-3 text-[16px] mono-metric md:min-h-[38px] md:text-[13px]"
            />
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="rounded-sm border border-hairline bg-surface-1 p-4">
            <div className="text-[11px] font-medium text-ink-muted">實際 ／ 保本 ROAS</div>
            <div className="mono-metric mt-1 text-[18px] font-semibold text-ink">
              {roas.actualRoas !== null ? `${roas.actualRoas}x` : '—'}{' '}
              <span className="text-[12px] font-normal text-ink-subtle">
                / {roas.breakEvenRoas !== null ? `${roas.breakEvenRoas}x` : '尚未設定'}
              </span>
            </div>
          </div>

          <div className="rounded-sm border border-hairline bg-surface-1 p-4">
            <div className="text-[11px] font-medium text-ink-muted">實際 ／ 保本 CPA</div>
            <div className="mono-metric mt-1 text-[18px] font-semibold text-ink">
              {roas.actualCpaNtd !== null ? formatNtd(roas.actualCpaNtd) : '—'}{' '}
              <span className="text-[12px] font-normal text-ink-subtle">
                / {roas.breakEvenCpaNtd !== null ? formatNtd(roas.breakEvenCpaNtd) : '尚未設定'}
              </span>
            </div>
          </div>

          <div className="rounded-sm border border-hairline bg-surface-1 p-4">
            <div className="text-[11px] font-medium text-ink-muted">點擊轉換率</div>
            <div className="mono-metric mt-1 text-[18px] font-semibold text-ink">
              {roas.conversionRatePct}%
            </div>
          </div>

          <div className="rounded-sm border border-hairline bg-surface-1 p-4">
            <div className="text-[11px] font-medium text-ink-muted">預估廣告後毛利淨額</div>
            <div
              className={`mono-metric mt-1 text-[18px] font-semibold ${
                roas.netContributionNtd >= 0 ? 'text-semantic-success' : 'text-semantic-error'
              }`}
            >
              {roas.netContributionNtd >= 0 ? '+' : ''}
              {formatNtd(roas.netContributionNtd)}
            </div>
          </div>
        </div>

        <div className="mt-3 rounded-sm border border-hairline bg-surface-1 px-3.5 py-2.5 text-[12px] leading-relaxed text-ink-muted">
          <strong className="text-ink">試算提示：</strong>
          {roas.actionAdvice}
        </div>
      </section>
      </div>
      {!isExpertView && (
        <p className="no-print text-center text-[11px] text-ink-subtle">
          需要檢視資料來源浮水印、追蹤門檻明細與排除紀錄？可於頂部切換「專家稽核」。
        </p>
      )}
    </div>
  );
}
