import type { AdPerformanceSnapshot, BrandKit } from '../types/salespilot';
import {
  computeUnitEconomics,
  escapeHtml,
  type CampaignDiagnosis,
} from './adDiagnostics';
import {
  evaluateBrandKitWcag,
  FONT_ALLOWLIST,
  normalizeBrandKit,
  sanitizeLogoDataUrl,
} from './brandKit';
import {
  getStatusDotColor,
  getStatusLabelZh,
  type AuditScoreSummary,
  type PreFlightLightItem,
} from './healthAudit';

export interface RoasInput {
  adSpendNtd: number;
  clicks: number;
  conversions: number;
  avgOrderValueNtd: number;
  grossMarginPct: number; // e.g., 55 means 55%
}

export interface RoasDiagnosticOutput {
  revenueNtd: number;
  actualRoas: number | null;
  breakEvenRoas: number | null;
  actualCpaNtd: number | null;
  breakEvenCpaNtd: number | null;
  conversionRatePct: number;
  merRatio: number | null;
  netContributionNtd: number;
  verdict: 'scale' | 'observe' | 'stop_loss';
  verdictLabel: string;
  actionAdvice: string;
}

export function calculateRoasDiagnostics(input: RoasInput): RoasDiagnosticOutput {
  const adSpend = Number.isFinite(input.adSpendNtd) ? Math.max(0, input.adSpendNtd) : 0;
  const clicks = Number.isFinite(input.clicks) ? Math.max(0, input.clicks) : 0;
  const conversions = Number.isFinite(input.conversions)
    ? Math.max(0, input.conversions)
    : 0;
  const aov = Number.isFinite(input.avgOrderValueNtd)
    ? Math.max(0, input.avgOrderValueNtd)
    : 0;
  const ue = computeUnitEconomics({
    avgOrderValue: aov,
    grossMarginPct: input.grossMarginPct,
  });

  const revenueNtd = Math.round(conversions * aov);
  const actualRoas = adSpend > 0 ? Number((revenueNtd / adSpend).toFixed(2)) : null;
  const breakEvenRoas = ue.breakEvenRoas;
  const actualCpaNtd = conversions > 0 ? Math.round(adSpend / conversions) : null;
  const breakEvenCpaNtd = ue.breakEvenCpa;
  const conversionRatePct =
    clicks > 0 ? Number(((conversions / clicks) * 100).toFixed(2)) : 0;
  const merRatio = actualRoas;
  const marginRatio = ue.grossMarginRatio ?? 0;
  const netContributionNtd = Math.round(revenueNtd * marginRatio - adSpend);

  let verdict: RoasDiagnosticOutput['verdict'] = 'observe';
  let verdictLabel = '持續觀察';
  let actionAdvice =
    '目前接近損益兩平邊界，建議先至「2. 廣告彈藥庫」替換 3 組高差異化切角降低點擊成本，暫不大幅拉高預算。';

  if (!ue.configured) {
    verdict = 'observe';
    verdictLabel = '尚未設定單位經濟';
    actionAdvice =
      '請填入平均客單價與毛利率（皆須大於 0），系統即可算出保本 ROAS 與保本 CPA 上限。';
  } else if (adSpend === 0 || conversions === 0) {
    verdict = 'observe';
    verdictLabel = '尚待補齊成交樣本';
    actionAdvice =
      '請填入本月實際廣告花費與成交筆數，系統即可算出實際 ROAS 與加減碼建議。';
  } else if (
    actualRoas !== null &&
    breakEvenRoas !== null &&
    actualRoas >= breakEvenRoas * 1.2 &&
    netContributionNtd > 0
  ) {
    verdict = 'scale';
    verdictLabel = '建議加碼';
    actionAdvice = `實際 ROAS（${actualRoas}x）高於保本門檻（${breakEvenRoas}x），可由人工於廣告後台每次以 15%–20% 幅度穩健調整並補充新切角防疲乏。`;
  } else if (
    actualRoas !== null &&
    breakEvenRoas !== null &&
    actualRoas < breakEvenRoas
  ) {
    verdict = 'stop_loss';
    verdictLabel = '建議停損';
    actionAdvice = `實際 ROAS（${actualRoas}x）低於保本門檻（${breakEvenRoas}x），請由人工檢查高消耗素材、著陸頁清晰度與 LINE 承接率。`;
  }

  return {
    revenueNtd,
    actualRoas,
    breakEvenRoas,
    actualCpaNtd,
    breakEvenCpaNtd,
    conversionRatePct,
    merRatio,
    netContributionNtd,
    verdict,
    verdictLabel,
    actionAdvice,
  };
}

