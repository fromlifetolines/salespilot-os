import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const DIST_LP = path.join(ROOT, 'dist', 'lp');
const SITE_ASSETS = path.join(ROOT, 'site', 'assets');
const CAPTURES_SRC_DIR = path.join(SITE_ASSETS, 'captures');
const CAPTURES_DEST_DIR = path.join(DIST_LP, 'assets', 'captures');
const TEMPLATES_PATH = path.join(ROOT, 'src', 'data', 'industryTemplates.json');

const templates = JSON.parse(fs.readFileSync(TEMPLATES_PATH, 'utf8'));
const findTemplate = (key) =>
  templates.find((t) => t.key === key) ?? templates.find((t) => t.key === 'general');

/**
 * Loads build-time configuration from process.env (taking precedence) and .env files.
 * VITE_ADMIN_EMAILS is read ONLY in memory for collision checking against
 * VITE_PUBLIC_CONTACT_EMAIL and is NEVER written into any public HTML output.
 */
function readEnvConfig() {
  const keys = [
    'VITE_SITE_URL',
    'LP_INDEXABLE',
    'VITE_PUBLIC_CONTACT_EMAIL',
    'VITE_ADMIN_EMAILS',
    'ALLOW_SHARED_CONTACT_EMAIL',
  ];
  const values = Object.fromEntries(keys.map((k) => [k, (process.env[k] ?? '').trim()]));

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
      if (k in values && !values[k]) values[k] = v;
    }
  }
  return values;
}

function isIpAddress(hostname) {
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(hostname)) return true;
  if (hostname.includes(':')) return true; // IPv6 (with or without brackets)
  return false;
}

/**
 * Strict production site URL validation for the dual indexing gate.
 */
function validateProductionSiteUrl(raw) {
  const trimmed = String(raw ?? '').trim();
  if (!trimmed) {
    return { ok: false, reason: '未設定 VITE_SITE_URL' };
  }
  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false, reason: `VITE_SITE_URL 格式不合法：${trimmed}` };
  }
  if (parsed.protocol !== 'https:') {
    return { ok: false, reason: 'VITE_SITE_URL 必須使用 https:// 協定' };
  }
  if (parsed.username || parsed.password) {
    return { ok: false, reason: 'VITE_SITE_URL 不可包含帳號或密碼' };
  }
  if (parsed.search || parsed.hash) {
    return { ok: false, reason: 'VITE_SITE_URL 不可包含 query 或 hash 參數' };
  }
  const host = parsed.hostname.toLowerCase();
  if (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '[::1]' ||
    isIpAddress(host) ||
    host.endsWith('.github.io') ||
    host === 'github.io' ||
    host.endsWith('.pages.dev') ||
    host === 'pages.dev' ||
    host === 'example.com' ||
    host.endsWith('.example.com') ||
    host.endsWith('.local')
  ) {
    return { ok: false, reason: `hostname (${host}) 屬於預覽、測試或非正式網域` };
  }

  const normalizedPath = parsed.pathname.replace(/\/+$/, '');
  return {
    ok: true,
    origin: parsed.origin,
    baseUrl: `${parsed.origin}${normalizedPath}`,
  };
}

function resolvePublicContactEmail(rawPublic, rawAdmins, allowSharedFlag) {
  const candidate = String(rawPublic ?? '').trim();
  if (!candidate || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(candidate)) {
    return '';
  }
  const normalizedCandidate = candidate.toLowerCase();
  const adminSet = new Set(
    String(rawAdmins ?? '')
      .split(',')
      .map((item) => item.trim().toLowerCase())
      .filter(Boolean),
  );
  const allowShared = String(allowSharedFlag ?? '').trim() === 'true';
  if (adminSet.has(normalizedCandidate) && !allowShared) {
    console.warn(
      '[build-lp] WARN: VITE_PUBLIC_CONTACT_EMAIL 與 VITE_ADMIN_EMAILS 相同且未設 ALLOW_SHARED_CONTACT_EMAIL=true，已拒絕輸出至公開 HTML。',
    );
    return '';
  }
  return candidate;
}

const env = readEnvConfig();
const requestedIndexable = env.LP_INDEXABLE === 'true';
const urlCheck = validateProductionSiteUrl(env.VITE_SITE_URL);

let isIndexable = false;
let canonicalBase = '';
if (requestedIndexable && urlCheck.ok) {
  isIndexable = true;
  canonicalBase = urlCheck.baseUrl;
} else if (requestedIndexable && !urlCheck.ok) {
  console.warn(
    `[build-lp] WARN: 已設定 LP_INDEXABLE=true，但網域驗證未通過（${urlCheck.reason}）。已安全降級為 DRAFT_NOINDEX（noindex, nofollow、Disallow: /、不產生 sitemap.xml）。`,
  );
} else if (!requestedIndexable && urlCheck.ok) {
  console.info(
    '[build-lp] INFO: VITE_SITE_URL 通過檢查，但未設 LP_INDEXABLE=true；維持 DRAFT_NOINDEX 安全模式。',
  );
}

const publicEmail = resolvePublicContactEmail(
  env.VITE_PUBLIC_CONTACT_EMAIL,
  env.VITE_ADMIN_EMAILS,
  env.ALLOW_SHARED_CONTACT_EMAIL,
);

const hasOgCover = fs.existsSync(path.join(SITE_ASSETS, 'og-cover.png'));

const CAPTURE_SLOTS = {
  hero: { file: 'hero-demo.webp', title: '工作台總覽（企業大腦・審批・戰報）', eager: true },
  brain: { file: 'brain-positioning.webp', title: '0. 企業大腦：定位與禁用字詞清單', eager: false },
  command: { file: 'command-approval.webp', title: '1. 業務指揮台：人工把關回覆流程', eager: false },
  ads: { file: 'ad-compliance.webp', title: '2. 廣告彈藥庫：3 種切入點文案與合規提醒', eager: false },
  reconcile: { file: 'dual-reconcile.webp', title: '3. 真實戰報：廣告帳與實際入帳分開對照', eager: false },
  tracking: { file: 'tracking-health.webp', title: '3. 真實戰報：公開追蹤碼與健康檢查', eager: false },
};

