import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const DIST_LP = path.join(ROOT, 'dist', 'lp');
const SITE_ASSETS = path.join(ROOT, 'site', 'assets');
const TEMPLATES_PATH = path.join(ROOT, 'src', 'data', 'industryTemplates.json');

const templates = JSON.parse(fs.readFileSync(TEMPLATES_PATH, 'utf8'));
const findTemplate = (key) =>
  templates.find((t) => t.key === key) ?? templates.find((t) => t.key === 'general');

/**
 * Safely load ONLY VITE_SITE_URL and VITE_PUBLIC_CONTACT_EMAIL.
 * NEVER reads VITE_ADMIN_EMAILS or any private secret key.
 */
function readPublicEnv() {
  const values = {
    siteUrl: (process.env.VITE_SITE_URL ?? '').trim(),
    publicContactEmail: (process.env.VITE_PUBLIC_CONTACT_EMAIL ?? '').trim(),
  };

  for (const filename of ['.env.production', '.env.local']) {
    const filePath = path.join(ROOT, filename);
    if (!fs.existsSync(filePath)) continue;
    const lines = fs.readFileSync(filePath, 'utf8').split(/\r?\n/);
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eqIdx = trimmed.indexOf('=');
      if (eqIdx <= 0) continue;
      const k = trimmed.slice(0, eqIdx).trim();
      const v = trimmed.slice(eqIdx + 1).trim().replace(/^["']|["']$/g, '');
      if (k === 'VITE_SITE_URL' && !values.siteUrl) values.siteUrl = v;
      if (k === 'VITE_PUBLIC_CONTACT_EMAIL' && !values.publicContactEmail) {
        values.publicContactEmail = v;
      }
    }
  }
  return values;
}

const env = readPublicEnv();
const rawSiteUrl = env.siteUrl.replace(/\/+$/, '');
const isDraftMode =
  !rawSiteUrl ||
  /github\.io|localhost|127\.0\.0\.1/i.test(rawSiteUrl);
const canonicalBase = isDraftMode ? '' : rawSiteUrl;
const publicEmail =
  env.publicContactEmail && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(env.publicContactEmail)
    ? env.publicContactEmail
    : '';

function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function relPrefix(depth) {
  return depth === 0 ? './' : '../'.repeat(depth);
}

function copyAssets() {
  const destAssets = path.join(DIST_LP, 'assets');
  fs.mkdirSync(destAssets, { recursive: true });
  for (const name of ['logo.svg', 'favicon.svg', 'icon-1024.png', 'apple-touch-icon.png']) {
    const src = path.join(SITE_ASSETS, name);
    if (fs.existsSync(src)) {
      fs.copyFileSync(src, path.join(destAssets, name));
    }
  }
}

function buildSharedStyles() {
  return `
    :root { --canvas:#FFFFFF; --surface:#FAFAFA; --surface2:#F4F4F5; --line:#E4E4E7; --line-strong:#D4D4D8; --ink:#09090B; --muted:#52525B; --subtle:#71717A; --ok:#16A34A; --warn:#D97706; --risk:#DC2626; }
    * { box-sizing:border-box; }
    html { font-family:Inter,"Noto Sans TC","PingFang TC",system-ui,sans-serif; background:var(--surface); color:var(--ink); }
    body { margin:0; line-height:1.65; font-size:15px; background:var(--surface); color:var(--ink); }
    .mono { font-family:"JetBrains Mono",ui-monospace,SFMono-Regular,monospace; font-variant-numeric:tabular-nums; }
    .kicker { font-family:"JetBrains Mono",ui-monospace,monospace; font-size:11px; letter-spacing:0.08em; text-transform:uppercase; color:var(--subtle); }
    .grid-bg { background-image:linear-gradient(to right,#E4E4E766 1px,transparent 1px),linear-gradient(to bottom,#E4E4E766 1px,transparent 1px); background-size:40px 40px; }
    header.site-header { position:sticky; top:0; z-index:20; background:rgba(255,255,255,0.96); border-bottom:1px solid var(--line); }
    .container { max-width:1080px; margin:0 auto; padding:0 20px; }
    .header-inner { display:flex; align-items:center; justify-content:space-between; min-height:56px; gap:16px; flex-wrap:wrap; }
    .brand-link { display:inline-flex; align-items:center; gap:8px; text-decoration:none; color:var(--ink); min-height:44px; }
    nav.top-nav { display:flex; align-items:center; gap:14px; flex-wrap:wrap; font-size:13px; }
    nav.top-nav a { color:var(--muted); text-decoration:none; padding:6px 2px; min-height:36px; display:inline-flex; align-items:center; }
    nav.top-nav a:hover, nav.top-nav a[aria-current="page"] { color:var(--ink); font-weight:600; }
    nav.top-nav a.btn-primary { color:#FFFFFF; padding:0 12px; min-height:36px; }
    nav.top-nav a.btn-primary:hover { color:#FFFFFF; background:#27272A; }
    .btn-primary { display:inline-flex; align-items:center; justify-content:center; min-height:44px; padding:0 18px; border-radius:4px; background:#171717; color:#FFFFFF; text-decoration:none; font-size:14px; font-weight:500; border:1px solid #171717; }
    .btn-secondary { display:inline-flex; align-items:center; justify-content:center; min-height:44px; padding:0 18px; border-radius:4px; background:#FFFFFF; color:var(--ink); text-decoration:none; font-size:14px; font-weight:500; border:1px solid var(--line-strong); }
    main { padding:40px 0 64px; }
    h1 { margin:10px 0 14px; font-size:clamp(28px,4.5vw,42px); line-height:1.18; letter-spacing:-0.03em; font-weight:700; color:var(--ink); }
    h2 { margin:36px 0 14px; font-size:22px; line-height:1.3; letter-spacing:-0.02em; font-weight:600; color:var(--ink); border-bottom:1px solid var(--line); padding-bottom:8px; }
    h3 { margin:0 0 6px; font-size:16px; font-weight:600; color:var(--ink); }
    p { margin:0 0 12px; color:var(--muted); }
    .lead { font-size:16px; max-width:680px; color:var(--muted); }
    .card { background:var(--canvas); border:1px solid var(--line); border-radius:4px; padding:20px; }
    .grid-2 { display:grid; grid-template-columns:repeat(2,1fr); gap:16px; }
    .grid-3 { display:grid; grid-template-columns:repeat(3,1fr); gap:16px; }
    .draft-banner { border:1px solid var(--line-strong); background:var(--surface2); border-radius:4px; padding:12px 16px; font-size:13px; color:var(--ink); margin-bottom:24px; }
    .table-wrap { overflow-x:auto; border:1px solid var(--line); border-radius:4px; background:var(--canvas); }
    table { width:100%; border-collapse:collapse; font-size:13.5px; text-align:left; }
    th, td { border-bottom:1px solid var(--line); padding:11px 14px; vertical-align:top; }
    th { background:var(--surface); font-weight:600; color:var(--ink); font-size:12px; }
    tr:last-child td { border-bottom:0; }
    .crumb { font-size:12px; color:var(--subtle); margin-bottom:12px; }
    .crumb a { color:var(--muted); text-decoration:none; }
    footer.site-footer { border-top:1px solid var(--line); background:var(--canvas); padding:28px 0; font-size:13px; color:var(--muted); }
    .footer-links { display:flex; flex-wrap:wrap; gap:16px; margin-bottom:12px; }
    .footer-links a { color:var(--muted); text-decoration:none; }
    .footer-links a:hover { color:var(--ink); text-decoration:underline; }
    .cta-row { display:flex; flex-wrap:wrap; gap:12px; margin-top:22px; }
    .list { margin:0; padding-left:20px; color:var(--muted); }
    .list li { margin-bottom:6px; }
    @media (max-width:760px) {
      .grid-2, .grid-3 { grid-template-columns:1fr; }
      main { padding:28px 0 48px; }
    }
  `;
}

function renderPage({
  relPath,
  depth,
  title,
  description,
  breadcrumbName,
  jsonLdExtra = [],
  bodyHtml,
}) {
  const prefix = relPrefix(depth);
  const robotsMeta = isDraftMode ? 'noindex, nofollow' : 'index, follow';
  const pageUrl = canonicalBase
    ? `${canonicalBase}/lp/${relPath === 'index.html' ? '' : relPath.replace(/index\.html$/, '')}`
    : '';
  const canonicalTag = pageUrl ? `<link rel="canonical" href="${esc(pageUrl)}" />` : '';

  const orgLd = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: 'SalesPilot OS',
    description: '面向台灣中小企業與代理商的 AI 虛擬行銷業務部與雙軌對帳工作台。',
    ...(canonicalBase ? { url: `${canonicalBase}/lp/` } : {}),
  };

  const breadcrumbItems = [
    {
      '@type': 'ListItem',
      position: 1,
      name: '首頁',
      ...(canonicalBase ? { item: `${canonicalBase}/lp/` } : {}),
    },
  ];
  if (relPath !== 'index.html') {
    breadcrumbItems.push({
      '@type': 'ListItem',
      position: 2,
      name: breadcrumbName,
      ...(pageUrl ? { item: pageUrl } : {}),
    });
  }
  const breadcrumbLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: breadcrumbItems,
  };

  const ldScripts = [orgLd, breadcrumbLd, ...jsonLdExtra]
    .map(
      (obj) =>
        `<script type="application/ld+json">${JSON.stringify(obj).replace(/</g, '\\u003c')}</script>`,
    )
    .join('\n  ');

  const demoHref = `${prefix}../#/command`;

  const html = `<!doctype html>
<html lang="zh-Hant">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(description)}" />
  <meta property="og:site_name" content="SalesPilot OS" />
  <meta property="og:title" content="${esc(title)}" />
  <meta name="robots" content="${robotsMeta}" />
  ${canonicalTag}
  <link rel="icon" type="image/svg+xml" href="${prefix}assets/favicon.svg" />
  <link rel="apple-touch-icon" sizes="180x180" href="${prefix}assets/apple-touch-icon.png" />
  <style>${buildSharedStyles()}</style>
  ${ldScripts}
</head>
<body>
  <header class="site-header">
    <div class="container header-inner">
      <a class="brand-link" href="${prefix}index.html" aria-label="SalesPilot OS 首頁">
        <img src="${prefix}assets/logo.svg" alt="SalesPilot OS" width="148" height="32" style="display:block;max-width:100%;height:auto;" />
      </a>
      <nav class="top-nav" aria-label="主導覽">
        <a href="${prefix}pricing/index.html"${relPath.startsWith('pricing') ? ' aria-current="page"' : ''}>方案與導入</a>
        <a href="${prefix}tracking-guide/index.html"${relPath.startsWith('tracking-guide') ? ' aria-current="page"' : ''}>追蹤指南</a>
        <a href="${prefix}compare/index.html"${relPath.startsWith('compare') ? ' aria-current="page"' : ''}>架構比較</a>
        <a href="${prefix}faq/index.html"${relPath.startsWith('faq') ? ' aria-current="page"' : ''}>常見問答</a>
        <a class="btn-primary" href="${demoHref}" style="min-height:36px;padding:0 12px;font-size:13px;">開啟 Demo 工作台</a>
      </nav>
    </div>
  </header>
  <main>
    <div class="container">
      ${
        relPath !== 'index.html'
          ? `<div class="crumb"><a href="${prefix}index.html">首頁</a> / ${esc(breadcrumbName)}</div>`
          : ''
      }
      ${bodyHtml(prefix, demoHref)}
    </div>
  </main>
  <footer class="site-footer">
    <div class="container">
      <div class="footer-links">
        <a href="${prefix}index.html">首頁</a>
        <a href="${prefix}pricing/index.html">方案與導入</a>
        <a href="${prefix}tracking-guide/index.html">追蹤漏損指南</a>
        <a href="${prefix}compare/index.html">架構比較</a>
        <a href="${prefix}for/local-service/index.html">在地服務情境</a>
        <a href="${prefix}for/b2b-consulting/index.html">B2B 顧問情境</a>
        <a href="${prefix}for/ecommerce/index.html">電商零售情境</a>
        <a href="${prefix}faq/index.html">常見問答</a>
        <a href="${prefix}privacy/index.html">隱私權草稿</a>
        <a href="${prefix}terms/index.html">服務條款草稿</a>
      </div>
      <div class="mono" style="font-size:11px;color:var(--subtle);">
        SalesPilot OS · ${isDraftMode ? 'DRAFT_NOINDEX（尚未綁定正式自訂網域）' : 'PUBLIC'} · 所有數值皆以真實紀錄為準
      </div>
    </div>
  </footer>
</body>
</html>
`;

  const outPath = path.join(DIST_LP, relPath);
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, html, 'utf8');
}

