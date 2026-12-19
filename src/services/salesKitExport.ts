import type { BrandKit, RouteTabId } from '../types/salespilot';
import { escapeHtml } from './adDiagnostics';
import {
  DEFAULT_BRAND_KIT,
  evaluateBrandKitWcag,
  normalizeBrandKit,
  resolveFontFamily,
  sanitizeHex,
  sanitizeLogoDataUrl,
} from './brandKit';

export const ADVISOR_STORAGE_KEY = 'salespilot_advisor_config_v1';

export const DEFAULT_SALESKIT_PRIMARY_HEX = '#171717';
export const DEFAULT_SALESKIT_SURFACE_HEX = '#FAFAFA';

export interface AdvisorConfig {
  name: string;
  title: string;
  publicEmail: string;
  lineId: string;
  websiteUrl: string;
  tagline: string;
  onboardingTimeline: string;
  planSummary: string;
}

export const EMPTY_ADVISOR_CONFIG: AdvisorConfig = {
  name: '',
  title: '',
  publicEmail: '',
  lineId: '',
  websiteUrl: '',
  tagline: '讓 AI 處理重複研究與初稿，關鍵決策與對外承諾永遠保留人工把關。',
  onboardingTimeline: '通常 1 至 2 週完成企業大腦建檔、審批規則對齊與小規模驗證。',
  planSummary: '依導入階段與客製串接範圍彈性規劃，實際報價由顧問依需求確認。',
};

export interface SalesKitTheme {
  label: string;
  sourceKey: 'default' | string;
  primaryHex: string;
  surfaceHex: string;
  accentHex: string;
  safeTextHex: string;
  buttonTextHex: '#FFFFFF' | '#09090B';
  safeDividerHex: string;
  headingFont: string;
  bodyFont: string;
  logoDataUrl: string | null;
}

/**
 * Strictly defaults to SalesPilot OS monochrome (#171717 / #FAFAFA).
 * Only reads a tenant's brand_kit when the admin explicitly selects that tenant.
 */
export function resolveSalesKitTheme(
  sourceKey: 'default' | string,
  tenant?: { name: string; brandKit?: BrandKit | null; brandLogo?: { dataUrl: string } | null } | null,
): SalesKitTheme {
  if (sourceKey === 'default' || !tenant) {
    const wcag = evaluateBrandKitWcag(DEFAULT_SALESKIT_PRIMARY_HEX, '#52525B');
    return {
      label: 'SalesPilot OS 預設黑白（#171717 / #FAFAFA）',
      sourceKey: 'default',
      primaryHex: DEFAULT_SALESKIT_PRIMARY_HEX,
      surfaceHex: DEFAULT_SALESKIT_SURFACE_HEX,
      accentHex: '#52525B',
      safeTextHex: wcag.safeTextHex,
      buttonTextHex: wcag.buttonTextHex,
      safeDividerHex: wcag.safePrintDividerHex,
      headingFont: resolveFontFamily(DEFAULT_BRAND_KIT.headingFontKey),
      bodyFont: resolveFontFamily(DEFAULT_BRAND_KIT.bodyFontKey),
      logoDataUrl: null,
    };
  }

  const kit = normalizeBrandKit(tenant.brandKit);
  const wcag = evaluateBrandKitWcag(kit.primaryHex, kit.accentHex);
  return {
    label: `套用客戶：${tenant.name}`,
    sourceKey,
    primaryHex: sanitizeHex(kit.primaryHex, DEFAULT_SALESKIT_PRIMARY_HEX),
    surfaceHex: '#FFFFFF',
    accentHex: sanitizeHex(kit.accentHex, '#52525B'),
    safeTextHex: wcag.safeTextHex,
    buttonTextHex: wcag.buttonTextHex,
    safeDividerHex: wcag.safePrintDividerHex,
    headingFont: resolveFontFamily(kit.headingFontKey),
    bodyFont: resolveFontFamily(kit.bodyFontKey),
    logoDataUrl: sanitizeLogoDataUrl(tenant.brandLogo?.dataUrl ?? null),
  };
}

/**
 * Only allow https:, http:, or mailto: URLs. Blocks javascript:, data:, vbscript:, etc.
 */
export function sanitizeSafeUrl(raw: string | null | undefined): string {
  const trimmed = String(raw ?? '').trim();
  if (!trimmed) return '';
  const lower = trimmed.toLowerCase();
  if (lower.startsWith('https://') || lower.startsWith('http://') || lower.startsWith('mailto:')) {
    return trimmed;
  }
  return '';
}