function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeJsonLd(obj) {
  return `<script type="application/ld+json">${JSON.stringify(obj).replace(/</g, '\\u003c')}</script>`;
}

function relPrefix(depth) {
  return depth === 0 ? './' : '../'.repeat(depth);
}

function cleanAndCopyAssets() {
  fs.rmSync(DIST_LP, { recursive: true, force: true });
  const destAssets = path.join(DIST_LP, 'assets');
  fs.mkdirSync(destAssets, { recursive: true });
  for (const name of [
    'logo.svg',
    'favicon.svg',
    'icon-1024.png',
    'apple-touch-icon.png',
    'og-cover.png',
  ]) {
    const src = path.join(SITE_ASSETS, name);
    if (fs.existsSync(src)) {
      fs.copyFileSync(src, path.join(destAssets, name));
    }
  }

  for (const slot of Object.values(CAPTURE_SLOTS)) {
    const srcFile = path.join(CAPTURES_SRC_DIR, slot.file);
    if (fs.existsSync(srcFile)) {
      fs.mkdirSync(CAPTURES_DEST_DIR, { recursive: true });
      fs.copyFileSync(srcFile, path.join(CAPTURES_DEST_DIR, slot.file));
    }
  }
}

function renderCaptureSlot(slotKey, prefix) {
  const slot = CAPTURE_SLOTS[slotKey];
  if (!slot) return '';
  const srcFile = path.join(CAPTURES_SRC_DIR, slot.file);
  if (fs.existsSync(srcFile)) {
    const loadingAttr = slot.eager
      ? ' loading="eager" fetchpriority="high"'
      : ' loading="lazy" decoding="async"';
    return `
      <figure class="capture-frame">
        <button type="button" class="shot-trigger" aria-haspopup="dialog" aria-label="放大檢視：${esc(slot.title)}">
          <img src="${prefix}assets/captures/${esc(slot.file)}" alt="${esc(slot.title)}" width="1920" height="1080"${loadingAttr} />
        </button>
        <figcaption class="capture-caption">
          <span>${esc(slot.title)}</span>
          <span class="capture-zoom-hint">點擊放大檢視</span>
        </figcaption>
      </figure>`;
  }
  return `
    <div class="capture-placeholder" role="region" aria-label="${esc(slot.title)}（待放入真實截圖）">
      <div class="capture-placeholder-inner">
        <span class="mono capture-spec">1920 × 1080 · 待放入已遮罩真實 DEMO 截圖</span>
        <span class="capture-title">${esc(slot.title)}</span>
      </div>
    </div>`;
}

