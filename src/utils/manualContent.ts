import type { RouteTabId } from '../types/salespilot';

export interface ManualPageEntry {
  index: string;
  name: string;
  bossVisible: boolean;
  adminOnly?: boolean;
  plainPurpose: string;
  whenToUse: string;
}

export const MANUAL_PAGES_OVERVIEW: readonly ManualPageEntry[] = [
  {
    index: '0',
    name: '企業大腦（Company Brain）',
    bossVisible: true,
    plainPurpose:
      '分 3 子分頁管理：核心設定與分流（定位、報價紅線、禁語黑名單、單位經濟、11 產業模板）、品牌視覺與語氣（Brand Kit、3 層 WCAG 檢查與 Logo 壓縮）、內容與搜尋安檢（SEO 基礎檢查與公開官網 /lp/ 說明）。',
    whenToUse: '首次導入、調整服務報價、更新品牌色票或新增產業禁語時更新。',
  },
  {
    index: '1',
    name: '業務指揮台（Command Center）',
    bossVisible: true,
    plainPurpose:
      '含「即時審批作戰台」（意圖分級、禁語即時掃描、成交金額回寫與 48h 提醒）與「培育與分眾藍圖」（歡迎／冷開發／挽回 3 組劇本規劃、6 維度分眾與交接檢核表；尚未接通自動發送）。',
    whenToUse: '每天早午晚優先處理高意圖詢價，每週或每季檢視跟進劇本與名單清理。',
  },
  {
    index: '2',
    name: '廣告彈藥庫（Ad Arsenal）',
    bossVisible: true,
    plainPurpose:
      '讀取企業大腦、禁語黑名單與品牌避免詞，一次產出 3 組差異化切角廣告文案、附 UTM 參數組裝並收藏管理。',
    whenToUse: '每週補充新廣告素材、準備促銷活動或測試新受眾切角時。',
  },
  {
    index: '3',
    name: '真實戰報（Real Reports）',
    bossVisible: true,
    plainPurpose:
      '含「雙軌對帳與 CSV」（平台歸因帳與 CRM 實收帳分離、起飛前 5 燈、A4 月報匯出）與「追蹤與歸因健檢」（這裡只記錄公開代碼與人工健檢進度，絕不填寫任何密鑰或 Token）。',
    whenToUse: '每週檢視廣告衛生與追蹤健檢進度，月底匯出真實對帳報告時。',
  },
  {
    index: 'A',
    name: '代理商管理中心（Admin Only）',
    bossVisible: false,
    adminOnly: true,
    plainPurpose:
      '僅限授權管理員存取：多租戶管理（客戶切換、3 分鐘開通精靈、信箱遮罩）、Sales Kit 武器庫（One-Pager、11 頁零 script 提案簡報、6 大異議拆解卡）與真實截圖裝框器（本機 Canvas 合成，絕不上傳雲端）。',
    whenToUse: '開通新企業租戶、準備提案簡報或製作去識別化展示截圖時。',
  },
] as const;

export function getManualPagesOverview(isAdmin = false): ManualPageEntry[] {
  return MANUAL_PAGES_OVERVIEW.filter((entry) => (entry.adminOnly ? isAdmin : true));
}

export const QUICK_START_STEPS: ReadonlyArray<{
  minute: string;
  stepNo: string;
  title: string;
  action: string;
  targetTab: RouteTabId;
}> = [
  {
    minute: '步驟 1',
    stepNo: '01',
    title: '完成企業大腦與品牌視覺（0. 企業大腦）',
    action: '在「核心設定與分流」「品牌視覺與語氣」「內容與搜尋安檢」補齊定位、禁語、單位經濟與對外交付風格。',
    targetTab: 'brain',
  },
  {
    minute: '步驟 2',
    stepNo: '02',
    title: '審批高意圖潛客與整理跟進藍圖（1. 業務指揮台）',
    action: '在「即時審批作戰台」優先處理高意圖詢價與回填成交金額，並於「培育與分眾藍圖」規劃跟進節奏與交接標準。',
    targetTab: 'command',
  },
  {
    minute: '步驟 3',
    stepNo: '03',
    title: '產出 3 組不重複廣告切角（2. 廣告彈藥庫）',
    action: '輸入一句主打活動，一次取得痛點直擊、反常識破框與情境見證 3 組文案，並複製 UTM 追蹤參數。',
    targetTab: 'ads',
  },
  {
    minute: '步驟 4',
    stepNo: '04',
    title: '雙軌對帳與追蹤與歸因健檢（3. 真實戰報）',
    action: '在「雙軌對帳與 CSV」上傳報表執行衛生安檢與匯出 A4 月報，並於「追蹤與歸因健檢」登記公開代碼與人工核對進度（絕不填寫密鑰）。',
    targetTab: 'reports',
  },
] as const;