const localTpl = findTemplate('local_service');
const b2bTpl = findTemplate('b2b');
const ecomTpl = findTemplate('ecommerce');

const faqPairs = [
  {
    q: '系統會自動花錢投廣告或改預算嗎？',
    a: '不會。所有加減碼與暫停動作預設維持 PAUSED，必須由真人至廣告後台確認後執行。',
  },
  {
    q: '上傳 Meta 或 Google CSV 會不會外洩客戶個資？',
    a: 'CSV 僅在您的瀏覽器端解析與清洗，不會把原始檔案或任何客戶電話、姓名傳送到雲端。',
  },
  {
    q: '還沒有成交數據時，系統會顯示假分數嗎？',
    a: '不會。客單價設為 0 時顯示「尚未設定」，追蹤檢核覆蓋率低於 50% 時不計算假總分。',
  },
  {
    q: '目前如何聯繫或預約試跑？',
    a: publicEmail
      ? `請透過公開聯絡信箱 ${publicEmail} 與我們聯繫討論導入範圍。`
      : '公開聯絡窗口待設定，請先透過 Demo 工作台檢視操作流程。',
  },
];

const pages = [
  {
    relPath: 'index.html',
    depth: 0,
    title: 'SalesPilot OS｜看清廣告實收落差與自動化接待的工作台',
    description: '把企業大腦、LINE 人工審批、三切角文案與雙軌對帳戰報集中在同一個可稽核的工作台，零假數據、花錢動作維持 PAUSED。',
    breadcrumbName: '首頁',
    jsonLdExtra: [
      {
        '@context': 'https://schema.org',
        '@type': 'SoftwareApplication',
        name: 'SalesPilot OS',
        applicationCategory: 'BusinessApplication',
        operatingSystem: 'Web',
        description: '結合企業大腦、人工審批、廣告三切角生成與雙軌對帳戰報的行銷業務工作台。',
      },
    ],
    bodyHtml: (prefix, demoHref) => `
      <section class="card grid-bg" style="padding:36px 28px;">
        <div class="kicker">SALESPILOT OS · FOUR COMMERCIAL PILLARS</div>
        <h1>別再把平台歸因數字當成真實入帳</h1>
        <p class="lead">SalesPilot OS 把企業定位、LINE 人工審批、三切角廣告文案與雙軌對帳戰報整進同一套工作台，不灌水、不自動亂花預算。</p>
        <div class="cta-row">
          <a class="btn-primary" href="${demoHref}">立即開啟 Demo 工作台</a>
          <a class="btn-secondary" href="${prefix}compare/index.html">看架構比較</a>
        </div>
      </section>
      <h2>四大核心支柱</h2>
      <div class="grid-2">
        <article class="card"><div class="kicker">PILLAR 00</div><h3>企業大腦</h3><p>集中管理定位、報價原則、單位經濟、11 產業禁語包與對外品牌視覺套件。</p></article>
        <article class="card"><div class="kicker">PILLAR 01</div><h3>業務指揮台</h3><p>集中審批 LINE 回覆草稿、標記高意圖潛客、回寫實際成交金額與 48 小時防漏接提醒。</p></article>
        <article class="card"><div class="kicker">PILLAR 02</div><h3>廣告彈藥庫</h3><p>產出 3 組結構不同的文案切角，即時檢查法規禁語與品牌避免用詞。</p></article>
        <article class="card"><div class="kicker">PILLAR 03</div><h3>真實戰報</h3><p>瀏覽器端清洗 Meta／Google CSV，對照 CRM 已成交金額並輸出 A4 月報。</p></article>
      </div>
      <h2>常見情境入口</h2>
      <div class="grid-3">
        <a class="card" href="${prefix}for/local-service/index.html" style="text-decoration:none;color:inherit;"><h3>在地實體服務</h3><p>${esc(localTpl.primaryConversionGoal)}</p></a>
        <a class="card" href="${prefix}for/b2b-consulting/index.html" style="text-decoration:none;color:inherit;"><h3>B2B 顧問服務</h3><p>${esc(b2bTpl.primaryConversionGoal)}</p></a>
        <a class="card" href="${prefix}for/ecommerce/index.html" style="text-decoration:none;color:inherit;"><h3>電商零售</h3><p>${esc(ecomTpl.primaryConversionGoal)}</p></a>
      </div>
    `,
  },
  {
    relPath: 'pricing/index.html',
    depth: 1,
    title: '方案與導入階段｜SalesPilot OS',
    description: '分階段導入說明（Phase 1–3），早期試跑洽談中，不標註虛構定價。',
    breadcrumbName: '方案與導入',
    bodyHtml: (prefix, demoHref) => `
      <div class="kicker">PRICING &amp; ROLLOUT</div>
      <h1>分階段導入，先驗收基礎再擴大</h1>
      <p class="lead">目前處於早期試跑洽談階段，實際費用依租戶數量與自動化需求客製評估，以下為各階段交付範圍。</p>
      <div class="grid-3" style="margin-top:24px;">
        <article class="card"><div class="kicker">PHASE 1</div><h3>生存收單與防呆</h3><ul class="list"><li>企業大腦建檔與禁語黑名單</li><li>業務指揮台人工審批與成交回寫</li><li>48 小時未跟進警報折疊匣</li></ul></article>
        <article class="card"><div class="kicker">PHASE 2</div><h3>素材多樣性與對帳</h3><ul class="list"><li>3 切角廣告文案與 UTM 尾綴</li><li>CSV 3 關衛生安檢與雙軌對帳尺</li><li>Brand Kit 對外交付與 A4 月報</li></ul></article>
        <article class="card"><div class="kicker">PHASE 3</div><h3>多租戶量產擴充</h3><ul class="list"><li>RLS 嚴格隔離與管理員開通精靈</li><li>離線轉換欄位預留（gclid / fbclid）</li><li>正式自訂網域公開頁面索引</li></ul></article>
      </div>
      <div class="cta-row">
        <a class="btn-primary" href="${demoHref}">先試用公開 Demo</a>
        <a class="btn-secondary" href="${prefix}faq/index.html">查看常見問答</a>
      </div>
    `,
  },
  {
    relPath: 'tracking-guide/index.html',
    depth: 1,
    title: '追蹤漏損與省費原理指南｜SalesPilot OS',
    description: '說明前端追蹤常見 30%–40% 訊號流失風險（行業參考基準），以及 LINE Reply 與 Push 計費差異。',
    breadcrumbName: '追蹤漏損指南',
    bodyHtml: () => `
      <div class="kicker">TRACKING GUIDE</div>
      <h1>先補齊追蹤訊號，再談放大廣告預算</h1>
      <p class="lead">結論：只依賴瀏覽器前端像素時，業界常見約 30%–40% 轉換訊號流失區間（此為行業參考基準，非單一帳號實測值）。</p>
      <h2>8 項追蹤與歸因核對重點</h2>
      <ul class="list">
        <li>GA4 Data-Driven 歸因模型與 Consent Mode V2 同意模式</li>
        <li>Meta 事件配對品質（EMQ）與 Server/Client 去重率（Dedup）</li>
        <li>伺服器端事件覆蓋比、離線轉換回傳延遲與每週受眾名單更新</li>
      </ul>
      <h2>LINE Reply 與 Push 的計費差異</h2>
      <p>利用客戶主動傳訊當下的免費 Reply 視窗回覆基礎問題，能保留計費 Push 額度給真正需要的後續追蹤與重要通知。</p>
    `,
  },
  {
    relPath: 'compare/index.html',
    depth: 1,
    title: '架構比較：雙軌帳本 vs 試算表 vs 傳統代操｜SalesPilot OS',
    description: '誠實比較三種對帳與行銷協作方式的適用情境與限制。',
    breadcrumbName: '架構比較',
    bodyHtml: () => `
      <div class="kicker">ARCHITECTURE COMPARE</div>
      <h1>誠實比較：什麼情況其實不需要這套系統</h1>
      <div class="table-wrap" style="margin-top:20px;">
        <table>
          <thead>
            <tr><th>比較面向</th><th>雙軌帳本（SalesPilot OS）</th><th>試算表人工對帳</th><th>傳統純代操月報</th></tr>
          </thead>
          <tbody>
            <tr><td>平台 vs 實收口徑</td><td>分列 CSV 與 CRM won 並標示落差</td><td>依賴人工複製貼上，易漏算或重複加總</td><td>常僅呈現平台 ROAS，未必對接實收</td></tr>
            <tr><td>資料衛生檢查</td><td>自動剔除總計列、暫停列與 SHA-256 去重</td><td>需手動檢查標題列與幣別</td><td>視窗口經驗而定</td></tr>
            <tr><td>台灣法規禁語</td><td>發稿與回覆前即時掃描</td><td>無自動攔截</td><td>仰賴人員逐篇校對</td></tr>
            <tr><td>適合對象</td><td>已有穩定進線與廣告花費、重視實收的團隊</td><td>每月進線少於 20 筆的早期測試團隊</td><td>無內部審批時間、完全外包的企業</td></tr>
          </tbody>
        </table>
      </div>
      <h2>什麼情況選試算表或傳統代操即可</h2>
      <p>若您每月只有少數零星詢價且尚未固定投廣，用免費試算表即可；若希望完全不參與審批與成交狀態回寫，傳統全委外窗口會更省心。</p>
    `,
  },
  {
    relPath: 'for/local-service/index.html',
    depth: 2,
    title: '在地實體服務情境｜SalesPilot OS',
    description: `${localTpl.primaryConversionGoal}；說明在地預約流程、透明價目與合規提醒。`,
    breadcrumbName: '在地實體服務',
    bodyHtml: (_prefix, demoHref) => `
      <div class="kicker">FOR LOCAL SERVICE</div>
      <h1>在地實體服務：把預約詢問留在 2 分鐘內</h1>
      <p class="lead">主力轉換目標：${esc(localTpl.primaryConversionGoal)}。重點在於交通距離、透明價目與即時確認空檔，避免客人等不到回覆而轉問下一家。</p>
      <div class="grid-2" style="margin-top:20px;">
        <div class="card"><h3>業務交接原則</h3><p>${esc(localTpl.handoffSlaNote)}</p></div>
        <div class="card"><h3>文案切角重心</h3><p>${esc(localTpl.angleFocusHint)}</p></div>
      </div>
      <div class="card" style="margin-top:16px;"><h3>推薦禁語保護</h3><p>${esc(localTpl.forbiddenWords.join('、'))}</p></div>
      <div class="cta-row"><a class="btn-primary" href="${demoHref}">開啟 Demo 體驗</a></div>
    `,
  },
  {
    relPath: 'for/b2b-consulting/index.html',
    depth: 2,
    title: 'B2B 顧問／專業服務情境｜SalesPilot OS',
    description: `${b2bTpl.primaryConversionGoal}；針對長成交週期提供歸因延遲保護與報價交接紅線。`,
    breadcrumbName: 'B2B 顧問服務',
    bodyHtml: (_prefix, demoHref) => `
      <div class="kicker">FOR B2B CONSULTING</div>
      <h1>B2B 顧問服務：避免誤殺長週期成交的廣告</h1>
      <p class="lead">B2B 專案常需數週評估，系統預設依設定之成交天數啟動歸因延遲保護（建議初值 ${b2bTpl.suggestedSalesCycleDays} 天，非實測業績），避免報表結束隔天就急著停損。</p>
      <div class="grid-2" style="margin-top:20px;">
        <div class="card"><h3>業務交接原則</h3><p>${esc(b2bTpl.handoffSlaNote)}</p></div>
        <div class="card"><h3>文案切角重心</h3><p>${esc(b2bTpl.angleFocusHint)}</p></div>
      </div>
      <div class="cta-row"><a class="btn-primary" href="${demoHref}">開啟 Demo 體驗</a></div>
    `,
  },
  {
    relPath: 'for/ecommerce/index.html',
    depth: 2,
    title: '電商零售情境｜SalesPilot OS',
    description: `${ecomTpl.primaryConversionGoal}；結合毛利保本 ROAS 與素材疲乏偵測。`,
    breadcrumbName: '電商零售',
    bodyHtml: (_prefix, demoHref) => `
      <div class="kicker">FOR ECOMMERCE</div>
      <h1>電商零售：盯緊毛利保本線與素材疲乏訊號</h1>
      <p class="lead">高 ROAS 但低毛利仍可能虧錢。匯入 CSV 後可依實際填寫的毛利率檢視保本門檻，並在頻率過高或 CTR 下滑逾 20% 時提早備妥新切角。</p>
      <div class="grid-2" style="margin-top:20px;">
        <div class="card"><h3>業務交接原則</h3><p>${esc(ecomTpl.handoffSlaNote)}</p></div>
        <div class="card"><h3>文案切角重心</h3><p>${esc(ecomTpl.angleFocusHint)}</p></div>
      </div>
      <div class="cta-row"><a class="btn-primary" href="${demoHref}">開啟 Demo 體驗</a></div>
    `,
  },
  {
    relPath: 'faq/index.html',
    depth: 1,
    title: '常見問答與聯絡窗口｜SalesPilot OS',
    description: '解答自動投放安全、CSV 隱私邊界、假數據防呆與聯絡方式。',
    breadcrumbName: '常見問答',
    jsonLdExtra: [
      {
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: faqPairs.map((pair) => ({
          '@type': 'Question',
          name: pair.q,
          acceptedAnswer: { '@type': 'Answer', text: pair.a },
        })),
      },
    ],
    bodyHtml: () => `
      <div class="kicker">FAQ &amp; CONTACT</div>
      <h1>常見問答與公開聯絡窗口</h1>
      <div class="grid-2" style="margin-top:20px;">
        ${faqPairs
          .map(
            (p) =>
              `<article class="card"><h3>${esc(p.q)}</h3><p>${esc(p.a)}</p></article>`,
          )
          .join('')}
      </div>
      <div class="card" style="margin-top:20px;">
        <h3>公開聯絡窗口</h3>
        <p>${
          publicEmail
            ? `Email：<span class="mono">${esc(publicEmail)}</span>`
            : '公開聯絡窗口待設定（正式商轉前於建置環境設定 VITE_PUBLIC_CONTACT_EMAIL 後顯示）。'
        }</p>
      </div>
    `,
  },
  {
    relPath: 'privacy/index.html',
    depth: 1,
    title: '隱私權政策（範本草稿）｜SalesPilot OS',
    description: 'SalesPilot OS 隱私權政策範本草稿，正式商轉前須經法務確認。',
    breadcrumbName: '隱私權政策',
    bodyHtml: () => `
      <div class="draft-banner"><strong>範本草稿</strong> — 正式商轉前請填入公司法定名稱、統一編號與聯絡窗口，並經法務確認。</div>
      <h1>隱私權政策（草稿）</h1>
      <h2>一、資料處理邊界</h2>
      <p>廣告報表 CSV 僅於使用者瀏覽器端解析與清洗，不會將原始檔案或任何客戶個人識別資訊上傳至雲端快照表。</p>
      <h2>二、多租戶存取隔離</h2>
      <p>雲端營運資料採 Row-Level Security（RLS）隔離，僅限經授權且已登入的租戶成員讀寫該企業所屬資料。</p>
    `,
  },
  {
    relPath: 'terms/index.html',
    depth: 1,
    title: '服務條款（範本草稿）｜SalesPilot OS',
    description: 'SalesPilot OS 服務條款範本草稿，正式商轉前須經法務確認。',
    breadcrumbName: '服務條款',
    bodyHtml: () => `
      <div class="draft-banner"><strong>範本草稿</strong> — 正式商轉前請填入公司法定資料、計費與爭議條款，並經法務確認。</div>
      <h1>服務條款（草稿）</h1>
      <h2>一、服務性質與人工責任</h2>
      <p>本系統提供資料彙整、文案草稿、合規掃描與診斷輔助；所有對外訊息發送、廣告預算調整與停損決定皆須由使用者人工確認並負責。</p>
      <h2>二、法規遵循</h2>
      <p>系統內建之台灣廣告禁語字典僅作風險提醒輔助，不構成正式法律意見。</p>
    `,
  },
];