function buildSharedStyles() {
  return `
    :root { --canvas:#FFFFFF; --surface:#FAFAFA; --surface2:#F4F4F5; --line:#E4E4E7; --line-strong:#D4D4D8; --ink:#09090B; --muted:#52525B; --subtle:#71717A; --ok:#16A34A; --warn:#D97706; --risk:#DC2626; }
    * { box-sizing:border-box; }
    html { font-family:Inter,"Noto Sans TC","PingFang TC",system-ui,sans-serif; background:var(--surface); color:var(--ink); scrollbar-gutter:stable; }
    html:has(dialog[open]) { overflow:hidden; }
    body { margin:0; line-height:1.65; font-size:15px; background:var(--surface); color:var(--ink); }
    a:focus-visible, button:focus-visible, summary:focus-visible { outline:2px solid var(--ink); outline-offset:2px; border-radius:4px; }
    .mono { font-family:"JetBrains Mono",ui-monospace,SFMono-Regular,monospace; font-variant-numeric:tabular-nums; }
    .kicker { font-family:"JetBrains Mono",ui-monospace,monospace; font-size:11px; letter-spacing:0.08em; text-transform:uppercase; color:var(--subtle); }
    .grid-bg { background-image:linear-gradient(to right,#E4E4E766 1px,transparent 1px),linear-gradient(to bottom,#E4E4E766 1px,transparent 1px); background-size:40px 40px; }
    header.site-header { position:sticky; top:0; z-index:20; background:#FFFFFF; border-bottom:1px solid var(--line); }
    .container { max-width:1080px; margin:0 auto; padding:0 20px; }
    .header-inner { display:flex; align-items:center; justify-content:space-between; min-height:56px; gap:16px; position:relative; }
    .brand-link { display:inline-flex; align-items:center; gap:8px; text-decoration:none; color:var(--ink); min-height:44px; flex-shrink:0; }
    nav.top-nav { display:flex; align-items:center; gap:16px; font-size:13px; }
    nav.top-nav a { color:var(--muted); text-decoration:none; padding:6px 4px; min-height:36px; display:inline-flex; align-items:center; white-space:nowrap; }
    nav.top-nav a[aria-current="page"] { color:var(--ink); font-weight:600; }
    nav.top-nav a.btn-primary { color:#FFFFFF; padding:0 14px; min-height:38px; }
    details.mobile-nav { display:none; }
    .mobile-toggle { list-style:none; display:inline-flex; align-items:center; justify-content:center; gap:6px; min-width:44px; min-height:44px; padding:0 12px; border:1px solid var(--line-strong); border-radius:4px; background:var(--canvas); color:var(--ink); font-size:13px; font-weight:500; cursor:pointer; }
    .mobile-toggle::-webkit-details-marker { display:none; }
    .mobile-panel { position:absolute; right:20px; left:20px; top:56px; background:var(--canvas); border:1px solid var(--line-strong); border-radius:4px; padding:8px; display:flex; flex-direction:column; gap:4px; }
    .mobile-panel a { display:flex; align-items:center; min-height:44px; padding:0 12px; color:var(--ink); text-decoration:none; font-size:14px; border-radius:4px; }
    .mobile-panel a[aria-current="page"] { background:var(--surface2); font-weight:600; }
    .mobile-panel a.btn-primary { color:#FFFFFF; justify-content:center; margin-top:4px; }
    .btn-primary { display:inline-flex; align-items:center; justify-content:center; min-height:44px; padding:0 18px; border-radius:4px; background:#171717; color:#FFFFFF; text-decoration:none; font-size:14px; font-weight:500; border:1px solid #171717; transition:background-color 140ms ease, transform 140ms ease; }
    .btn-secondary { display:inline-flex; align-items:center; justify-content:center; min-height:44px; padding:0 18px; border-radius:4px; background:#FFFFFF; color:var(--ink); text-decoration:none; font-size:14px; font-weight:500; border:1px solid var(--line-strong); transition:background-color 140ms ease, transform 140ms ease; }
    .btn-primary:active, .btn-secondary:active { transform:scale(0.98); }
    @media (hover: hover) {
      nav.top-nav a:hover { color:var(--ink); }
      .btn-primary:hover, nav.top-nav a.btn-primary:hover { background:#27272A; color:#FFFFFF; }
      .btn-secondary:hover { background:var(--surface2); }
      .mobile-panel a:hover { background:var(--surface2); }
      .mobile-panel a.btn-primary:hover { background:#27272A; color:#FFFFFF; }
      .footer-links a:hover { color:var(--ink); text-decoration:underline; }
      .card-link:hover { border-color:var(--line-strong); }
    }
    @media (prefers-reduced-motion: reduce) {
      .btn-primary, .btn-secondary { transition:none; }
      .btn-primary:active, .btn-secondary:active { transform:none; }
    }
    main { padding:40px 0 64px; }
    h1 { margin:10px 0 14px; font-size:clamp(26px,4.2vw,40px); line-height:1.2; letter-spacing:-0.025em; font-weight:700; color:var(--ink); }
    h2 { margin:36px 0 14px; font-size:21px; line-height:1.3; letter-spacing:-0.02em; font-weight:600; color:var(--ink); border-bottom:1px solid var(--line); padding-bottom:8px; }
    h3 { margin:0 0 6px; font-size:16px; font-weight:600; color:var(--ink); }
    p { margin:0 0 12px; color:var(--muted); }
    .lead { font-size:16px; max-width:720px; color:var(--muted); }
    .card { background:var(--canvas); border:1px solid var(--line); border-radius:4px; padding:20px; }
    .card-link { text-decoration:none; color:inherit; display:block; }
    .grid-2 { display:grid; grid-template-columns:repeat(2,1fr); gap:16px; }
    .grid-3 { display:grid; grid-template-columns:repeat(3,1fr); gap:16px; }
    .draft-banner { border:1px solid var(--line-strong); background:var(--surface2); border-radius:4px; padding:12px 16px; font-size:13px; color:var(--ink); margin-bottom:24px; }
    .honest-note { border:1px solid var(--line); background:var(--canvas); border-radius:4px; padding:14px 16px; font-size:13px; color:var(--muted); margin-top:20px; }
    .capture-frame { margin:20px 0 0; border:1px solid var(--line); border-radius:4px; background:var(--canvas); overflow:hidden; }
    .shot-trigger { display:block; width:100%; padding:0; margin:0; border:0; background:transparent; cursor:zoom-in; text-align:left; border-radius:0; }
    .shot-trigger:focus-visible { outline:2px solid var(--ink); outline-offset:-2px; border-radius:0; }
    .capture-frame img { display:block; width:100%; height:auto; aspect-ratio:16 / 9; object-fit:contain; background:var(--surface); }
    .capture-caption { padding:10px 14px; border-top:1px solid var(--line); font-size:12px; color:var(--muted); display:flex; align-items:center; justify-content:space-between; gap:12px; flex-wrap:wrap; }
    .capture-zoom-hint { font-size:11px; color:var(--subtle); white-space:nowrap; }
    dialog.lightbox-dialog { width:100vw; height:100dvh; max-width:none; max-height:none; padding:24px; margin:0; border:0; background:transparent; overscroll-behavior:contain; overflow:hidden; }
    dialog.lightbox-dialog[open] { display:flex; align-items:center; justify-content:center; animation:lbFadeIn 180ms cubic-bezier(0.22,1,0.36,1) both; }
    dialog.lightbox-dialog::backdrop { background:rgba(9,9,11,0.86); }
    .lightbox-frame { width:min(1480px, 100%); max-height:100%; display:flex; flex-direction:column; background:#171717; border:1px solid rgba(255,255,255,0.12); border-radius:6px; overflow:hidden; color:#FAFAFA; animation:lbScaleIn 180ms cubic-bezier(0.22,1,0.36,1) both; }
    .lightbox-bar { display:flex; align-items:center; justify-content:space-between; gap:12px; padding:10px 14px; border-bottom:1px solid rgba(255,255,255,0.12); flex-wrap:wrap; }
    .lightbox-meta { min-width:0; display:flex; flex-direction:column; gap:2px; }
    .lightbox-title { font-size:13px; font-weight:600; color:#FFFFFF; }
    .lightbox-sub { display:flex; align-items:center; gap:8px; flex-wrap:wrap; font-size:11px; color:#A1A1AA; }
    .lightbox-badge { font-family:ui-monospace,SFMono-Regular,Menlo,monospace; font-variant-numeric:tabular-nums; font-size:11px; color:#D4D4D8; border:1px solid rgba(255,255,255,0.18); padding:1px 6px; border-radius:3px; }
    .lightbox-actions { display:flex; align-items:center; gap:8px; flex-shrink:0; }
    .lb-btn { display:inline-flex; align-items:center; justify-content:center; gap:6px; min-width:44px; min-height:44px; padding:0 12px; border:1px solid rgba(255,255,255,0.18); border-radius:4px; background:rgba(255,255,255,0.06); color:#FFFFFF; font-size:12px; font-weight:500; cursor:pointer; white-space:nowrap; font-family:inherit; }
    .lb-btn:focus-visible { outline:2px solid #FFFFFF; outline-offset:2px; }
    .lb-btn[aria-pressed="true"] { background:#FFFFFF; color:#09090B; border-color:#FFFFFF; }
    .lb-kbd { font-family:ui-monospace,SFMono-Regular,Menlo,monospace; font-size:10px; padding:1px 5px; border:1px solid rgba(255,255,255,0.22); border-radius:3px; color:#D4D4D8; }
    .lightbox-stage { flex:1; min-height:0; overflow:auto; display:flex; align-items:center; justify-content:center; padding:12px; background:#171717; overscroll-behavior:contain; color-scheme:dark; }
    .lightbox-stage img { display:block; max-width:100%; max-height:calc(100dvh - 170px); width:auto; height:auto; object-fit:contain; }
    .lightbox-stage[data-zoom="actual"] { align-items:flex-start; justify-content:flex-start; }
    .lightbox-stage[data-zoom="actual"] img { width:1920px; height:1080px; max-width:none; max-height:none; }
    @keyframes lbFadeIn { from { opacity:0; } to { opacity:1; } }
    @keyframes lbScaleIn { from { opacity:0; transform:scale(0.985); } to { opacity:1; transform:scale(1); } }
    @media (hover: hover) {
      .lb-btn:hover { background:rgba(255,255,255,0.14); }
      .lb-btn[aria-pressed="true"]:hover { background:#E4E4E7; color:#09090B; }
      .shot-trigger:hover { opacity:0.96; }
    }
    @media (prefers-reduced-motion: reduce) {
      dialog.lightbox-dialog[open], .lightbox-frame { animation:none !important; }
    }
    @media (max-width:767px) {
      dialog.lightbox-dialog { padding:10px; }
      .lightbox-stage { padding:8px; }
      .lb-kbd { display:none; }
    }
    .capture-placeholder { margin-top:20px; border:1px dashed var(--line-strong); border-radius:4px; background:var(--surface); aspect-ratio:16 / 9; display:flex; align-items:center; justify-content:center; padding:20px; }
    .capture-placeholder-inner { text-align:center; display:flex; flex-direction:column; gap:6px; }
    .capture-spec { font-size:11px; color:var(--subtle); letter-spacing:0.06em; text-transform:uppercase; }
    .capture-title { font-size:14px; font-weight:600; color:var(--ink); }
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
    .cta-row { display:flex; flex-wrap:wrap; gap:12px; margin-top:22px; }
    .list { margin:0; padding-left:20px; color:var(--muted); }
    .list li { margin-bottom:6px; }
    @media (max-width:767px) {
      nav.top-nav { display:none; }
      details.mobile-nav { display:block; }
      .grid-2, .grid-3 { grid-template-columns:1fr; }
      main { padding:24px 0 48px; }
      .capture-placeholder { padding:14px; }
      .capture-title { font-size:13px; }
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
  const robotsMeta = isIndexable ? 'index, follow' : 'noindex, nofollow';
  const subPath = relPath === 'index.html' ? '' : relPath.replace(/index\.html$/, '');
  const pageUrl = isIndexable ? `${canonicalBase}/lp/${subPath}` : '';
  const canonicalTag = pageUrl ? `<link rel="canonical" href="${esc(pageUrl)}" />` : '';
  const ogUrlTag = pageUrl ? `<meta property="og:url" content="${esc(pageUrl)}" />` : '';
  const ogImageTag =
    isIndexable && hasOgCover
      ? `<meta property="og:image" content="${esc(`${canonicalBase}/lp/assets/og-cover.png`)}" />`
      : '';

  const orgLd = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: 'SalesPilot OS',
    description: '協助台灣中小企業管理品牌標準、LINE 人工審批、廣告文案合規檢查與廣告實收對帳的工作台。',
    ...(isIndexable ? { url: `${canonicalBase}/lp/` } : {}),
  };

  const websiteLd = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: 'SalesPilot OS',
    ...(isIndexable ? { url: `${canonicalBase}/lp/` } : {}),
  };

  const breadcrumbItems = [
    {
      '@type': 'ListItem',
      position: 1,
      name: '首頁',
      ...(isIndexable ? { item: `${canonicalBase}/lp/` } : {}),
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

  const ldScripts = [orgLd, websiteLd, breadcrumbLd, ...jsonLdExtra]
    .map((obj) => safeJsonLd(obj))
    .join('\n  ');

  const demoHref = `${prefix}../#/command`;

  const navLinks = [
    { href: `${prefix}pricing/index.html`, label: '方案與導入', active: relPath.startsWith('pricing') },
    { href: `${prefix}tracking-guide/index.html`, label: '追蹤指南', active: relPath.startsWith('tracking-guide') },
    { href: `${prefix}compare/index.html`, label: '架構比較', active: relPath.startsWith('compare') },
    { href: `${prefix}faq/index.html`, label: '常見問答', active: relPath.startsWith('faq') },
  ];

  const desktopNavHtml = navLinks
    .map(
      (link) =>
        `<a href="${link.href}"${link.active ? ' aria-current="page"' : ''}>${esc(link.label)}</a>`,
    )
    .join('\n        ');

  const mobileNavHtml = navLinks
    .map(
      (link) =>
        `<a href="${link.href}"${link.active ? ' aria-current="page"' : ''}>${esc(link.label)}</a>`,
    )
    .join('\n          ');

  const html = `<!doctype html>
<html lang="zh-Hant">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(description)}" />
  <meta property="og:site_name" content="SalesPilot OS" />
  <meta property="og:title" content="${esc(title)}" />
  <meta property="og:description" content="${esc(description)}" />
  <meta property="og:type" content="website" />
  ${ogUrlTag}
  ${ogImageTag}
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
        ${desktopNavHtml}
        <a class="btn-primary" href="${demoHref}">立即開啟 Demo 工作台</a>
      </nav>
      <details class="mobile-nav">
        <summary class="mobile-toggle" aria-label="開啟導覽選單">選單</summary>
        <nav class="mobile-panel" aria-label="手機導覽">
          ${mobileNavHtml}
          <a class="btn-primary" href="${demoHref}">立即開啟 Demo 工作台</a>
        </nav>
      </details>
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
        SalesPilot OS · ${isIndexable ? 'PUBLIC' : 'DRAFT_NOINDEX（尚未啟用公開收錄）'} · 所有數值皆以真實紀錄為準
      </div>
    </div>
  </footer>
  <dialog id="sp-lightbox" class="lightbox-dialog" aria-labelledby="sp-lightbox-title">
    <div class="lightbox-frame">
      <div class="lightbox-bar">
        <div class="lightbox-meta">
          <div id="sp-lightbox-title" class="lightbox-title"></div>
          <div class="lightbox-sub">
            <span>DEMO 範例畫面 · 非真實客戶資料</span>
            <span class="lightbox-badge">1920×1080</span>
          </div>
        </div>
        <div class="lightbox-actions">
          <button type="button" id="sp-lightbox-zoom" class="lb-btn" aria-pressed="false">1:1 原寸</button>
          <button type="button" id="sp-lightbox-close" class="lb-btn" aria-label="關閉放大檢視">
            <span>關閉</span>
            <span class="lb-kbd">Esc</span>
          </button>
        </div>
      </div>
      <div id="sp-lightbox-stage" class="lightbox-stage" data-zoom="fit">
        <img id="sp-lightbox-img" alt="" width="1920" height="1080" />
      </div>
    </div>
  </dialog>
  <script>
    (function () {
      var dialog = document.getElementById('sp-lightbox');
      var imgEl = document.getElementById('sp-lightbox-img');
      var titleEl = document.getElementById('sp-lightbox-title');
      var stageEl = document.getElementById('sp-lightbox-stage');
      var zoomBtn = document.getElementById('sp-lightbox-zoom');
      var closeBtn = document.getElementById('sp-lightbox-close');
      if (!dialog || typeof dialog.showModal !== 'function' || !imgEl || !titleEl || !stageEl || !zoomBtn || !closeBtn) return;

      var lastTrigger = null;
      var pointerDownOnBackdrop = false;

      function setZoomMode(actual) {
        stageEl.setAttribute('data-zoom', actual ? 'actual' : 'fit');
        zoomBtn.setAttribute('aria-pressed', actual ? 'true' : 'false');
        zoomBtn.textContent = actual ? '符合視窗' : '1:1 原寸';
        stageEl.scrollTop = 0;
        stageEl.scrollLeft = 0;
      }

      document.addEventListener('click', function (evt) {
        var btn = evt.target && evt.target.closest ? evt.target.closest('.shot-trigger') : null;
        if (!btn) return;
        var thumb = btn.querySelector('img');
        if (!thumb) return;
        var relSrc = thumb.getAttribute('src');
        if (!relSrc) return;
        lastTrigger = btn;
        imgEl.setAttribute('src', relSrc);
        imgEl.setAttribute('alt', thumb.getAttribute('alt') || '');
        titleEl.textContent = thumb.getAttribute('alt') || 'DEMO 畫面檢視';
        setZoomMode(false);
        document.documentElement.style.overflow = 'hidden';
        dialog.showModal();
      });

      zoomBtn.addEventListener('click', function () {
        var isActual = stageEl.getAttribute('data-zoom') === 'actual';
        setZoomMode(!isActual);
      });

      closeBtn.addEventListener('click', function () {
        dialog.close();
      });

      dialog.addEventListener('pointerdown', function (evt) {
        pointerDownOnBackdrop = evt.target === dialog;
      });

      dialog.addEventListener('click', function (evt) {
        if (pointerDownOnBackdrop && evt.target === dialog) {
          dialog.close();
        }
        pointerDownOnBackdrop = false;
      });

      dialog.addEventListener('close', function () {
        document.documentElement.style.overflow = '';
        setZoomMode(false);
        pointerDownOnBackdrop = false;
        if (lastTrigger && lastTrigger.isConnected) {
          lastTrigger.focus();
        }
        lastTrigger = null;
      });
    })();
  </script>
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

// FAQ array is the single source for BOTH visible HTML and FAQPage JSON-LD
const faqPairs = [
  {
    q: '系統會自動花錢投廣告或改預算嗎？',
    a: '不會。所有加減碼與暫停動作預設維持暫停（PAUSED），必須由真人確認後才到廣告後台操作。',
  },
  {
    q: '跟進序列現在會自動寄信或群發 LINE 嗎？',
    a: '目前不會。培育序列處於 SOP 與劇本規劃階段，尚未接通自動排程寄送，方便團隊先確認內容口徑。',
  },
  {
    q: '上傳 Meta 或 Google 報表會不會外洩客戶個資？',
    a: '報表只會在您的瀏覽器本機解析與整理，剔除總計列與暫停列後才保存統計結果，不會上傳原始檔案或客戶姓名電話。',
  },
  {
    q: '追蹤健檢需要把廣告金鑰或 Token 貼進網站嗎？',
    a: '不需要也不允許。前端頁面只記錄公開追蹤代碼與人工檢查結果，遇到疑似金鑰字串會直接攔截提醒。',
  },
  {
    q: '還沒有成交數據時，系統會顯示假分數嗎？',
    a: '不會。客單價為 0 時會顯示「尚未設定」，追蹤檢查項目未核對達一半時不會硬算總分。',
  },
  {
    q: '目前怎麼聯繫或預約試跑？',
    a: publicEmail
      ? `請透過公開聯絡信箱 ${publicEmail} 聯繫，討論您的導入需求與時程。`
      : '公開聯絡信箱尚未開放設定，請先開啟 Demo 工作台實際體驗流程。',
  },
];

const pages = [
  {
    relPath: 'index.html',
    depth: 0,
    title: 'SalesPilot OS｜看清廣告花費與真實入帳、保留人工把關的業務工作台',
    description: 'SalesPilot OS 協助台灣中小企業整理品牌標準、LINE 人工審批、合規廣告文案與廣告實收對帳。不自動亂花錢、不灌水造假。',
    breadcrumbName: '首頁',
    jsonLdExtra: [
      {
        '@context': 'https://schema.org',
        '@type': 'SoftwareApplication',
        name: 'SalesPilot OS',
        applicationCategory: 'BusinessApplication',
        operatingSystem: 'Web',
        description: '協助中小企業整合品牌規則、LINE 人工審批、合規文案草稿與廣告實收對帳的網頁工作台。',
      },
    ],
    bodyHtml: (prefix, demoHref) => `
      <section class="card grid-bg" style="padding:36px 28px;">
        <div class="kicker">SALESPILOT OS · HONEST OPERATIONS WORKSPACE</div>
        <h1>別把廣告後台喊的漂亮數字當成真的入帳</h1>
        <p class="lead">SalesPilot OS 是一套給台灣中小企業用的 AI 業務與行銷工作台，解決詢價慢回、文案踩法規與報表對不上真實營收三個問題；若您只想全自動投廣不參與審核，這套系統不適合您。</p>
        <div class="cta-row">
          <a class="btn-primary" href="${demoHref}">立即開啟 Demo 工作台</a>
          <a class="btn-secondary" href="${prefix}pricing/index.html">查看方案與導入</a>
        </div>
        ${renderCaptureSlot('hero', prefix)}
      </section>

      <h2>系統實際幫您守住哪 4 件事</h2>
      <div class="grid-2">
        <article class="card">
          <div class="kicker">PILLAR 00</div>
          <h3>先把公司規則講清楚（企業大腦）</h3>
          <p>統一品牌介紹、報價紅線、台灣法規禁語與保本門檻，讓之後每一則回覆與文案都照同一個標準走。</p>
          ${renderCaptureSlot('brain', prefix)}
        </article>
        <article class="card">
          <div class="kicker">PILLAR 01</div>
          <h3>LINE 訊息先給人看過再送出（業務指揮台）</h3>
          <p>先挑出想問價格或想預約的高意圖客人，掃描違規字眼後由您按確認再發出，同時記下真正的成交金額。</p>
          ${renderCaptureSlot('command', prefix)}
        </article>
        <article class="card">
          <div class="kicker">PILLAR 02</div>
          <h3>3 種不同切入點的廣告文案，先擋掉易違規字眼</h3>
          <p>依您的公司定位一次產生 3 組說法不同的文案草稿，自動標示誇大字詞並附上來源追蹤網址。</p>
          ${renderCaptureSlot('ads', prefix)}
        </article>
        <article class="card">
          <div class="kicker">PILLAR 03</div>
          <h3>把「廣告平台算的」跟「實際入帳的」分開看（真實戰報）</h3>
          <p>瀏覽器端自動剔除總計列與已暫停活動，再跟業務回填的成交金額並列對照，不會重複加總灌水。</p>
          ${renderCaptureSlot('reconcile', prefix)}
        </article>
      </div>

      <div class="honest-note">
        <strong>目前能力邊界（先講清楚）：</strong>所有廣告預算調整預設維持暫停（PAUSED），必須由人手動操作；客戶跟進序列目前為 SOP 劇本規劃（尚未自動寄送）；追蹤健康檢查僅登記公開代碼與人工查核狀態，絕不要求輸入任何金鑰。
      </div>

      <h2>依您的產業看實際應用重點</h2>
      <div class="grid-3">
        <a class="card card-link" href="${prefix}for/local-service/index.html"><h3>在地實體服務</h3><p>${esc(localTpl.primaryConversionGoal)}</p></a>
        <a class="card card-link" href="${prefix}for/b2b-consulting/index.html"><h3>B2B 顧問服務</h3><p>${esc(b2bTpl.primaryConversionGoal)}</p></a>
        <a class="card card-link" href="${prefix}for/ecommerce/index.html"><h3>電商零售</h3><p>${esc(ecomTpl.primaryConversionGoal)}</p></a>
      </div>
    `,
  },
  {
    relPath: 'pricing/index.html',
    depth: 1,
    title: '方案與導入階段｜SalesPilot OS',
    description: 'SalesPilot OS 採三階段導入，先驗收基礎防呆與真實對帳再擴大使用。目前為早期試跑洽談階段，不標示虛構價格。',
    breadcrumbName: '方案與導入',
    jsonLdExtra: [
      {
        '@context': 'https://schema.org',
        '@type': 'Service',
        name: 'SalesPilot OS 分階段導入服務',
        serviceType: '行銷自動化與雙軌對帳工作台導入',
        provider: {
          '@type': 'Organization',
          name: 'SalesPilot OS',
        },
        description: '依企業現況分 3 階段導入，包含企業大腦建檔、LINE 人工審批、合規文案草稿與雙軌對帳報表。實際費用依需求客製確認。',
      },
    ],
    bodyHtml: (prefix, demoHref) => `
      <div class="kicker">PRICING &amp; ROLLOUT</div>
      <h1>分 3 個階段導入，先確認順手再往下擴充</h1>
      <p class="lead">SalesPilot OS 採早期試跑合作模式，解決一次導入太多功能卻沒人用的問題；若您預期零參與、付錢後完全放著不管，建議暫緩導入。實際費用依需求與租戶數量客製確認，這裡不放假定價。</p>
      <div class="grid-3" style="margin-top:24px;">
        <article class="card">
          <div class="kicker">PHASE 1</div>
          <h3>打好基礎與防漏接</h3>
          <ul class="list">
            <li>整理品牌定位、報價原則與禁用字詞清單</li>
            <li>建立 LINE 訊息人工審批與成交金額回寫</li>
            <li>啟用超過 48 小時未回覆提醒清單</li>
          </ul>
        </article>
        <article class="card">
          <div class="kicker">PHASE 2</div>
          <h3>文案把關與報表對帳</h3>
          <ul class="list">
            <li>產生 3 種不同切入點的廣告文案並自動標註禁語</li>
            <li>上傳 Meta／Google 報表，剔除總計列與暫停活動</li>
            <li>追蹤健康檢查與 A4 對帳月報匯出</li>
          </ul>
        </article>
        <article class="card">
          <div class="kicker">PHASE 3</div>
          <h3>多品牌擴充與長期管理</h3>
          <ul class="list">
            <li>獨立帳號權限與跨品牌資料嚴格隔離</li>
            <li>對齊正式自訂網域與公開說明頁</li>
            <li>預留後續廣告離線轉換串接欄位</li>
          </ul>
        </article>
      </div>
      <div class="honest-note">
        <strong>費用與授權透明說明：</strong>本系統不會自動扣款投廣，也不會自行更改廣告預算；跟進序列目前為 SOP 規劃階段，尚未接通自動排程寄送。歡迎先用 Demo 工作台確認是否符合團隊習慣。
      </div>
      <div class="cta-row">
        <a class="btn-primary" href="${demoHref}">立即開啟 Demo 工作台</a>
        <a class="btn-secondary" href="${prefix}faq/index.html">查看常見問答</a>
      </div>
    `,
  },
  {
    relPath: 'tracking-guide/index.html',
    depth: 1,
    title: '追蹤漏損與省費原理指南｜SalesPilot OS',
    description: 'SalesPilot OS 說明前端追蹤為何常遺失訊號，以及免費回覆視窗如何降低 LINE 訊息費用。',
    breadcrumbName: '追蹤漏損指南',
    bodyHtml: (prefix) => `
      <div class="kicker">TRACKING GUIDE</div>
      <h1>先補齊追蹤訊號，再談放大廣告預算</h1>
      <p class="lead">SalesPilot OS 追蹤健康檢查協助團隊把關基礎設定，解決只靠瀏覽器像素漏記訂單的問題；若尚未開始投廣，先從基礎網站統計開始即可。</p>
      <h2>追蹤健檢會核對哪 6 個關鍵重點</h2>
      <ul class="list">
        <li>網站流量歸因方式是否正確反映完整決策流程（建議資料驅動）</li>
        <li>隱私同意設定是否正常，避免誤擋合法統計訊號</li>
        <li>訂單與留單紀錄的配對精準度與重複計算防護（避免一筆算兩筆）</li>
        <li>伺服器備援紀錄比例與成交結果回報速度</li>
      </ul>
      ${renderCaptureSlot('tracking', prefix)}
      <h2>為什麼善用 LINE 免費回覆視窗能省錢</h2>
      <p>利用客戶主動傳訊當下的免費回覆視窗回應常見問題，能把計費推播額度留給真正需要追蹤的重要通知。</p>
    `,
  },
  {
    relPath: 'compare/index.html',
    depth: 1,
    title: '架構比較：雙軌帳本 vs 試算表 vs 傳統代操｜SalesPilot OS',
    description: '誠實比較 SalesPilot OS、人工試算表與傳統全委外代操三種做法的差異與不適用情況。',
    breadcrumbName: '架構比較',
    bodyHtml: () => `
      <div class="kicker">ARCHITECTURE COMPARE</div>
      <h1>誠實比較：什麼情況其實不需要這套系統</h1>
      <p class="lead">SalesPilot OS 專為已有固定進線與廣告花費、重視實際入帳的中小企業設計；若您每月只有零星詢問，用免費試算表就非常足夠。</p>
      <div class="table-wrap" style="margin-top:20px;">
        <table>
          <thead>
            <tr><th>比較面向</th><th>SalesPilot OS 雙軌帳本</th><th>試算表人工對帳</th><th>傳統純代操月報</th></tr>
          </thead>
          <tbody>
            <tr><td>平台 vs 實收口徑</td><td>分開呈現報表數字與業務實收並標示落差</td><td>依賴人工複製貼上，容易漏算或重複加總</td><td>常只看廣告平台回報，未必對回實際入帳</td></tr>
            <tr><td>報表清潔度檢查</td><td>自動排除總計列、暫停列並阻擋重複上傳</td><td>需手動檢查表頭、日期與幣別</td><td>視操作人員經驗而定</td></tr>
            <tr><td>台灣法規禁語</td><td>送出回覆與產出文案前即時標示提醒</td><td>無自動檢查</td><td>仰賴窗口逐篇人工校對</td></tr>
            <tr><td>適合對象</td><td>有穩定詢問與廣告支出、願意把關品質的團隊</td><td>每月詢問少於 20 筆的早期測試團隊</td><td>沒有內部審批人力、完全委外管理的企業</td></tr>
          </tbody>
        </table>
      </div>
      <h2>什麼情況選試算表或傳統代操即可</h2>
      <p>若您每月只有少數零星詢價且尚未固定投廣，用免費試算表即可；若希望完全不參與訊息把關與成交狀態回填，傳統全委外窗口會更省心。</p>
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
      <h1>在地實體服務：把預約詢問接住不漏掉</h1>
      <p class="lead">SalesPilot OS 協助在地店家統一回覆口徑與確認預約空檔，避免客人等太久跑去問別家；不適合沒有預約接待人力的純展示型網站。</p>
      <div class="grid-2" style="margin-top:20px;">
        <div class="card"><h3>業務交接原則</h3><p>${esc(localTpl.handoffSlaNote)}</p></div>
        <div class="card"><h3>文案切入重點</h3><p>${esc(localTpl.angleFocusHint)}</p></div>
      </div>
      <div class="card" style="margin-top:16px;"><h3>推薦禁語保護</h3><p>${esc(localTpl.forbiddenWords.join('、'))}</p></div>
      <div class="cta-row"><a class="btn-primary" href="${demoHref}">立即開啟 Demo 工作台</a></div>
    `,
  },
  {
    relPath: 'for/b2b-consulting/index.html',
    depth: 2,
    title: 'B2B 顧問／專業服務情境｜SalesPilot OS',
    description: `${b2bTpl.primaryConversionGoal}；針對長成交週期提供評估天數與報價交接紅線。`,
    breadcrumbName: 'B2B 顧問服務',
    bodyHtml: (_prefix, demoHref) => `
      <div class="kicker">FOR B2B CONSULTING</div>
      <h1>B2B 顧問服務：避免誤判長週期專案的廣告成效</h1>
      <p class="lead">SalesPilot OS 針對需要數週評估的企業專案，依設定天數保留觀察期（模板建議初值 ${b2bTpl.suggestedSalesCycleDays} 天，非實測業績），避免報表剛出爐就急著砍掉好活動；不適合完全不記錄成交日期的團隊。</p>
      <div class="grid-2" style="margin-top:20px;">
        <div class="card"><h3>業務交接原則</h3><p>${esc(b2bTpl.handoffSlaNote)}</p></div>
        <div class="card"><h3>文案切入重點</h3><p>${esc(b2bTpl.angleFocusHint)}</p></div>
      </div>
      <div class="cta-row"><a class="btn-primary" href="${demoHref}">立即開啟 Demo 工作台</a></div>
    `,
  },
  {
    relPath: 'for/ecommerce/index.html',
    depth: 2,
    title: '電商零售情境｜SalesPilot OS',
    description: `${ecomTpl.primaryConversionGoal}；結合毛利保本門檻與素材疲乏提醒。`,
    breadcrumbName: '電商零售',
    bodyHtml: (_prefix, demoHref) => `
      <div class="kicker">FOR ECOMMERCE</div>
      <h1>電商零售：盯緊毛利保本線與文案疲乏訊號</h1>
      <p class="lead">SalesPilot OS 幫助電商團隊在看到高投報數字時先核對毛利率與實收金額，避免賺營收賠利潤；不適合尚未計算商品毛利結構的賣場。</p>
      <div class="grid-2" style="margin-top:20px;">
        <div class="card"><h3>業務交接原則</h3><p>${esc(ecomTpl.handoffSlaNote)}</p></div>
        <div class="card"><h3>文案切入重點</h3><p>${esc(ecomTpl.angleFocusHint)}</p></div>
      </div>
      <div class="cta-row"><a class="btn-primary" href="${demoHref}">立即開啟 Demo 工作台</a></div>
    `,
  },
  {
    relPath: 'faq/index.html',
    depth: 1,
    title: '常見問答與聯絡窗口｜SalesPilot OS',
    description: '解答 SalesPilot OS 是否自動花錢、跟進序列是否自動寄送、報表隱私保護與聯絡方式。',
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
    bodyHtml: (_prefix, demoHref) => `
      <div class="kicker">FAQ &amp; CONTACT</div>
      <h1>常見問答與公開聯絡窗口</h1>
      <p class="lead">這裡直接整理老闆在評估 SalesPilot OS 前最常問的 6 個問題，講清楚我們會做什麼、現在不會做什麼；若需要全自動代操放著不管，建議另尋委外團隊。</p>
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
            ? `Email：<a href="mailto:${esc(publicEmail)}" class="mono" style="color:var(--ink);">${esc(publicEmail)}</a>`
            : '公開聯絡信箱尚未設定，請先透過 Demo 工作台體驗操作流程。'
        }</p>
        <div class="cta-row" style="margin-top:12px;">
          <a class="btn-primary" href="${demoHref}">立即開啟 Demo 工作台</a>
        </div>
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
      <div class="draft-banner"><strong>範本草稿</strong> — 正式商轉前請填入公司法定名稱、統一編號、台灣個資法告知事項與聯絡窗口，並經法務確認。</div>
      <h1>隱私權政策（草稿）</h1>
      <p class="lead">本頁說明 SalesPilot OS 對廣告報表與企業資料的處理邊界；本版為上線前草稿，尚未構成正式法律文件。</p>
      <h2>一、資料處理邊界</h2>
      <p>廣告報表檔案僅於使用者瀏覽器端解析與清洗，不會將原始檔案或任何客戶個人識別資訊上傳至雲端統計表。</p>
      <h2>二、多租戶存取隔離</h2>
      <p>雲端營運資料採 Row-Level Security（RLS）隔離，僅限經授權且已登入的帳號讀寫該企業所屬資料。</p>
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
      <p class="lead">本頁說明 SalesPilot OS 的輔助工具定位與人工把關責任；本版為上線前草稿，正式商轉前須完成法務審閱。</p>
      <h2>一、服務性質與人工責任</h2>
      <p>本系統提供資料彙整、文案草稿、合規掃描與診斷輔助；所有對外訊息發送、廣告預算調整與停損決定皆須由使用者人工確認並負責。</p>
      <h2>二、法規遵循</h2>
      <p>系統內建之台灣廣告禁語字典僅作風險提醒輔助，不構成正式法律意見。</p>
    `,
  },
];

cleanAndCopyAssets();
for (const page of pages) {
  renderPage(page);
}

if (!isIndexable) {
  // Note: GitHub Pages subpath /lp/robots.txt does NOT equal domain root robots.txt.
  // Every HTML page's <meta name="robots" content="noindex, nofollow"> is the real defense.
  fs.writeFileSync(
    path.join(DIST_LP, 'robots.txt'),
    '# NOTE: Subpath /lp/robots.txt is NOT domain root. Meta noindex on every page enforces blocking.\nUser-agent: *\nDisallow: /\n',
    'utf8',
  );
  console.log(
    `MODE: DRAFT_NOINDEX | Built ${pages.length} static pages into dist/lp/ (robots Disallow: /, no sitemap.xml)`,
  );
} else {
  fs.writeFileSync(
    path.join(DIST_LP, 'robots.txt'),
    `# NOTE: Ensure domain root /robots.txt also allows crawling /lp/ once live.\nUser-agent: *\nAllow: /lp/\nSitemap: ${canonicalBase}/lp/sitemap.xml\n`,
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
  console.log(
    `MODE: PUBLIC_INDEX | Built ${pages.length} static pages + sitemap.xml into dist/lp/ (${canonicalBase}/lp/)`,
  );
}
