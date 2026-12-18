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
    name: '企業大腦建檔（Company Brain）',
    bossVisible: true,
    plainPurpose: '把公司賣什麼、價格帶、客人常問什麼與禁語規則一次整理好，避免 AI 亂回話。',
    whenToUse: '剛導入第一天，或推出新產品、調整報價時更新。',
  },
  {
    index: '1',
    name: '業務指揮台（Command Center）',
    bossVisible: true,
    plainPurpose: '每天開來批 AI 擬好的 LINE／Email 回覆草稿，確認無違規後一鍵送出或轉真人。',
    whenToUse: '每天早午晚花 3 分鐘快速審批新進線草稿。',
  },
  {
    index: '2',
    name: 'AI 虛擬員工花名冊（A01–A05）',
    bossVisible: false,
    plainPurpose: '設定 5 位 AI 員工要當「實習生（逐則審批）」還是「正職（低風險自動回）」，並控管 LINE 200 則免費額度。',
    whenToUse: '由代理商或熟悉系統後微調自動化程度與 LINE 額度警戒線。',
  },
  {
    index: '3',
    name: '合規與省費工具箱（Tools）',
    bossVisible: false,
    plainPurpose: '試算 2026 LINE 新制一年省下多少推播費，並用 40 組台灣廣告法規字典即時掃描文案。',
    whenToUse: '發文或下廣告前先掃描醫療／食安／金融禁語，或試算 LINE 方案。',
  },
  {
    index: '4',
    name: 'CEO 白話月報（Reports）',
    bossVisible: true,
    plainPurpose: '不看複雜廣告術語，直接看本月進線數、約成幾場會議、省下多少業務薪資與攔截幾次違規。',
    whenToUse: '每週五或月底檢視戰果，一鍵列印存成 PDF 開會報告。',
  },
  {
    index: '5',
    name: '系統接線與 BYOK 設定（Integrations）',
    bossVisible: false,
    plainPurpose: '檢視 Make.com 黑盒連線、Supabase 多租戶隔離，以及設定自有 API 金鑰與月預算硬熔斷。',
    whenToUse: '首次接線正式環境或調整月預算上限時使用。',
  },
] as const;

export const QUICK_START_STEPS = [
  {
    minute: '第 1 分鐘',
    stepNo: '①',
    title: '餵公司資料（0. 企業大腦）',
    action: '貼上官網網址、拖進公司簡介檔，或用白話貼上「賣什麼＋客人常問什麼」，按下解析即可建立知識檔。',
    targetTab: 'brain' as const,
  },
  {
    minute: '第 2 分鐘',
    stepNo: '②',
    title: '批一則 AI 回覆（1. 業務指揮台）',
    action: '確認 AI 擬好的 LINE 回覆草稿與台灣法規掃描結果；若有高風險詞按「一鍵套用合規安全詞」，再按「批准送出」。',
    targetTab: 'command' as const,
  },
  {
    minute: '第 3 分鐘',
    stepNo: '③',
    title: '看省下多少錢（4. CEO 白話月報）',
    action: '檢視進線數、預約會議數、替代業務薪資與 LINE 省費，必要時按右上角直接列印存成 PDF 戰報。',
    targetTab: 'reports' as const,
  },
] as const;