export interface MonthlyReportExportPayload {
  tenantName: string;
  tenantKey: string;
  industry: string;
  currency: string;
  isLiveMode: boolean;
  generatedAt: string;
  totalInquiries: number;
  approvedCount: number;
  pendingCount: number;
  highIntentCount: number;
  approvalRateLabel: string;
  avgResponseTimeLabel: string;
  savedHours: number;
  lineSavingsNtd: number;
  crmWonCount: number;
  crmWonRevenue: number;
  latestSnapshot: AdPerformanceSnapshot | null;
  diagnoses: CampaignDiagnosis[];
  roas: RoasDiagnosticOutput;
  roasInput: RoasInput;
  preFlightLights?: PreFlightLightItem[];
  trackingSummary?: AuditScoreSummary;
  googleAdsSummary?: AuditScoreSummary;
  metaAdsSummary?: AuditScoreSummary;
  auditEvidenceHighlights?: Array<{ label: string; status: string; evidenceNote: string }>;
  brandKit?: BrandKit | null;
  brandLogoDataUrl?: string | null;
}

/**
 * McKinsey-style A4 monochrome editorial HTML report.
 * Strictly escapes every dynamic value to prevent XSS and excludes all PII.
 */
export function generateMonthlyRenewalReportHtml(
  data: MonthlyReportExportPayload,
): string {
  const nf = new Intl.NumberFormat('zh-TW');
  const safeTenantName = escapeHtml(data.tenantName);
  const safeTenantKey = escapeHtml(data.tenantKey);
  const safeIndustry = escapeHtml(data.industry);
  const safeCurrency = escapeHtml(data.currency || 'TWD');
  const safeGeneratedAt = escapeHtml(data.generatedAt);
  const safeApprovalRate = escapeHtml(data.approvalRateLabel);
  const safeAvgResp = escapeHtml(data.avgResponseTimeLabel);

  const platformSpend = data.latestSnapshot?.summaryMetrics.totalSpend ?? 0;
  const platformValue = data.latestSnapshot?.summaryMetrics.totalConversionValue ?? 0;
  const platformRoas = data.latestSnapshot?.summaryMetrics.blendedRoas ?? null;
  const delta = platformValue - data.crmWonRevenue;

  const scaleCount = data.diagnoses.filter((d) => d.verdict === 'scale').length;
  const observeCount = data.diagnoses.filter((d) => d.verdict === 'observe').length;
  const stopCount = data.diagnoses.filter((d) => d.verdict === 'stop_loss').length;
  const insufCount = data.diagnoses.filter((d) => d.verdict === 'insufficient_data').length;
  const totalCamp = Math.max(1, data.diagnoses.length);

  const findings: Array<{ severity: string; title: string; detail: string }> = [];
  for (const d of data.diagnoses) {
    if (d.verdict === 'stop_loss') {
      findings.push({
        severity: 'Critical',
        title: `建議停損：${d.campaignName}`,
        detail: d.reason,
      });
    } else if (d.creativeFatigueWarning) {
      findings.push({
        severity: 'High',
        title: `素材疲乏提示：${d.campaignName}`,
        detail: d.creativeFatigueWarning,
      });
    }
  }
  if (data.latestSnapshot && data.latestSnapshot.excludedRowsCount > 0) {
    findings.push({
      severity: 'Medium',
      title: `已排除 ${data.latestSnapshot.excludedRowsCount} 列非有效廣告資料`,
      detail: `含 ${data.latestSnapshot.excludedReasons.summaryRows} 列總計／空白列與 ${data.latestSnapshot.excludedReasons.inactiveRows} 列暫停／移除活動，避免失真重複計算。`,
    });
  }
  if (data.crmWonCount === 0) {
    findings.push({
      severity: 'Low',
      title: 'CRM 尚未回寫已成交（won）金額',
      detail: '請於「1. 業務指揮台」更新洽談潛客之成交狀態與金額，建立平台與實收雙軌對帳基準。',
    });
  }
  if (findings.length === 0) {
    findings.push({
      severity: 'Low',
      title: '目前無高風險異常項目',
      detail: '持續追蹤 48 小時未跟進潛客與每週廣告快照變化即可。',
    });
  }

  const findingsRowsHtml = findings
    .map(
      (f) => `<tr>
        <td class="mono sev-${escapeHtml(f.severity.toLowerCase())}">${escapeHtml(f.severity)}</td>
        <td><strong>${escapeHtml(f.title)}</strong></td>
        <td>${escapeHtml(f.detail)}</td>
      </tr>`,
    )
    .join('\n');

  const diagnosisRowsHtml =
    data.diagnoses.length > 0
      ? data.diagnoses
          .map((d) => {
            const dotColor =
              d.verdict === 'scale'
                ? '#16a34a'
                : d.verdict === 'stop_loss'
                  ? '#dc2626'
                  : d.verdict === 'observe'
                    ? '#d97706'
                    : '#71717a';
            return `<tr>
              <td>${escapeHtml(d.campaignName)}</td>
              <td class="mono num">${nf.format(Math.round(d.row.spend))}</td>
              <td class="mono num">${nf.format(d.row.conversions)}</td>
              <td class="mono num">${d.actualRoas !== null ? `${d.actualRoas}x` : '—'}</td>
              <td><span class="pill"><span class="dot" style="background:${dotColor}"></span>${escapeHtml(
                d.verdictLabel,
              )}</span></td>
            </tr>`;
          })
          .join('\n')
      : '<tr><td colspan="5" style="color:#71717a">本期尚未匯入廣告 CSV 快照。</td></tr>';

  const snapshotWatermark = data.latestSnapshot
    ? `SRC: ${escapeHtml(data.latestSnapshot.platform.toUpperCase())}_CSV · ${escapeHtml(
        data.latestSnapshot.dateStart ?? 'N/A',
      )}–${escapeHtml(data.latestSnapshot.dateEnd ?? 'N/A')} · ${escapeHtml(
        data.latestSnapshot.currency,
      )} · EXCL: ${data.latestSnapshot.excludedRowsCount}`
    : 'SRC: NO_CSV_SNAPSHOT';

  const preFlightHtml =
    data.preFlightLights && data.preFlightLights.length > 0
      ? `<div style="display:grid;grid-template-columns:repeat(5,1fr);gap:8px;margin-top:8px">
          ${data.preFlightLights
            .map(
              (light) => `<div style="border:1px solid #e4e4e7;border-radius:2px;padding:8px 10px">
                <div style="display:flex;align-items:center;gap:5px;font-size:10.5px;font-weight:600">
                  <span style="width:6px;height:6px;border-radius:999px;background:${getStatusDotColor(
                    light.status,
                  )};display:inline-block"></span>
                  ${escapeHtml(light.label)}
                </div>
                <div class="watermark" style="margin-top:3px">${escapeHtml(
                  getStatusLabelZh(light.status),
                )} · ${escapeHtml(light.summary)}</div>
              </div>`,
            )
            .join('')}
        </div>`
      : '';

  const auditCoverageText =
    data.trackingSummary || data.googleAdsSummary || data.metaAdsSummary
      ? `<table><thead><tr><th>體檢模組</th><th class="num">已核對達標分</th><th class="num">檢核覆蓋率</th><th>狀態摘要</th></tr></thead><tbody>
          ${[
            { name: '追蹤與歸因 8 項門檻', s: data.trackingSummary },
            { name: 'Google Ads 核心構面', s: data.googleAdsSummary },
            { name: 'Meta Ads 核心構面', s: data.metaAdsSummary },
          ]
            .filter((row) => row.s)
            .map((row) => {
              const s = row.s!;
              return `<tr>
                <td>${escapeHtml(row.name)}</td>
                <td class="mono num">${
                  s.verifiedScore !== null ? `${s.verifiedScore} / 100` : '待檢測（覆蓋不足）'
                }</td>
                <td class="mono num">${s.coveragePct}%</td>
                <td class="mono">通過 ${s.passCount} · 警告 ${s.warnCount} · 失敗 ${s.failCount} · 待檢測 ${s.unverifiedCount}</td>
              </tr>`;
            })
            .join('')}
        </tbody></table>`
      : '';

  const evidenceRowsHtml =
    data.auditEvidenceHighlights && data.auditEvidenceHighlights.length > 0
      ? `<table><thead><tr><th style="width:220px">已查核項目</th><th style="width:80px">狀態</th><th>查核依據（已轉義）</th></tr></thead><tbody>
          ${data.auditEvidenceHighlights
            .map(
              (ev) => `<tr>
                <td>${escapeHtml(ev.label)}</td>
                <td class="mono">${escapeHtml(ev.status)}</td>
                <td>${escapeHtml(ev.evidenceNote)}</td>
              </tr>`,
            )
            .join('')}
        </tbody></table>`
      : '';

  const safeKit = normalizeBrandKit(data.brandKit);
  const wcag = evaluateBrandKitWcag(safeKit.primaryHex, safeKit.accentHex);
  const headingMeta = FONT_ALLOWLIST[safeKit.headingFontKey];
  const bodyMeta = FONT_ALLOWLIST[safeKit.bodyFontKey];
  const safeLogoUrl = sanitizeLogoDataUrl(data.brandLogoDataUrl);
  const logoHtml = safeLogoUrl
    ? `<img src="${escapeHtml(safeLogoUrl)}" alt="${safeTenantName} Logo" style="max-height:36px;max-width:140px;width:auto;height:auto;object-fit:contain;margin-bottom:6px;display:block" />`
    : '';

  return `<!doctype html>
<html lang="zh-Hant">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>SalesPilot OS｜${safeTenantName} 月度營運戰報</title>
  <style>
    :root { --ink:${wcag.safeTextHex}; --brand:${wcag.primaryHex}; --brand-btn-ink:${wcag.buttonTextHex}; --divider:${wcag.safePrintDividerHex}; --paper:${headingMeta.paperBg}; --muted:#52525b; --subtle:#71717a; --line:#e4e4e7; --surface:#fafafa; }
    * { box-sizing:border-box; }
    body { margin:0; padding:28px 16px; background:var(--surface); color:var(--ink); font-family:${bodyMeta.cssFamily}; font-size:12.5px; line-height:1.5; }
    .sheet { max-width:820px; margin:0 auto; background:var(--paper); border:1px solid var(--line); border-radius:${headingMeta.radiusPx}px; padding:34px 40px; }
    .kicker { font-family:"JetBrains Mono",ui-monospace,monospace; font-size:10px; letter-spacing:0.08em; text-transform:uppercase; color:var(--subtle); }
    header { display:flex; justify-content:space-between; align-items:flex-end; border-bottom:1.5px solid var(--divider); padding-bottom:14px; margin-bottom:20px; gap:16px; }
    h1 { margin:4px 0 0; font-family:${headingMeta.cssFamily}; font-size:21px; font-weight:600; letter-spacing:-0.025em; color:var(--ink); }
    h2 { margin:20px 0 8px; font-family:${headingMeta.cssFamily}; font-size:12px; font-weight:600; letter-spacing:0.02em; text-transform:uppercase; border-bottom:1px solid var(--line); padding-bottom:4px; color:var(--ink); }
    .meta-right { text-align:right; font-size:11px; color:var(--muted); }
    .mono { font-family:"JetBrains Mono",ui-monospace,monospace; font-variant-numeric:tabular-nums; }
    .num { text-align:right; }
    .kpi-band { display:grid; grid-template-columns:repeat(4,1fr); gap:12px; margin-top:10px; }
    .kpi { border:1px solid var(--line); border-radius:2px; padding:12px; }
    .kpi-label { font-size:11px; color:var(--muted); }
    .kpi-val { font-size:22px; font-weight:600; margin-top:4px; letter-spacing:-0.02em; }
    .watermark { font-family:"JetBrains Mono",ui-monospace,monospace; font-size:9.5px; letter-spacing:0.04em; text-transform:uppercase; color:var(--subtle); margin-top:6px; }
    .recon { display:grid; grid-template-columns:1fr auto 1fr; gap:12px; align-items:center; border:1px solid var(--line); border-radius:2px; padding:14px; background:var(--surface); }
    .recon-center { text-align:center; padding:0 12px; border-left:1px solid var(--line); border-right:1px solid var(--line); font-size:11px; color:var(--muted); }
    .bar-wrap { display:flex; height:10px; border:1px solid var(--line); margin-top:10px; overflow:hidden; }
    table { width:100%; border-collapse:collapse; font-size:11.5px; margin-top:8px; }
    th,td { border-bottom:1px solid var(--line); padding:7px 8px; text-align:left; vertical-align:top; }
    th { font-size:10.5px; text-transform:uppercase; color:var(--muted); font-weight:600; background:var(--surface); }
    tr { break-inside:avoid; page-break-inside:avoid; }
    .pill { display:inline-flex; align-items:center; gap:5px; border:1px solid var(--line); border-radius:2px; padding:1px 6px; font-size:10.5px; white-space:nowrap; }
    .dot { width:6px; height:6px; border-radius:999px; display:inline-block; }
    .sev-critical { color:#dc2626; font-weight:600; }
    .sev-high { color:#d97706; font-weight:600; }
    .sev-medium { color:#09090b; font-weight:600; }
    .sev-low { color:#71717a; }
    .roadmap { display:grid; grid-template-columns:repeat(3,1fr); gap:12px; margin-top:8px; }
    .rm-box { border:1px solid var(--line); border-radius:2px; padding:10px 12px; }
    .rm-title { font-size:11px; font-weight:600; margin-bottom:4px; }
    .rm-box ul { margin:0; padding-left:16px; color:var(--muted); font-size:11px; }
    footer { margin-top:22px; border-top:1px solid var(--line); padding-top:10px; font-size:10px; color:var(--subtle); display:flex; justify-content:space-between; gap:16px; }
    .print-btn { height:34px; padding:0 12px; border:1px solid var(--brand); border-radius:2px; background:var(--brand); color:var(--brand-btn-ink); cursor:pointer; font-size:12px; }
    @media print {
      @page { size:A4 portrait; margin:12mm; }
      body { background:#fff; padding:0; }
      .sheet { border:0; padding:0; max-width:none; background:#fff; }
      .print-btn { display:none; }
    }
  </style>
</head>
<body>
  <main class="sheet">
    <header>
      <div>
        ${logoHtml}
        <div class="kicker">SalesPilot OS · Executive Performance Brief</div>
        <h1>${safeTenantName}｜月度雙軌營運戰報</h1>
        <div class="watermark">TENANT: ${safeTenantKey} · ${safeIndustry} · MODE: ${
          data.isLiveMode ? 'SUPABASE_LIVE' : 'DEMO_SANDBOX'
        }</div>
      </div>
      <div class="meta-right">
        <div class="mono">${safeGeneratedAt}</div>
        <div>貨幣基準：${safeCurrency}</div>
        <div style="margin-top:6px"><button type="button" class="print-btn" onclick="window.print()">列印 ／ 另存 PDF</button></div>
      </div>
    </header>

    <section>
      <h2>1. 封面摘要與核心數據帶</h2>
      <div class="kpi-band">
        <div class="kpi">
          <div class="kpi-label">累計進線數</div>
          <div class="kpi-val mono">${nf.format(data.totalInquiries)}</div>
          <div class="watermark">SRC: LEADS_DB / TASKS</div>
        </div>
        <div class="kpi">
          <div class="kpi-label">已核准送出</div>
          <div class="kpi-val mono">${nf.format(data.approvedCount)}</div>
          <div class="watermark">RATE: ${safeApprovalRate}</div>
        </div>
        <div class="kpi">
          <div class="kpi-label">平均處理時間</div>
          <div class="kpi-val mono" style="font-size:17px">${safeAvgResp}</div>
          <div class="watermark">SAVED: ${data.savedHours.toFixed(1)} HRS (EST)</div>
        </div>
        <div class="kpi">
          <div class="kpi-label">CRM 已成交筆數</div>
          <div class="kpi-val mono">${nf.format(data.crmWonCount)}</div>
          <div class="watermark">SRC: LEADS_DB · WON_ONLY</div>
        </div>
      </div>
    </section>

    <section>
      <h2>2. 雙軌對帳差額尺與活動狀態分布</h2>
      <div class="recon">
        <div>
          <div class="kpi-label">廣告平台回報帳（CSV 快照）</div>
          <div class="kpi-val mono">${safeCurrency} ${nf.format(Math.round(platformValue))}</div>
          <div class="watermark">花費 ${nf.format(Math.round(platformSpend))} · BLENDED ROAS ${
            platformRoas !== null ? `${platformRoas}x` : '—'
          }</div>
          <div class="watermark">${snapshotWatermark}</div>
        </div>
        <div class="recon-center">
          <div>兩軌差額</div>
          <div class="mono" style="font-weight:600;color:#09090b;font-size:13px">${
            delta >= 0 ? '+' : ''
          }${nf.format(Math.round(delta))}</div>
          <div style="font-size:10px;margin-top:2px">禁止直接相加為雙倍營收</div>
        </div>
        <div style="text-align:right">
          <div class="kpi-label">CRM 真實入帳（leads: won）</div>
          <div class="kpi-val mono">${safeCurrency} ${nf.format(Math.round(data.crmWonRevenue))}</div>
          <div class="watermark">SRC: LEADS_DB · WON_ONLY · ${nf.format(data.crmWonCount)} 筆</div>
          <div class="watermark">EST: REPLY_MODEL · PRE-V2（NT$${nf.format(data.lineSavingsNtd)} 基準試算）</div>
        </div>
      </div>

      <div class="bar-wrap" aria-label="活動診斷分布">
        <div style="width:${(scaleCount / totalCamp) * 100}%;background:#16a34a"></div>
        <div style="width:${(observeCount / totalCamp) * 100}%;background:#d97706"></div>
        <div style="width:${(stopCount / totalCamp) * 100}%;background:#dc2626"></div>
        <div style="width:${(insufCount / totalCamp) * 100}%;background:#71717a"></div>
      </div>
      <div class="watermark">建議加碼 ${scaleCount} · 持續觀察 ${observeCount} · 建議停損 ${stopCount} · 樣本不足／歸因延遲 ${insufCount}</div>

      <table>
        <thead>
          <tr><th>活動名稱</th><th class="num">花費</th><th class="num">轉換數</th><th class="num">ROAS</th><th>4 態判定</th></tr>
        </thead>
        <tbody>${diagnosisRowsHtml}</tbody>
      </table>
    </section>

    <section>
      <h2>3. 起飛前 5 燈與健檢覆蓋率摘要</h2>
      ${preFlightHtml}
      ${auditCoverageText}
      ${evidenceRowsHtml}
    </section>

    <section>
      <h2>4. 嚴重度排序發現清單（Critical → Low）</h2>
      <table>
        <thead>
          <tr><th style="width:90px">等級</th><th style="width:240px">發現項目</th><th>說明與口徑備註</th></tr>
        </thead>
        <tbody>${findingsRowsHtml}</tbody>
      </table>
    </section>

    <section>
      <h2>5. 分期行動建議</h2>
      <div class="roadmap">
        <div class="rm-box">
          <div class="rm-title">本週快贏（7 天內）</div>
          <ul>
            <li>人工確認建議停損之高消耗活動。</li>
            <li>補齊逾時 48 小時未跟進潛客狀態。</li>
            <li>替換疑似素材疲乏之廣告切角。</li>
          </ul>
        </div>
        <div class="rm-box">
          <div class="rm-title">中期優化（1–3 月）</div>
          <ul>
            <li>持續累積每月 CSV 快照觀察 CTR 趨勢。</li>
            <li>統一使用 UTM 尾綴追蹤轉換來源。</li>
            <li>定期更新企業大腦與單位經濟參數。</li>
          </ul>
        </div>
        <div class="rm-box">
          <div class="rm-title">長期策略（Phase 5 銜接）</div>
          <ul>
            <li>串接離線轉換（gclid / fbclid）回傳。</li>
            <li>視需求啟用 Make #1 v2 智慧分流。</li>
            <li>建立跨季 CRM 實收與廣告投報對照。</li>
          </ul>
        </div>
      </div>
    </section>

    <footer>
      <div>
        <strong>6. 資料來源與計算邊界：</strong>平台帳取自瀏覽器端清洗之 CSV 快照（排除總計與暫停列）；CRM 實收帳僅計算狀態為 won 之金額；LINE 省費標註為 PRE-V2 基準試算而非實收帳單。手動試算區 ROAS（${
          data.roas.actualRoas !== null ? `${data.roas.actualRoas}x` : '—'
        }）不併入正式對帳總計。
      </div>
      <div style="text-align:right;white-space:nowrap">
        本報表不含客戶電話、完整姓名或 LINE ID。<br/>
        SalesPilot OS · 雙軌對帳戰報
      </div>
    </footer>
  </main>
</body>
</html>
`;
}
