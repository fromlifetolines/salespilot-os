export interface RoasInput {
  adSpendNtd: number;
  clicks: number;
  conversions: number;
  avgOrderValueNtd: number;
  grossMarginPct: number; // e.g., 55 means 55%
}

export interface RoasDiagnosticOutput {
  revenueNtd: number;
  actualRoas: number;
  breakEvenRoas: number;
  actualCpaNtd: number;
  breakEvenCpaNtd: number;
  conversionRatePct: number;
  merRatio: number;
  netContributionNtd: number;
  verdict: 'scale' | 'observe' | 'stop_loss';
  verdictLabel: string;
  actionAdvice: string;
}

export function calculateRoasDiagnostics(input: RoasInput): RoasDiagnosticOutput {
  const adSpend = Math.max(0, input.adSpendNtd);
  const clicks = Math.max(0, input.clicks);
  const conversions = Math.max(0, input.conversions);
  const aov = Math.max(0, input.avgOrderValueNtd);
  const marginRatio = Math.min(0.95, Math.max(0.05, input.grossMarginPct / 100));

  const revenueNtd = Math.round(conversions * aov);
  const actualRoas = adSpend > 0 ? Number((revenueNtd / adSpend).toFixed(2)) : 0;
  const breakEvenRoas = Number((1 / marginRatio).toFixed(2));
  const actualCpaNtd = conversions > 0 ? Math.round(adSpend / conversions) : 0;
  const breakEvenCpaNtd = Math.round(aov * marginRatio);
  const conversionRatePct =
    clicks > 0 ? Number(((conversions / clicks) * 100).toFixed(2)) : 0;
  const merRatio = actualRoas;
  const netContributionNtd = Math.round(revenueNtd * marginRatio - adSpend);

  let verdict: RoasDiagnosticOutput['verdict'] = 'observe';
  let verdictLabel = '持續觀察優化';
  let actionAdvice =
    '目前接近損益兩平邊界，建議先至「2. 廣告彈藥庫」替換 3 組高差異化切角降低點擊成本，暫不大幅拉高預算。';

  if (adSpend === 0 || conversions === 0) {
    verdict = 'observe';
    verdictLabel = '尚待補齊成交樣本';
    actionAdvice = '請填入本月實際廣告花費與成交筆數，系統即可即時算出保本 ROAS 與加減碼建議。';
  } else if (actualRoas >= breakEvenRoas * 1.35 && netContributionNtd > 0) {
    verdict = 'scale';
    verdictLabel = '建議加碼擴量';
    actionAdvice = `實際 ROAS（${actualRoas}x）明顯高於保本門檻（${breakEvenRoas}x），單筆獲客成本尚低於保本 CPA，可每週以 20% 幅度穩健加碼並補充新切角防疲乏。`;
  } else if (actualRoas < breakEvenRoas) {
    verdict = 'stop_loss';
    verdictLabel = '建議立即停損檢修';
    actionAdvice = `實際 ROAS（${actualRoas}x）低於保本門檻（${breakEvenRoas}x），每投廣告皆為虧損狀態。請先暫停高消耗素材，檢查著陸頁清晰度與 LINE 2 分鐘承接轉換率。`;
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
  roas: RoasDiagnosticOutput;
  roasInput: RoasInput;
}

export function generateMonthlyRenewalReportHtml(
  data: MonthlyReportExportPayload,
): string {
  const nf = new Intl.NumberFormat('zh-TW');
  const verdictColor =
    data.roas.verdict === 'scale'
      ? '#059669'
      : data.roas.verdict === 'stop_loss'
        ? '#dc2626'
        : '#d97706';

  return `<!doctype html>
<html lang="zh-Hant">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>SalesPilot OS｜${data.tenantName} 月度戰報</title>
  <style>
    :root { --ink:#0f172a; --muted:#475569; --line:#e2e8f0; --bg:#f7f7f5; --accent:#2563eb; }
    * { box-sizing: border-box; }
    body { margin:0; padding:32px 20px; background:var(--bg); color:var(--ink); font-family:Inter,"Noto Sans TC",sans-serif; font-size:14px; line-height:1.6; }
    .sheet { max-width:900px; margin:0 auto; background:#fff; border:1px solid var(--line); border-radius:8px; padding:36px 40px; }
    header { display:flex; justify-content:space-between; align-items:flex-end; border-bottom:1px solid var(--line); padding-bottom:16px; margin-bottom:24px; gap:16px; flex-wrap:wrap; }
    h1 { margin:0; font-size:24px; letter-spacing:-0.02em; }
    h2 { margin:24px 0 12px; font-size:16px; border-bottom:1px solid var(--line); padding-bottom:6px; }
    .meta { color:var(--muted); font-size:12px; margin-top:4px; }
    .mono { font-family:"JetBrains Mono",ui-monospace,monospace; font-variant-numeric:tabular-nums; }
    .grid { display:grid; grid-template-columns:repeat(4,1fr); gap:12px; }
    .card { border:1px solid var(--line); border-radius:6px; padding:14px; background:#fff; }
    .label { font-size:12px; color:var(--muted); }
    .val { font-size:22px; font-weight:600; margin-top:6px; }
    .box { border:1px solid var(--line); border-radius:6px; padding:14px 16px; background:var(--bg); margin-top:12px; }
    table { width:100%; border-collapse:collapse; font-size:13px; margin-top:10px; }
    th,td { border:1px solid var(--line); padding:8px 12px; text-align:left; }
    th { background:var(--bg); }
    .print-btn { height:36px; padding:0 14px; border:0; border-radius:6px; background:#111; color:#fff; cursor:pointer; font-size:13px; }
    @media print {
      @page { size:A4 portrait; margin:14mm; }
      body { background:#fff; padding:0; }
      .sheet { border:0; padding:0; max-width:none; }
      .print-btn { display:none; }
    }
    @media (max-width:700px) { .grid { grid-template-columns:repeat(2,1fr); } }
  </style>
</head>
<body>
  <main class="sheet">
    <header>
      <div>
        <h1>${data.tenantName}｜AI 虛擬業務部月度戰報</h1>
        <div class="meta">租戶代碼：<span class="mono">${data.tenantKey}</span> ｜ 產業：${data.industry} ｜ 資料來源：${data.isLiveMode ? 'Supabase LIVE 真實資料' : 'DEMO 試算資料'} ｜ 產出時間：<span class="mono">${data.generatedAt}</span></div>
      </div>
      <button type="button" class="print-btn" onclick="window.print()">列印 ／ 另存 PDF</button>
    </header>

    <section>
      <h2>一、本月真實業務營運數據</h2>
      <div class="grid">
        <div class="card"><div class="label">累計進線數</div><div class="val mono">${nf.format(data.totalInquiries)}</div></div>
        <div class="card"><div class="label">已核准送出</div><div class="val mono" style="color:#059669">${nf.format(data.approvedCount)}</div></div>
        <div class="card"><div class="label">待處理草稿</div><div class="val mono" style="color:#d97706">${nf.format(data.pendingCount)}</div></div>
        <div class="card"><div class="label">高意圖潛客</div><div class="val mono" style="color:#dc2626">${nf.format(data.highIntentCount)}</div></div>
      </div>
      <div class="box">
        <div>平均處理／回應時間：<strong class="mono">${data.avgResponseTimeLabel}</strong> ｜ 審批核准率：<strong class="mono">${data.approvalRateLabel}</strong></div>
        <div style="margin-top:6px">預估省下人工工時（每筆人工初篩＋撰稿 8 分鐘基準）：<strong class="mono">${data.savedHours.toFixed(1)} 小時</strong> ｜ 0 元 Reply vs 付費推播省費（每則 NT$0.18 基準）：<strong class="mono">NT$${nf.format(data.lineSavingsNtd)}</strong></div>
      </div>
    </section>

    <section>
      <h2>二、廣告投報率（ROAS ／ 保本 CPA ／ MER）診斷摘要</h2>
      <table>
        <thead>
          <tr>
            <th>廣告花費</th><th>成交數 / 點擊數</th><th>實際 ROAS</th><th>保本 ROAS</th><th>實際 CPA vs 保本 CPA</th><th>判定建議</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td class="mono">NT$${nf.format(data.roasInput.adSpendNtd)}</td>
            <td class="mono">${nf.format(data.roasInput.conversions)} / ${nf.format(data.roasInput.clicks)} (${data.roas.conversionRatePct}%)</td>
            <td class="mono"><strong>${data.roas.actualRoas}x</strong></td>
            <td class="mono">${data.roas.breakEvenRoas}x</td>
            <td class="mono">NT$${nf.format(data.roas.actualCpaNtd)} / NT$${nf.format(data.roas.breakEvenCpaNtd)}</td>
            <td style="color:${verdictColor};font-weight:600">${data.roas.verdictLabel}</td>
          </tr>
        </tbody>
      </table>
      <div class="box">
        <strong>下月行動建議：</strong>${data.roas.actionAdvice}
      </div>
    </section>
  </main>
</body>
</html>
`;
}