export function generateManualMarkdown(): string {
  const tableRows = MANUAL_PAGES_OVERVIEW.map(
    (p) =>
      `| ${p.index}. ${p.name} | ${p.bossVisible ? '老闆極簡／代理商' : '代理商完整視角'} | ${p.plainPurpose} | ${p.whenToUse} |`,
  ).join('\n');

  const stepsMd = QUICK_START_STEPS.map(
    (s) => `### ${s.stepNo} ${s.minute}：${s.title}\n${s.action}`,
  ).join('\n\n');

  return `# SalesPilot OS｜操作手冊與功能介紹

> 系統定位：專為台灣中小企業與高客單服務打造的「AI 虛擬行銷業務部」——24 小時在 2 分鐘內接住客戶詢問、自動把關台灣廣告法規，並用白話財務數字呈現省下的業務薪資與 LINE 推播費。

---

## 一、白話系統總覽：這套系統幫老闆做哪 3 件事？

1. **先讀懂公司再回話（第 0 層企業大腦）**：把產品價格、差異化優勢、常見異議與禁用詞統一收進結構化檔案，防止 AI 胡亂報價或寫出誇大違規文案。
2. **兩分鐘內草擬回覆，關鍵發送由人把關（業務指揮台）**：客戶從 LINE 或表單進線後，AI 先用 0 元 Reply 或整理好草稿等你按「批准」；遇到醫療／保健／金融禁語會自動鎖死發送鍵，遇到複雜議價直接轉交真人。
3. **算得清每一塊錢（CEO 白話月報＋安全煞車）**：頂部狀態列即時顯示進線數、約成會議、替代業務薪資與 LINE 省費；右上方「全局 Kill Switch」隨時可一鍵緊急凍結所有對外發送。

---

## 二、視角切換說明

- **老闆視角（極簡，預設）**：畫面只保留日常真正會用到的 3 個分頁——\`0. 企業大腦\`、\`1. 業務指揮台\`、\`4. CEO 白話月報\`，減少干擾。
- **代理商視角（完整）**：展開全部 6 個分頁，額外開放 \`2. AI 虛擬員工\`、\`3. 合規與省費工具箱\` 與 \`5. 系統接線與 BYOK 設定\`。

---

## 三、6 大分頁人話對照表

| 分頁名稱 | 顯示視角 | 一句話用途 | 什麼時候打開 |
| --- | --- | --- | --- |
${tableRows}

---

## 四、3 分鐘上手路線

${stepsMd}

---

## 五、合規與成本防呆提醒

- **台灣法規紅線硬鎖**：醫美、保健食品、金融等高風險產業若草稿命中禁語，系統會鎖死「批准送出」按鈕，點「一鍵套用合規安全詞」改寫後即可安全解鎖。
- **LINE 2026 省費機制**：優先使用 0 元 Reply Token 合併回覆；輕用量 200 則達 80%（160 則）自動告警並建議降級改寄 Email＋內部群組通知。
- **緊急煞車（Kill Switch）**：任何異常狀況點擊頂部「全局 Kill Switch」並二次確認，即可立即凍結所有對外發送。
`;
}