export function loadAdvisorConfig(): AdvisorConfig {
  if (typeof window === 'undefined') return { ...EMPTY_ADVISOR_CONFIG };
  try {
    const raw = window.localStorage.getItem(ADVISOR_STORAGE_KEY);
    if (!raw) return { ...EMPTY_ADVISOR_CONFIG };
    const parsed = JSON.parse(raw) as Partial<AdvisorConfig>;
    return {
      name: typeof parsed.name === 'string' ? parsed.name : '',
      title: typeof parsed.title === 'string' ? parsed.title : '',
      publicEmail: typeof parsed.publicEmail === 'string' ? parsed.publicEmail : '',
      lineId: typeof parsed.lineId === 'string' ? parsed.lineId : '',
      websiteUrl: typeof parsed.websiteUrl === 'string' ? parsed.websiteUrl : '',
      tagline:
        typeof parsed.tagline === 'string' ? parsed.tagline : EMPTY_ADVISOR_CONFIG.tagline,
      onboardingTimeline:
        typeof parsed.onboardingTimeline === 'string'
          ? parsed.onboardingTimeline
          : EMPTY_ADVISOR_CONFIG.onboardingTimeline,
      planSummary:
        typeof parsed.planSummary === 'string'
          ? parsed.planSummary
          : EMPTY_ADVISOR_CONFIG.planSummary,
    };
  } catch {
    return { ...EMPTY_ADVISOR_CONFIG };
  }
}

export function saveAdvisorConfig(config: AdvisorConfig): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(ADVISOR_STORAGE_KEY, JSON.stringify(config));
  } catch {
    // Ignore storage quota issues
  }
}

function renderAdvisorContactHtml(advisor: AdvisorConfig): string {
  const parts: string[] = [];
  if (advisor.name.trim()) {
    const role = advisor.title.trim() ? ` · ${escapeHtml(advisor.title.trim())}` : '';
    parts.push(`<div><strong>${escapeHtml(advisor.name.trim())}</strong>${role}</div>`);
  }
  const safeEmail = advisor.publicEmail.trim();
  if (safeEmail && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(safeEmail)) {
    const mailHref = sanitizeSafeUrl(`mailto:${safeEmail}`);
    if (mailHref) {
      parts.push(`<div>Email：<a href="${escapeHtml(mailHref)}">${escapeHtml(safeEmail)}</a></div>`);
    }
  }
  if (advisor.lineId.trim()) {
    parts.push(`<div>LINE ID：${escapeHtml(advisor.lineId.trim())}</div>`);
  }
  const safeSite = sanitizeSafeUrl(advisor.websiteUrl);
  if (safeSite) {
    parts.push(
      `<div>網站：<a href="${escapeHtml(safeSite)}" rel="noopener noreferrer">${escapeHtml(
        safeSite,
      )}</a></div>`,
    );
  }
  if (parts.length === 0) {
    return '<div class="muted">尚未填寫顧問聯絡資訊（請於 Sales Kit 武器庫名片區設定）</div>';
  }
  return parts.join('\n');
}

/**
 * Generates a pure HTML/CSS single-page A4 One-Pager with 0 <script> tags.
 */