fs.mkdirSync(DIST_LP, { recursive: true });
copyAssets();
for (const page of pages) {
  renderPage(page);
}

if (isDraftMode) {
  fs.writeFileSync(
    path.join(DIST_LP, 'robots.txt'),
    'User-agent: *\nDisallow: /\n',
    'utf8',
  );
  const sitemapPath = path.join(DIST_LP, 'sitemap.xml');
  if (fs.existsSync(sitemapPath)) fs.unlinkSync(sitemapPath);
  console.log(`MODE: DRAFT_NOINDEX | Built ${pages.length} static pages into dist/lp/ (robots Disallow: /, no sitemap.xml)`);
} else {
  fs.writeFileSync(
    path.join(DIST_LP, 'robots.txt'),
    `User-agent: *\nDisallow: /app/\nDisallow: /admin/\nSitemap: ${canonicalBase}/lp/sitemap.xml\n`,
    'utf8',
  );
  const urls = pages
    .map((p) => {
      const sub = p.relPath === 'index.html' ? '' : p.relPath.replace(/index\.html$/, '');
      return `  <url><loc>${esc(`${canonicalBase}/lp/${sub}`)}</loc></url>`;
    })
    .join('\n');
  fs.writeFileSync(
    path.join(DIST_LP, 'sitemap.xml'),
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`,
    'utf8',
  );
  console.log(`MODE: PUBLIC_INDEX | Built ${pages.length} static pages + sitemap.xml into dist/lp/`);
}