export function generateManualMarkdown(options?: { isAdmin?: boolean }): string {
  const isAdmin = Boolean(options?.isAdmin);
  const pages = getManualPagesOverview(isAdmin);
  const tableRows = pages
    .map(
      (p) =>
        `| ${p.index}. ${p.name} | ${p.bossVisible ? '老闆／公開 DEMO' : '僅授權管理員'} | ${p.plainPurpose} | ${p.whenToUse} |`,
    )
    .join('\n');

  const stepsMd = QUICK_START_STEPS.map(
    (s) => `### ${s.stepNo}｜${s.title}\n${s.action}`,
  ).join('\n\n');

  const adminSection = isAdmin
    ? `\n---\n\n## 五、管理員內部工具（僅授權管理員可見）\n\n- **Sales Kit 武器庫**：匯出預設黑白配色的 30 秒 A4 One-Pager 與 11 頁零 script 提案簡報，並內建 6 大異議即時應答卡。\n- **真實截圖裝框器**：全程於本機瀏覽器 Canvas 合成並下載 PNG，阻擋 SVG 與假檔頭，絕不上傳雲端或寫入 localStorage。\n`
    : '';

  return `# SalesPilot OS｜操作手冊與四大支柱功能介紹

> 系統定位：專為中小企業打造的 AI 虛擬行銷業務部，採「未登入安全 DEMO ＋ 登入解鎖 LIVE 真實營運」雙模式門禁架構。

---

## 一、核心功能總覽

1. **企業大腦與品牌安檢（0. 企業大腦）**：統一品牌定位、報價紅線、禁語黑名單、品牌視覺語氣（Brand Kit）與內容搜尋安檢，並提供公開官網門面 \`/lp/\` 檢核說明。
2. **省錢分流、審批與培育藍圖（1. 業務指揮台）**：高意圖詢價、報價或命中禁語強制攔截進人工審批，搭配「培育與分眾藍圖」規劃跟進 SOP 與季度名單清理（尚未接通自動排程寄送）。
3. **主動拉客（2. 廣告彈藥庫）**：自動讀取企業大腦、禁語黑名單與避免用詞，產出 3 組差異化廣告切角並組裝 UTM 參數。
4. **真實戰報（3. 真實戰報）**：嚴格區分平台歸因帳（CSV 快照）與 CRM 實收帳（leads）；並於「追蹤與歸因健檢」管理公開代碼與人工健檢進度（這裡只記錄公開代碼與人工健檢進度，絕不填寫密鑰）。

---

## 二、頁面功能對照表

| 分頁名稱 | 可見權限 | 一句話用途 | 使用時機 |
| --- | --- | --- | --- |
${tableRows}

---

## 三、上手操作流程

${stepsMd}

---

## 四、安全與合規防呆機制

- **雙模式門禁**：公開網址未登入前僅載入本機 DEMO 範例資料，完全不查詢真實客戶資料庫。
- **雙視圖切換（老闆極簡 ／ 專家稽核）**：頂部工具列可切換顯示密度——「老闆極簡」突出結論、起飛前 5 燈與下一步；「專家稽核」展開資料來源浮水印、欄位映射與查核明細。
- **禁語黑名單即時把關**：編輯回覆草稿、廣告文案或複製培育指令時同步套用禁語黑名單與品牌避免詞。
- **零私鑰前端原則**：高權限金鑰（Supabase Secret、LINE Token、Gemini Key）僅存於後端與受保護環境。
${adminSection}`;
}