export function buildOnePagerHtml(
  advisor: AdvisorConfig,
  theme: SalesKitTheme,
  generatedDate = new Date().toISOString().slice(0, 10),
): string {
  const logoHtml = theme.logoDataUrl
    ? `<img src="${escapeHtml(theme.logoDataUrl)}" alt="品牌標誌" style="max-height:36px;max-width:140px;object-fit:contain;" />`
    : `<span class="brand-mark">SP</span><span class="brand-name">SalesPilot OS</span>`;

  return `<!doctype html>
<html lang="zh-Hant">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>SalesPilot OS｜30 秒導入簡表（One-Pager）</title>
  <style>
    * { box-sizing:border-box; print-color-adjust:exact; -webkit-print-color-adjust:exact; }
    body { margin:0; padding:24px; background:${escapeHtml(theme.surfaceHex)}; color:#09090B; font-family:${theme.bodyFont}; line-height:1.55; font-size:13px; }
    .sheet { max-width:794px; margin:0 auto; background:#FFFFFF; border:1px solid #E4E4E7; padding:32px 36px; }
    header { display:flex; align-items:center; justify-content:space-between; gap:16px; border-bottom:2px solid ${escapeHtml(theme.safeDividerHex)}; padding-bottom:16px; margin-bottom:20px; }
    .brand { display:flex; align-items:center; gap:10px; }
    .brand-mark { display:inline-flex; align-items:center; justify-content:center; width:30px; height:30px; background:${escapeHtml(theme.primaryHex)}; color:${escapeHtml(theme.buttonTextHex)}; font-family:ui-monospace,monospace; font-size:12px; font-weight:700; }
    .brand-name { font-family:${theme.headingFont}; font-size:16px; font-weight:700; letter-spacing:-0.02em; color:${escapeHtml(theme.safeTextHex)}; }
    .meta { font-family:ui-monospace,monospace; font-size:11px; color:#71717A; text-transform:uppercase; letter-spacing:0.06em; }
    h1 { margin:0 0 8px; font-family:${theme.headingFont}; font-size:24px; line-height:1.25; letter-spacing:-0.025em; color:${escapeHtml(theme.safeTextHex)}; }
    h2 { margin:0 0 8px; font-family:${theme.headingFont}; font-size:14px; font-weight:700; color:${escapeHtml(theme.safeTextHex)}; border-left:2px solid ${escapeHtml(theme.safeDividerHex)}; padding-left:10px; }
    p { margin:0 0 8px; color:#3F3F46; }
    .muted { color:#71717A; font-size:12px; }
    .block { padding:16px 0; border-bottom:1px solid #E4E4E7; }
    .block:last-of-type { border-bottom:0; }
    .grid-2 { display:grid; grid-template-columns:1fr 1fr; gap:14px; margin-top:8px; }
    .card { border:1px solid #E4E4E7; padding:12px 14px; background:#FAFAFA; }
    .card strong { display:block; font-size:13px; color:#09090B; margin-bottom:4px; }
    .contact { display:grid; grid-template-columns:1.2fr 1fr; gap:16px; align-items:start; margin-top:8px; }
    .contact a { color:${escapeHtml(theme.safeTextHex)}; text-decoration:underline; }
    footer { margin-top:20px; padding-top:12px; border-top:1px solid #E4E4E7; font-family:ui-monospace,monospace; font-size:10px; color:#71717A; display:flex; justify-content:space-between; gap:12px; }
    @media print {
      @page { size:A4 portrait; margin:12mm; }
      body { background:#FFFFFF; padding:0; }
      .sheet { border:0; padding:0; max-width:none; }
    }
  </style>
</head>
<body>
  <main class="sheet">
    <header>
      <div class="brand">${logoHtml}</div>
      <div class="meta">ONE-PAGER · ${escapeHtml(generatedDate)}</div>
    </header>

    <section class="block">
      <h1>把重複的業務與行銷苦工交給 AI，關鍵判斷永遠留在人手上</h1>
      <p>${escapeHtml(advisor.tagline || EMPTY_ADVISOR_CONFIG.tagline)}</p>
    </section>

    <section class="block">
      <h2>01｜解決什麼問題</h2>
      <div class="grid-2">
        <div class="card">
          <strong>詢價漏接與回覆口徑不一</strong>
          <p class="muted">客戶問價格、成效或預約時，人工來不及秒回；交給一般機器人又怕亂承諾、踩廣告法規。</p>
        </div>
        <div class="card">
          <strong>廣告後台與實收營收對不上</strong>
          <p class="muted">後台報表常常混入總計列、暫停活動或未去重轉換，難以判斷哪一筆花費真的換回成交金額。</p>
        </div>
      </div>
    </section>

    <section class="block">
      <h2>02｜四大核心支柱與雙軌對帳價值</h2>
      <div class="grid-2">
        <div class="card">
          <strong>0. 企業大腦與合規護欄</strong>
          <p class="muted">統一品牌定位、報價紅線、禁語黑名單與單位經濟參數（保本 ROAS / CPA）。</p>
        </div>
        <div class="card">
          <strong>1. 業務指揮台與跟進藍圖</strong>
          <p class="muted">依意圖分級攔截高風險與高價值詢問，人工核准後再發送 LINE；同步記錄真實成交金額。</p>
        </div>
        <div class="card">
          <strong>2. 廣告彈藥庫</strong>
          <p class="muted">讀取企業大腦與品牌避免詞，一次生成 3 組不重複結構的廣告切角並即時標註禁語。</p>
        </div>
        <div class="card">
          <strong>3. 真實戰報（雙軌分帳）</strong>
          <p class="muted">左軌呈現平台 CSV 清洗後歸因，右軌呈現 CRM 已成交實收；絕不混加灌水、所有預算調整維持人工執行。</p>
        </div>
      </div>
    </section>

    <section class="block">
      <h2>03｜顧問聯絡與下一步</h2>
      <div class="contact">
        <div class="card">
          <strong>導入節奏與方案說明</strong>
          <p class="muted">${escapeHtml(advisor.onboardingTimeline || EMPTY_ADVISOR_CONFIG.onboardingTimeline)}</p>
          <p class="muted" style="margin-bottom:0;">${escapeHtml(advisor.planSummary || EMPTY_ADVISOR_CONFIG.planSummary)}</p>
        </div>
        <div class="card">
          <strong>聯繫窗口</strong>
          <div style="font-size:12px;color:#3F3F46;line-height:1.7;">
            ${renderAdvisorContactHtml(advisor)}
          </div>
        </div>
      </div>
    </section>

    <footer>
      <span>SALESPILOT OS · HONEST DATA PRINCIPLES</span>
      <span>預設所有預算與暫停動作為 PAUSED · 實際費用依需求確認</span>
    </footer>
  </main>
</body>
</html>
`;
}

