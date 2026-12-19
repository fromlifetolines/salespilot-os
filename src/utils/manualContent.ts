import type { RouteTabId } from '../types/salespilot';

export interface ManualPageEntry {
  index: string;
  name: string;
  bossVisible: boolean;
  plainPurpose: string;
  whenToUse: string;
}

export const MANUAL_PAGES_OVERVIEW: readonly ManualPageEntry[] = [
  {
    index: '0',
    name: '企業大腦（Company Brain）',
    bossVisible: true,
    plainPurpose: '設定品牌定位、報價原則、禁語黑名單與 0 元秒回分流規則，讓所有 AI 回覆與廣告都講同一套標準。',
    whenToUse: '首次導入、調整服務報價或新增產業禁語時更新。',
  },
  {
    index: '1',
    name: '業務指揮台（Command Center）',
    bossVisible: true,
    plainPurpose: '集中檢視 LINE 進線意圖分級（高／中／一般）與 AI 草稿，即時掃描禁語後一鍵批准送出。',
    whenToUse: '每天早午晚花 3 分鐘優先處理高意圖詢價。',
  },
  {
    index: '2',
    name: '廣告彈藥庫（Ad Arsenal）',
    bossVisible: true,
    plainPurpose: '依企業大腦與 Meta Andromeda 反重複原則，一次產出 3 組差異化切角廣告文案並收藏至雲端。',
    whenToUse: '每週補充新廣告素材、準備促銷活動或測試新受眾切角時。',
  },
  {
    index: '3',
    name: '真實戰報（Real Reports）',
    bossVisible: true,
    plainPurpose: '直接統計 Supabase 真實進線、核准率、省時省費與廣告 ROAS／保本 CPA 診斷，並可一鍵匯出月報。',
    whenToUse: '每週檢視成效或月底產出續約簡報時。',
  },
  {
    index: 'A',
    name: '代理商管理中心（Admin Only）',
    bossVisible: false,
    plainPurpose: '僅限授權管理員帳號存取：多客戶一鍵切換與 3 分鐘新增客戶精靈，自動產出 Make 開通變數卡。',
    whenToUse: '開通新企業租戶或代操團隊巡檢多家客戶成效時。',
  },
] as const;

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
    title: '設定企業大腦、單位經濟與產業模板（0. 企業大腦）',
    action: '確認公司定位、報價原則、禁語黑名單、單位經濟參數與產業參考模板（11 產業），並儲存至雲端。',
    targetTab: 'brain',
  },
  {
    minute: '步驟 2',
    stepNo: '02',
    title: '優先審批高意圖潛客（1. 業務指揮台）',
    action: '用「只看高意圖」篩出詢價或預約客戶，檢查禁語掃描通過後一鍵批准發送 LINE。',
    targetTab: 'command',
  },
  {
    minute: '步驟 3',
    stepNo: '03',
    title: '產出 3 組不重複廣告切角（2. 廣告彈藥庫）',
    action: '輸入一句主打活動，一次取得痛點直擊、反常識破框與情境見證 3 組文案並收藏管理。',
    targetTab: 'ads',
  },
  {
    minute: '步驟 4',
    stepNo: '04',
    title: '雙軌對帳、起飛前 5 燈與健檢匯出（3. 真實戰報）',
    action: '上傳 Meta/Google CSV 執行 3 關衛生安檢、檢視起飛前 5 燈與追蹤／健康體檢，並匯出 A4 月報。',
    targetTab: 'reports',
  },
] as const;

export function generateManualMarkdown(): string {
  const tableRows = MANUAL_PAGES_OVERVIEW.map(
    (p) =>
      `| ${p.index}. ${p.name} | ${p.bossVisible ? '老闆／公開 DEMO' : '僅授權管理員'} | ${p.plainPurpose} | ${p.whenToUse} |`,
  ).join('\n');

  const stepsMd = QUICK_START_STEPS.map(
    (s) => `### ${s.stepNo}｜${s.title}\n${s.action}`,
  ).join('\n\n');

  return `# SalesPilot OS｜操作手冊與四大支柱功能介紹

> 系統定位：專為中小企業打造的 AI 虛擬行銷業務部，採「未登入安全 DEMO ＋ 登入解鎖 LIVE 真實營運」雙模式門禁架構。

---

## 一、四大商業支柱總覽

1. **主動拉客（2. 廣告彈藥庫）**：自動讀取企業大腦與禁語黑名單，遵循 2026 Meta Andromeda 反重複原則產出 3 組差異化切角並保存至雲端。
2. **省錢分流與篩客（0. 企業大腦 ＋ 1. 業務指揮台）**：一般常見問題走 0 元 LINE Reply API 秒回，高意圖詢價、預約或命中禁語強制攔截進網頁人工審批。
3. **真實戰報（3. 真實戰報）**：LIVE 模式下全數讀取 Supabase 真實紀錄，提供透明基準工時與省費核算、免 API ROAS／保本 CPA 診斷與月報匯出。
4. **多客戶量產（代理商管理中心）**：依 \`tenant_members\` 嚴格隔離跨客戶資料，僅符合管理員權限者可一鍵切換客戶並於 3 分鐘內開通新租戶。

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
- **雙視圖切換（老闆極簡 ／ 專家稽核）**：頂部工具列可切換顯示密度——「老闆極簡」突出結論、起飛前 5 燈與單一下一步；「專家稽核」展開資料來源浮水印、8 項追蹤門檻明細、權重分數與排除細節。
- **禁語黑名單即時把關**：編輯回覆草稿或產出廣告文案時即時掃描台灣法規與自訂禁語，命中即高對比標紅並提供安全替換詞。
- **零私鑰前端原則**：所有高權限金鑰（Supabase Secret、LINE Token、Gemini Key）僅存於 Make.com 後端與本機受保護環境。
`;
}