export function generateManualHtml(): string {
  const tableRowsHtml = MANUAL_PAGES_OVERVIEW.map(
    (p) => `
      <tr>
        <td><strong>${p.index}. ${p.name}</strong></td>
        <td><span class="badge ${p.bossVisible ? 'badge-boss' : 'badge-agency'}">${
          p.bossVisible ? '老闆極簡／代理商' : '代理商完整'
        }</span></td>
        <td>${p.plainPurpose}</td>
        <td>${p.whenToUse}</td>
      </tr>`,
  ).join('\n');

  const stepsHtml = QUICK_START_STEPS.map(
    (s) => `
      <div class="step-card">
        <div class="step-meta">${s.stepNo} ${s.minute}</div>
        <h3>${s.title}</h3>
        <p>${s.action}</p>
      </div>`,
  ).join('\n');

  return `<!doctype html>
<html lang="zh-Hant">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>SalesPilot OS｜操作手冊與功能介紹</title>
  <style>
    :root {
      --ink: #0f172a;
      --muted: #475569;
      --subtle: #64748b;
      --hairline: #e2e8f0;
      --surface: #f7f7f5;
      --canvas: #ffffff;
      --accent: #2563eb;
      --success: #059669;
      --danger: #dc2626;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 32px 20px;
      background: var(--surface);
      color: var(--ink);
      font-family: Inter, "Noto Sans TC", -apple-system, BlinkMacSystemFont, sans-serif;
      font-size: 14px;
      line-height: 1.65;
    }
    .page {
      max-width: 920px;
      margin: 0 auto;
      background: var(--canvas);
      border: 1px solid var(--hairline);
      border-radius: 8px;
      padding: 36px 40px;
    }
    header {
      border-bottom: 1px solid var(--hairline);
      padding-bottom: 18px;
      margin-bottom: 24px;
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      gap: 16px;
      flex-wrap: wrap;
    }
    h1 { margin: 0; font-size: 26px; letter-spacing: -0.02em; }
    .subtitle { margin: 6px 0 0; color: var(--muted); font-size: 14px; }
    .print-btn {
      height: 36px;
      padding: 0 14px;
      border-radius: 6px;
      border: none;
      background: #111111;
      color: #ffffff;
      font-size: 13px;
      font-weight: 500;
      cursor: pointer;
    }
    h2 {
      font-size: 18px;
      margin: 28px 0 12px;
      padding-bottom: 6px;
      border-bottom: 1px solid var(--hairline);
    }
    h3 { font-size: 14px; margin: 4px 0 6px; }
    p { margin: 0 0 10px; color: var(--muted); }
    ul { margin: 0; padding-left: 18px; color: var(--muted); }
    li { margin-bottom: 6px; }
    .grid-3 {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(230px, 1fr));
      gap: 12px;
      margin-top: 12px;
    }
    .step-card {
      border: 1px solid var(--hairline);
      background: var(--surface);
      border-radius: 6px;
      padding: 14px 16px;
    }
    .step-meta {
      font-family: "JetBrains Mono", ui-monospace, monospace;
      font-size: 12px;
      font-weight: 600;
      color: var(--accent);
    }
    table {
      width: 100%;
      border-collapse: collapse;
      margin-top: 10px;
      font-size: 13px;
    }
    th, td {
      border: 1px solid var(--hairline);
      padding: 10px 12px;
      text-align: left;
      vertical-align: top;
    }
    th { background: var(--surface); font-weight: 600; color: var(--ink); }
    .badge {
      display: inline-block;
      padding: 2px 7px;
      border-radius: 4px;
      font-size: 11px;
      font-weight: 600;
      white-space: nowrap;
    }
    .badge-boss { background: #ecfdf5; color: var(--success); border: 1px solid #a7f3d0; }
    .badge-agency { background: var(--surface); color: var(--muted); border: 1px solid var(--hairline); }
    .callout {
      border: 1px solid #fecaca;
      background: #fef2f2;
      color: var(--danger);
      border-radius: 6px;
      padding: 12px 14px;
      margin-top: 16px;
      font-size: 13px;
    }
    @media print {
      @page { size: A4 portrait; margin: 14mm; }
      body { background: #ffffff; padding: 0; }
      .page { border: none; padding: 0; max-width: none; }
      .print-btn { display: none; }
      .step-card, tr { break-inside: avoid; }
    }
  </style>
</head>
<body>
  <main class="page">
    <header>
      <div>
        <h1>SalesPilot OS｜操作手冊與功能介紹</h1>
        <p class="subtitle">AI 虛擬行銷業務部 — 給台灣中小企業主與代理商的 3 分鐘上手指南</p>
      </div>
      <button type="button" class="print-btn" onclick="window.print()">列印 ／ 另存 PDF</button>
    </header>

    <section>
      <h2>一、白話系統總覽</h2>
      <p>SalesPilot OS 協助企業用不到半名業務的成本，建立 24 小時在 2 分鐘內初篩客戶、自動遵守台灣廣告法規的虛擬行銷業務團隊：</p>
      <ul>
        <li><strong>先讀懂公司再回話</strong>：所有 AI 回覆都強制讀取「第 0 層企業大腦」，不亂報價、不亂寫誇大字眼。</li>
        <li><strong>關鍵發送由人把關</strong>：進線草稿先經台灣法規禁語掃描，確認後一鍵批准送出 LINE 回覆，高風險詞直接鎖死發送鍵。</li>
        <li><strong>白話財務對帳</strong>：用老闆看得懂的進線數、約定會議數、替代業務薪資與 LINE 省費即時回報戰果。</li>
      </ul>
    </section>

    <section>
      <h2>二、3 分鐘上手路線</h2>
      <div class="grid-3">
        ${stepsHtml}
      </div>
    </section>

    <section>
      <h2>三、6 大分頁人話說明表</h2>
      <p>系統右上角提供「老闆視角（極簡，預設顯示 0／1／4）」與「代理商視角（完整 6 分頁）」一鍵切換：</p>
      <table>
        <thead>
          <tr>
            <th style="width: 24%">分頁名稱</th>
            <th style="width: 16%">顯示視角</th>
            <th style="width: 34%">白話用途</th>
            <th style="width: 26%">使用時機</th>
          </tr>
        </thead>
        <tbody>
          ${tableRowsHtml}
        </tbody>
      </table>
    </section>

    <div class="callout">
      <strong>安全防呆原則：</strong>
      隨時可點擊頂部「全局 Kill Switch」二次確認凍結全站對外發送；若串接正式環境，所有私密金鑰（Supabase Secret、LINE Token、Gemini Key）均保留於後端 Make.com，絕不暴露於公開前端。
    </div>
  </main>
</body>
</html>
`;
}