export interface ProposalSlide {
  index: number;
  kicker: string;
  title: string;
  subtitle: string;
  bullets: string[];
  callout?: string;
}

export function buildProposalDeckSlides(advisor: AdvisorConfig): ProposalSlide[] {
  const contactBullets: string[] = [];
  if (advisor.name.trim()) {
    contactBullets.push(
      `顧問窗口：${advisor.name.trim()}${advisor.title.trim() ? `（${advisor.title.trim()}）` : ''}`,
    );
  }
  if (advisor.publicEmail.trim() && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(advisor.publicEmail.trim())) {
    contactBullets.push(`公開信箱：${advisor.publicEmail.trim()}`);
  }
  if (advisor.lineId.trim()) {
    contactBullets.push(`LINE ID：${advisor.lineId.trim()}`);
  }
  if (sanitizeSafeUrl(advisor.websiteUrl)) {
    contactBullets.push(`網站：${sanitizeSafeUrl(advisor.websiteUrl)}`);
  }
  if (contactBullets.length === 0) {
    contactBullets.push('尚未填寫顧問聯絡方式，請於匯出前在顧問名片設定中補齊。');
  }

  return [
    {
      index: 1,
      kicker: '01 / 11 · COVER',
      title: 'SalesPilot OS 導入提案簡報',
      subtitle: advisor.tagline || EMPTY_ADVISOR_CONFIG.tagline,
      bullets: [
        '面向台灣中小企業與行銷代操團隊的 AI 虛擬行銷業務部',
        '保留人類最後把關權：回覆先審批、預算調整預設維持 PAUSED',
        '所有數字以真實紀錄與可追溯公式為準，不放未驗證業績承諾',
      ],
    },
    {
      index: 2,
      kicker: '02 / 11 · PROBLEM',
      title: '常見痛點：漏接、合規風險與歸因失真',
      subtitle: '多數團隊不是缺 AI 工具，而是缺少讓 AI 懂公司、算對帳的流程秩序。',
      bullets: [
        '客服與業務每天重複回應基礎問答，真正高意圖報價詢問反而慢回。',
        '廣告文案與回覆若未掛載台灣法規禁語字典，容易誤寫誇大詞造成風險。',
        '平台報表混入總計列、暫停活動或未標註口徑的轉換，導致重複計算營收。',
      ],
    },
    {
      index: 3,
      kicker: '03 / 11 · POSITIONING',
      title: '定位：AI 負責起草與提醒，人負責談判與花錢',
      subtitle: '不取代業務團隊判斷，而是接手前面重複的研究、擬稿、分流與對帳工作。',
      bullets: [
        '雙模式門禁：未登入預設 DEMO 展示，登入後才存取真實企業資料。',
        '跨租戶資料隔離：每家企業獨立帳號權限與資料庫存取政策。',
        '零前端私鑰架構：高權限金鑰不寫入公開網頁與匯出檔案。',
      ],
    },
    {
      index: 4,
      kicker: '04 / 11 · FOUR PILLARS',
      title: '四大核心支柱協作閉環',
      subtitle: '從品牌標準到真實成交對帳，共用同一份企業知識來源。',
      bullets: [
        '0. 企業大腦：定位、報價紅線、禁語黑名單、品牌視覺語氣與單位經濟。',
        '1. 業務指揮台：意圖分級雷達、人工審批、成交回寫與培育／分眾藍圖。',
        '2. 廣告彈藥庫：反重複 3 切角文案草稿、避免詞偵測與 UTM 參數產生。',
        '3. 真實戰報：雙軌帳本、CSV 衛生安檢、起飛前 5 燈與追蹤／健康體檢。',
      ],
    },
    {
      index: 5,
      kicker: '05 / 11 · PRE-FLIGHT GATES',
      title: '起飛前 5 燈：確認基礎乾淨再加預算',
      subtitle: '無法自動驗證的外部項目一律誠實標記「待檢測」，絕不預設綠燈。',
      bullets: [
        '把追蹤設定、單位經濟參數、合規護欄與報表衛生集中於單一檢核列。',
        '已核對權重覆蓋率不足 50% 時，總分回傳「暫不計總分」，杜絕虛假高分。',
        '每次正式體檢保留歷史快照（Append-only），方便前後月份客觀對照。',
      ],
    },
    {
      index: 6,
      kicker: '06 / 11 · DUAL-TRACK LEDGER',
      title: '雙軌對帳架構：平台歸因帳與 CRM 實收帳分離',
      subtitle: '看清「廣告平台說賣多少」與「實際入帳成交多少」之間的真實落差。',
      bullets: [
        '左軌（CSV 快照）：瀏覽器端清洗總計列、暫停列與非成交目標列後才入庫。',
        '右軌（CRM 實收）：由業務手動回填 deal_status 與真實成交金額，禁被自動化覆蓋。',
        '系統不將兩軌金額相加為雙倍營收，也不將原始 CSV 與個資上傳留存。',
      ],
    },
    {
      index: 7,
      kicker: '07 / 11 · BRAND KIT',
      title: '品牌視覺與語氣：雙極質感隔離',
      subtitle: '後台保持單色秩序降低視覺疲勞，對外月報與簡報才套用客戶品牌風格。',
      bullets: [
        '內建 3 層 WCAG 2.1 對比防呆：白底文字不達 4.5:1 自動退回深墨色。',
        '5 軸語氣座標與偏好／避免用詞同步串聯廣告文案與培育序列指令。',
        'Logo 僅接受 PNG/WebP/JPEG 並壓縮隔離存放，拒絕 SVG 腳本風險。',
      ],
    },
    {
      index: 8,
      kicker: '08 / 11 · DUAL VIEW',
      title: '雙視圖設計：老闆極簡 × 專家稽核',
      subtitle: '同一套真實資料，讓決策者與操盤人員各自看到剛好的資訊密度。',
      bullets: [
        '老闆極簡：收合技術代碼與資料表欄名，只呈現白話結論與下一步動作。',
        '專家稽核：展開欄位映射、資料來源浮水印、原始識別碼與排除明細。',
        '頂部滑塊即時切換，不影響底層資料或團隊成員的權限設定。',
      ],
    },
    {
      index: 9,
      kicker: '09 / 11 · ROLLOUT',
      title: '建議導入三階段',
      subtitle: advisor.onboardingTimeline || EMPTY_ADVISOR_CONFIG.onboardingTimeline,
      bullets: [
        '階段一｜建檔與防呆：補齊企業大腦、禁語黑名單、單位經濟與 LINE 審批測試。',
        '階段二｜內容與對帳：建立 3 切角廣告文案、上傳真實 CSV 驗證雙軌報表。',
        '階段三｜迭代與擴充：依實收成交與未成交原因反哺下一輪溝通重點。',
      ],
    },
    {
      index: 10,
      kicker: '10 / 11 · HONEST BOUNDARIES',
      title: '誠實邊界說明：我們現在「不會」做什麼',
      subtitle: '事前講清楚能力邊界，避免導入後對自動化產生錯誤期待。',
      bullets: [
        '不會自動花錢或直接改廣告預算：所有加減碼與暫停動作須由人工在後台執行。',
        '尚未接通自動排程群發：培育序列目前為劇本藍圖與 AI 起草指令規劃。',
        '不會替你自動連線讀取未授權外部平台：無法讀取之追蹤項目一律標為待檢測。',
      ],
      callout: '原則：寧可誠實標示「待接入」，也不呈現任何假綠燈或假分數。',
    },
    {
      index: 11,
      kicker: '11 / 11 · NEXT STEPS',
      title: '下一步與聯繫方式',
      subtitle: advisor.planSummary || EMPTY_ADVISOR_CONFIG.planSummary,
      bullets: contactBullets,
      callout: '建議先安排 20 分鐘用 DEMO 模式跑完 1 次審批與對帳流程，再決定導入範圍。',
    },
  ];
}