export function generateManualHtml(options?: { isAdmin?: boolean }): string {
  const isAdmin = Boolean(options?.isAdmin);
  const pages = getManualPagesOverview(isAdmin);
  const tableRowsHtml = pages
    .map(
      (p) => `
      <tr>
        <td><strong>${p.index}. ${p.name}</strong></td>
        <td><span class="badge ${p.bossVisible ? 'badge-boss' : 'badge-agency'}">${
          p.bossVisible ? '老闆可用' : '管理員專用'
        }</span></td>
        <td>${p.plainPurpose}</td>
        <td>${p.whenToUse}</td>
      </tr>`,
    )
    .join('\n');

  const stepsHtml = QUICK_START_STEPS.map(
    (s) => `
      <div class="step-card">
        <div class="step-meta">${s.stepNo} · ${s.minute}</div>
        <h3>${s.title}</h3>
        <p>${s.action}</p>
      </div>`,
  ).join('\n');

  const adminHtmlSection = isAdmin
    ? `
    <section>
      <h2>三、管理員內部工具（僅授權管理員可見）</h2>
      <div class="grid-2">
        <div class="step-card">
          <h3>Sales Kit 武器庫</h3>
          <p>匯出預設黑白配色的 30 秒 A4 One-Pager 與 11 頁零 script 提案簡報，並內建 6 大異議應答卡。</p>
        </div>
        <div class="step-card">
          <h3>真實截圖裝框器</h3>
          <p>全程於本機瀏覽器 Canvas 合成並下載 PNG，阻擋 SVG 與假檔頭，絕不上傳雲端或寫入 localStorage。</p>
        </div>
      </div>
    </section>`
    : '';

  return `<!doctype html>
<html lang="zh-Hant">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>SalesPilot OS｜操作手冊與功能介紹</title>
  <style>
    :root { --ink:#09090b; --muted:#52525b; --hairline:#e4e4e7; --surface:#fafafa; --canvas:#ffffff; --accent:#171717; --success:#16a34a; }
    * { box-sizing:border-box; }
    body { margin:0; padding:32px 20px; background:var(--surface); color:var(--ink); font-family:Inter,"Noto Sans TC",sans-serif; font-size:14px; line-height:1.65; }
    .page { max-width:920px; margin:0 auto; background:var(--canvas); border:1px solid var(--hairline); border-radius:4px; padding:36px 40px; }
    header { border-bottom:1px solid var(--hairline); padding-bottom:18px; margin-bottom:24px; display:flex; justify-content:space-between; align-items:flex-end; gap:16px; flex-wrap:wrap; }
    h1 { margin:0; font-size:24px; letter-spacing:-0.02em; }
    h2 { font-size:17px; margin:28px 0 12px; padding-bottom:6px; border-bottom:1px solid var(--hairline); }
    h3 { font-size:14px; margin:4px 0 6px; }
    p { margin:0 0 10px; color:var(--muted); }
    .print-btn { height:36px; padding:0 14px; border-radius:4px; border:none; background:#171717; color:#ffffff; font-size:13px; font-weight:500; cursor:pointer; }
    .grid-2 { display:grid; grid-template-columns:repeat(auto-fit,minmax(260px,1fr)); gap:12px; margin-top:12px; }
    .step-card { border:1px solid var(--hairline); background:var(--surface); border-radius:4px; padding:14px 16px; }
    .step-meta { font-family:"JetBrains Mono",ui-monospace,monospace; font-size:12px; font-weight:600; color:var(--accent); }
    table { width:100%; border-collapse:collapse; margin-top:10px; font-size:13px; }
    th,td { border:1px solid var(--hairline); padding:10px 12px; text-align:left; vertical-align:top; }
    th { background:var(--surface); font-weight:600; color:var(--ink); }
    .badge { display:inline-block; padding:2px 7px; border-radius:4px; font-size:11px; font-weight:600; white-space:nowrap; }
    .badge-boss { background:#f0fdf4; color:var(--success); border:1px solid #bbf7d0; }
    .badge-agency { background:var(--surface); color:var(--muted); border:1px solid var(--hairline); }
    @media print {
      @page { size:A4 portrait; margin:14mm; }
      body { background:#ffffff; padding:0; }
      .page { border:none; padding:0; max-width:none; }
      .print-btn { display:none; }
    }
  </style>
</head>
<body>
  <main class="page">
    <header>
      <div>
        <h1>SalesPilot OS｜操作手冊與功能介紹</h1>
        <p>雙模式門禁（DEMO 安全展示 ＋ LIVE 登入營運）操作指南</p>
      </div>
      <button type="button" class="print-btn" onclick="window.print()">列印 ／ 另存 PDF</button>
    </header>
    <section>
      <h2>一、上手流程</h2>
      <div class="grid-2">${stepsHtml}</div>
    </section>
    <section>
      <h2>二、頁面與功能對照表</h2>
      <table>
        <thead><tr><th>頁面</th><th>權限</th><th>白話用途</th><th>使用時機</th></tr></thead>
        <tbody>${tableRowsHtml}</tbody>
      </table>
    </section>
    ${adminHtmlSection}
  </main>
</body>
</html>
`;
}