export function generateManualHtml(): string {
  const tableRowsHtml = MANUAL_PAGES_OVERVIEW.map(
    (p) => `
      <tr>
        <td><strong>${p.index}. ${p.name}</strong></td>
        <td><span class="badge ${p.bossVisible ? 'badge-boss' : 'badge-agency'}">${
          p.bossVisible ? '老闆可用' : '管理員專用'
        }</span></td>
        <td>${p.plainPurpose}</td>
        <td>${p.whenToUse}</td>
      </tr>`,
  ).join('\n');

  const stepsHtml = QUICK_START_STEPS.map(
    (s) => `
      <div class="step-card">
        <div class="step-meta">${s.stepNo} · ${s.minute}</div>
        <h3>${s.title}</h3>
        <p>${s.action}</p>
      </div>`,
  ).join('\n');

  return `<!doctype html>
<html lang="zh-Hant">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>SalesPilot OS｜操作手冊與四大支柱介紹</title>
  <style>
    :root { --ink:#0f172a; --muted:#475569; --hairline:#e2e8f0; --surface:#f7f7f5; --canvas:#ffffff; --accent:#2563eb; --success:#059669; }
    * { box-sizing:border-box; }
    body { margin:0; padding:32px 20px; background:var(--surface); color:var(--ink); font-family:Inter,"Noto Sans TC",sans-serif; font-size:14px; line-height:1.65; }
    .page { max-width:920px; margin:0 auto; background:var(--canvas); border:1px solid var(--hairline); border-radius:8px; padding:36px 40px; }
    header { border-bottom:1px solid var(--hairline); padding-bottom:18px; margin-bottom:24px; display:flex; justify-content:space-between; align-items:flex-end; gap:16px; flex-wrap:wrap; }
    h1 { margin:0; font-size:24px; letter-spacing:-0.02em; }
    h2 { font-size:17px; margin:28px 0 12px; padding-bottom:6px; border-bottom:1px solid var(--hairline); }
    h3 { font-size:14px; margin:4px 0 6px; }
    p { margin:0 0 10px; color:var(--muted); }
    .print-btn { height:36px; padding:0 14px; border-radius:6px; border:none; background:#111111; color:#ffffff; font-size:13px; font-weight:500; cursor:pointer; }
    .grid-2 { display:grid; grid-template-columns:repeat(auto-fit,minmax(260px,1fr)); gap:12px; margin-top:12px; }
    .step-card { border:1px solid var(--hairline); background:var(--surface); border-radius:6px; padding:14px 16px; }
    .step-meta { font-family:"JetBrains Mono",ui-monospace,monospace; font-size:12px; font-weight:600; color:var(--accent); }
    table { width:100%; border-collapse:collapse; margin-top:10px; font-size:13px; }
    th,td { border:1px solid var(--hairline); padding:10px 12px; text-align:left; vertical-align:top; }
    th { background:var(--surface); font-weight:600; color:var(--ink); }
    .badge { display:inline-block; padding:2px 7px; border-radius:4px; font-size:11px; font-weight:600; white-space:nowrap; }
    .badge-boss { background:#ecfdf5; color:var(--success); border:1px solid #a7f3d0; }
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
        <h1>SalesPilot OS｜操作手冊與四大支柱功能介紹</h1>
        <p>雙模式門禁（DEMO 安全展示 ＋ LIVE 登入營運）操作指南</p>
      </div>
      <button type="button" class="print-btn" onclick="window.print()">列印 ／ 另存 PDF</button>
    </header>
    <section>
      <h2>一、上手流程</h2>
      <div class="grid-2">${stepsHtml}</div>
    </section>
    <section>
      <h2>二、四大核心頁面與管理專區對照表</h2>
      <table>
        <thead><tr><th>頁面</th><th>權限</th><th>白話用途</th><th>使用時機</th></tr></thead>
        <tbody>${tableRowsHtml}</tbody>
      </table>
    </section>
  </main>
</body>
</html>
`;
}