/**
 * Generates an 11-slide 16:9 standalone HTML proposal deck:
 * - ZERO <script> tags (safe for enterprise email & chat apps)
 * - scroll-snap viewing on screen
 * - break-after: page ONLY on slides 1..10 (exactly 10 occurrences; zero blank slide 12)
 */
export function buildProposalDeckHtml(
  advisor: AdvisorConfig,
  theme: SalesKitTheme,
  generatedDate = new Date().toISOString().slice(0, 10),
): string {
  const slides = buildProposalDeckSlides(advisor);
  const logoBadge = theme.logoDataUrl
    ? `<img src="${escapeHtml(theme.logoDataUrl)}" alt="Logo" style="max-height:24px;max-width:100px;object-fit:contain;" />`
    : `<span class="mark">SP</span><span>SalesPilot OS</span>`;

  const slidesHtml = slides
    .map((slide, idx) => {
      const isLast = idx === slides.length - 1;
      const bulletsHtml = slide.bullets
        .map((b) => `<li>${escapeHtml(b)}</li>`)
        .join('\n          ');
      const calloutHtml = slide.callout
        ? `<div class="callout">${escapeHtml(slide.callout)}</div>`
        : '';
      return `
  <section class="slide${isLast ? ' slide-last' : ''}" aria-label="第 ${slide.index} 頁：${escapeHtml(slide.title)}">
    <div class="slide-top">
      <div class="brand">${logoBadge}</div>
      <div class="kicker">${escapeHtml(slide.kicker)}</div>
    </div>
    <div class="slide-body">
      <h1>${escapeHtml(slide.title)}</h1>
      <p class="subtitle">${escapeHtml(slide.subtitle)}</p>
      <ul>
          ${bulletsHtml}
      </ul>
      ${calloutHtml}
    </div>
    <div class="slide-foot">
      <span>${escapeHtml(generatedDate)} · HONEST DATA</span>
      <span>${slide.index} / ${slides.length}</span>
    </div>
  </section>`;
    })
    .join('\n');

  return `<!doctype html>
<html lang="zh-Hant">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>SalesPilot OS｜11 頁提案簡報</title>
  <style>
    * { box-sizing:border-box; print-color-adjust:exact; -webkit-print-color-adjust:exact; }
    html, body { margin:0; padding:0; background:${escapeHtml(theme.surfaceHex)}; color:#09090B; font-family:${theme.bodyFont}; }
    body { scroll-snap-type:y mandatory; }
    .slide {
      width:min(1120px, 94vw);
      aspect-ratio:16 / 9;
      margin:24px auto;
      background:#FFFFFF;
      border:1px solid #E4E4E7;
      padding:36px 48px;
      display:flex;
      flex-direction:column;
      justify-content:space-between;
      scroll-snap-align:center;
      break-after:page;
      page-break-after:always;
    }
    .slide-last { break-after:auto; page-break-after:auto; }
    .slide-top { display:flex; align-items:center; justify-content:space-between; border-bottom:1px solid #E4E4E7; padding-bottom:14px; }
    .brand { display:flex; align-items:center; gap:8px; font-family:${theme.headingFont}; font-size:13px; font-weight:700; color:${escapeHtml(theme.safeTextHex)}; }
    .mark { display:inline-flex; align-items:center; justify-content:center; width:24px; height:24px; background:${escapeHtml(theme.primaryHex)}; color:${escapeHtml(theme.buttonTextHex)}; font-family:ui-monospace,monospace; font-size:11px; }
    .kicker { font-family:ui-monospace,monospace; font-size:11px; color:#71717A; letter-spacing:0.08em; }
    .slide-body { flex:1; display:flex; flex-direction:column; justify-content:center; padding:24px 0; }
    h1 { margin:0 0 12px; font-family:${theme.headingFont}; font-size:34px; line-height:1.2; letter-spacing:-0.025em; color:${escapeHtml(theme.safeTextHex)}; }
    .subtitle { margin:0 0 20px; font-size:16px; color:#52525B; max-width:820px; line-height:1.55; }
    ul { margin:0; padding-left:22px; font-size:16px; color:#27272A; line-height:1.75; }
    li { margin-bottom:6px; }
    .callout { margin-top:20px; border:1px solid #E4E4E7; border-left:2px solid ${escapeHtml(theme.safeDividerHex)}; background:#FAFAFA; padding:12px 16px; font-size:14px; font-weight:500; color:#09090B; }
    .slide-foot { display:flex; justify-content:space-between; border-top:1px solid #E4E4E7; padding-top:12px; font-family:ui-monospace,monospace; font-size:11px; color:#71717A; }
    @media print {
      @page { size:297mm 167mm; margin:0; }
      body { background:#FFFFFF; }
      .slide { width:297mm; height:167mm; margin:0; border:0; aspect-ratio:auto; }
    }
  </style>
</head>
<body>
${slidesHtml}
</body>
</html>
`;
}

export interface ObjectionCard {
  id: string;
  category: string;
  question: string;
  response: string;
  targetTab: RouteTabId;
  targetLabel: string;
  triggersOnePagerHint?: boolean;
}

export const OBJECTION_HANDLER_CARDS: readonly ObjectionCard[] = [
  {
    id: 'price',
    category: '價格顧慮',
    question: '「導入費用會不會比多請一個工讀生還貴？」',
    response:
      '先不急著比較月費，我們直接用貴司的單位經濟算保本門檻與每月人工審批省下的工時。系統所有費用與省時推算都公開公式，不灌水。',
    targetTab: 'reports',
    targetLabel: '前往展示「3. 真實戰報」',
  },
  {
    id: 'timing',
    category: '時機顧慮',
    question: '「我們現在旺季很忙，沒空搬系統怎麼辦？」',
    response:
      '不需要一次翻新舊流程。第一週只先填入企業大腦定位與禁語黑名單，讓 AI 在旁邊協助起草回覆，原本工作不中斷，確認順手再擴充。',
    targetTab: 'brain',
    targetLabel: '前往展示「0. 企業大腦」',
  },
  {
    id: 'competitor',
    category: '競品比較',
    question: '「跟一般 LINE 機器人或免費 ChatGPT 有什麼不同？」',
    response:
      '一般工具不知道你的報價紅線、不會自動攔截台灣廣告禁語，也不會把廣告報表和實際成交分開對帳。SalesPilot OS 把這三道紀律鎖進同一個工作台。',
    targetTab: 'command',
    targetLabel: '前往展示「1. 業務指揮台」',
  },
  {
    id: 'authority',
    category: '決策權與內部溝通',
    question: '「這個方向不錯，但我需要先回去給老闆／合夥人看。」',
    response:
      '完全理解。我們已經準備好 30 秒 A4 One-Pager，一頁講清楚解決什麼問題、雙軌對帳原則與我們「不會自動亂花錢」的邊界，直接轉寄即可。',
    targetTab: 'admin',
    targetLabel: '回到上方匯出 One-Pager',
    triggersOnePagerHint: true,
  },
  {
    id: 'status_quo',
    category: '現狀慣性',
    question: '「我們現在靠人工回訊息跟 Excel 紀錄也還能運作。」',
    response:
      '維持人工當然可以，重點在於兩件事：超過 48 小時沒追的報價會不會漏掉，以及每月底有沒有辦法迅速拆出總計列與重複轉換。可以先用一份既有 CSV 免費對照檢視。',
    targetTab: 'reports',
    targetLabel: '前往展示「3. 真實戰報」',
  },
  {
    id: 'security',
    category: '技術與資安',
    question: '「客戶名單跟 API 金鑰放上網頁會不會外洩？」',
    response:
      '公開頁面未登入只顯示 DEMO 範例，不查詢真實資料庫。高權限私鑰全數留在後端與 Make.com，瀏覽器端完全不保存；截圖工具也只在本機記憶體處理、絕不上傳。',
    targetTab: 'ads',
    targetLabel: '前往展示「2. 廣告彈藥庫」',
  },
] as const;
