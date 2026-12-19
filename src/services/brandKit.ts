import type {
  BrandFontKey,
  BrandKit,
  BrandKitPresetId,
  BrandLogoAsset,
  BrandVoiceAxes,
} from '../types/salespilot';

export const HEX_REGEX = /^#[0-9a-fA-F]{6}$/;
export const MAX_LOGO_BYTES = 120 * 1024; // 120KB compressed cap
export const MAX_LOGO_WIDTH = 400;

export const FONT_ALLOWLIST: Record<
  BrandFontKey,
  { label: string; cssFamily: string; description: string; paperBg: string; radiusPx: number }
> = {
  'modern-sans': {
    label: '現代無襯線（Modern Sans）',
    cssFamily: 'Inter, "Noto Sans TC", "PingFang TC", sans-serif',
    description: '高清晰度商務現代感，適合多數 SaaS 與服務品牌。',
    paperBg: '#FFFFFF',
    radiusPx: 4,
  },
  'editorial-serif': {
    label: '編輯暖襯線（Editorial Serif）',
    cssFamily: '"Noto Serif TC", Georgia, serif',
    description: '暖象牙紙編輯質感，適合顧問、設計與知識型品牌。',
    paperBg: '#FAF9F5',
    radiusPx: 2,
  },
  'consulting-clean': {
    label: '顧問報告無襯線（Consulting Clean）',
    cssFamily: 'Inter, "Noto Sans TC", sans-serif',
    description: '利落 0–2px 圓角與輕量標題結構，對齊董事會簡報風。',
    paperBg: '#FFFFFF',
    radiusPx: 2,
  },
  'technical-mono': {
    label: '精密等寬搭無襯線（Technical Mono）',
    cssFamily: '"Noto Sans TC", "JetBrains Mono", ui-monospace, sans-serif',
    description: '強化數據與工程可信度，適合自動化與技術品牌。',
    paperBg: '#FFFFFF',
    radiusPx: 2,
  },
};

export const BRAND_PRESETS: Record<
  BrandKitPresetId,
  {
    id: BrandKitPresetId;
    label: string;
    summary: string;
    kit: Omit<BrandKit, 'preferredTerms' | 'avoidedTerms' | 'contextToneNotes' | 'brandNotes'>;
  }
> = {
  'precision-mono': {
    id: 'precision-mono',
    label: '精密黑白',
    summary: '高對比單色秩序，俐落清楚',
    kit: {
      presetId: 'precision-mono',
      primaryHex: '#09090B',
      accentHex: '#2563EB',
      headingFontKey: 'modern-sans',
      bodyFontKey: 'modern-sans',
      voiceAxes: {
        formality: 4,
        accessibility: 7,
        sharpness: 5,
        warmth: 3,
        modernity: 8,
      },
    },
  },
  'editorial-warm': {
    id: 'editorial-warm',
    label: '暖編輯襯線',
    summary: '暖象牙紙搭配沉穩襯線標題',
    kit: {
      presetId: 'editorial-warm',
      primaryHex: '#1F1D1A',
      accentHex: '#9A3412',
      headingFontKey: 'editorial-serif',
      bodyFontKey: 'modern-sans',
      voiceAxes: {
        formality: 4,
        accessibility: 6,
        sharpness: 6,
        warmth: 6,
        modernity: 5,
      },
    },
  },
  'consulting-report': {
    id: 'consulting-report',
    label: '顧問報告',
    summary: '0–2px 利落邊框與深藍灰強調色',
    kit: {
      presetId: 'consulting-report',
      primaryHex: '#0F172A',
      accentHex: '#1D4ED8',
      headingFontKey: 'consulting-clean',
      bodyFontKey: 'consulting-clean',
      voiceAxes: {
        formality: 3,
        accessibility: 6,
        sharpness: 4,
        warmth: 2,
        modernity: 6,
      },
    },
  },
};

export const DEFAULT_BRAND_KIT: BrandKit = {
  ...BRAND_PRESETS['precision-mono'].kit,
  preferredTerms: [],
  avoidedTerms: [],
  contextToneNotes: '',
  brandNotes: '',
};

export function sanitizeHex(raw: unknown, fallback = '#09090B'): string {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  return HEX_REGEX.test(trimmed) ? trimmed.toUpperCase() : fallback;
}

export function sanitizeFontKey(
  raw: unknown,
  fallback: BrandFontKey = 'modern-sans',
): BrandFontKey {
  if (typeof raw === 'string' && raw in FONT_ALLOWLIST) {
    return raw as BrandFontKey;
  }
  return fallback;
}

export function resolveFontFamily(key: unknown): string {
  const safeKey = sanitizeFontKey(key);
  return FONT_ALLOWLIST[safeKey].cssFamily;
}

export function sanitizeLogoDataUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (/^data:image\/(png|webp|jpeg);base64,[A-Za-z0-9+/=]+$/.test(trimmed)) {
    return trimmed;
  }
  return null;
}

function clampAxis(val: unknown, fallback = 5): number {
  const num = Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(1, Math.min(10, Math.round(num)));
}

export function normalizeBrandKit(raw?: Partial<BrandKit> | null): BrandKit {
  const presetId: BrandKitPresetId =
    raw?.presetId && raw.presetId in BRAND_PRESETS
      ? raw.presetId
      : 'precision-mono';
  const preset = BRAND_PRESETS[presetId].kit;
  const axes = raw?.voiceAxes ?? preset.voiceAxes;
  return {
    presetId,
    primaryHex: sanitizeHex(raw?.primaryHex, preset.primaryHex),
    accentHex: sanitizeHex(raw?.accentHex, preset.accentHex),
    headingFontKey: sanitizeFontKey(raw?.headingFontKey, preset.headingFontKey),
    bodyFontKey: sanitizeFontKey(raw?.bodyFontKey, preset.bodyFontKey),
    voiceAxes: {
      formality: clampAxis(axes.formality, preset.voiceAxes.formality),
      accessibility: clampAxis(axes.accessibility, preset.voiceAxes.accessibility),
      sharpness: clampAxis(axes.sharpness, preset.voiceAxes.sharpness),
      warmth: clampAxis(axes.warmth, preset.voiceAxes.warmth),
      modernity: clampAxis(axes.modernity, preset.voiceAxes.modernity),
    },
    preferredTerms: Array.isArray(raw?.preferredTerms)
      ? raw.preferredTerms.map((t) => String(t).trim()).filter(Boolean)
      : [],
    avoidedTerms: Array.isArray(raw?.avoidedTerms)
      ? raw.avoidedTerms.map((t) => String(t).trim()).filter(Boolean)
      : [],
    contextToneNotes:
      typeof raw?.contextToneNotes === 'string' ? raw.contextToneNotes : '',
    brandNotes: typeof raw?.brandNotes === 'string' ? raw.brandNotes : '',
  };
}

function hexToRgb(hex: string): [number, number, number] {
  const safe = sanitizeHex(hex, '#09090B').slice(1);
  return [
    parseInt(safe.slice(0, 2), 16),
    parseInt(safe.slice(2, 4), 16),
    parseInt(safe.slice(4, 6), 16),
  ];
}

function linearizeChannel(value: number): number {
  const s = value / 255;
  return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

export function relativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex);
  return (
    0.2126 * linearizeChannel(r) +
    0.7152 * linearizeChannel(g) +
    0.0722 * linearizeChannel(b)
  );
}

export function contrastRatio(hexA: string, hexB: string): number {
  const lumA = relativeLuminance(hexA);
  const lumB = relativeLuminance(hexB);
  const lighter = Math.max(lumA, lumB);
  const darker = Math.min(lumA, lumB);
  return Number(((lighter + 0.05) / (darker + 0.05)).toFixed(2));
}

export interface BrandWcagReport {
  primaryHex: string;
  accentHex: string;
  textOnWhiteRatio: number;
  textOnWhitePassNormal: boolean;
  textOnWhitePassLarge: boolean;
  safeTextHex: string;
  buttonTextHex: '#FFFFFF' | '#09090B';
  buttonContrastRatio: number;
  dividerOnWhiteRatio: number;
  dividerPassPrint: boolean;
  safePrintDividerHex: string;
}

/**
 * 3-Layer WCAG 2.1 guardrails for Brand Kit outward deliverables:
 * 1) Body text on #FFFFFF >= 4.5:1 (large >= 3.0:1), else fallback #09090B
 * 2) Button foreground auto-picks higher contrast between #FFFFFF and #09090B
 * 3) Print divider on #FFFFFF >= 1.5:1, else fallback #18181B
 */
export function evaluateBrandKitWcag(
  primaryRaw: string,
  accentRaw: string,
): BrandWcagReport {
  const primaryHex = sanitizeHex(primaryRaw, '#09090B');
  const accentHex = sanitizeHex(accentRaw, '#2563EB');

  const textOnWhiteRatio = contrastRatio(primaryHex, '#FFFFFF');
  const textOnWhitePassNormal = textOnWhiteRatio >= 4.5;
  const textOnWhitePassLarge = textOnWhiteRatio >= 3.0;
  const safeTextHex = textOnWhitePassNormal ? primaryHex : '#09090B';

  const whiteOnPrimary = contrastRatio('#FFFFFF', primaryHex);
  const darkOnPrimary = contrastRatio('#09090B', primaryHex);
  const buttonTextHex: '#FFFFFF' | '#09090B' =
    whiteOnPrimary >= darkOnPrimary ? '#FFFFFF' : '#09090B';
  const buttonContrastRatio = Math.max(whiteOnPrimary, darkOnPrimary);

  const dividerOnWhiteRatio = contrastRatio(accentHex, '#FFFFFF');
  const dividerPassPrint = dividerOnWhiteRatio >= 1.5;
  const safePrintDividerHex = dividerPassPrint ? accentHex : '#18181B';

  return {
    primaryHex,
    accentHex,
    textOnWhiteRatio,
    textOnWhitePassNormal,
    textOnWhitePassLarge,
    safeTextHex,
    buttonTextHex,
    buttonContrastRatio,
    dividerOnWhiteRatio,
    dividerPassPrint,
    safePrintDividerHex,
  };
}

export interface ExtractedCssTokens {
  colors: string[];
  suggestedFontKey: BrandFontKey | null;
}

/**
 * Pure regex CSS / Design token parser. Zero eval, zero external fetch.
 */
export function parseCssTokensText(raw: string): ExtractedCssTokens {
  const matches = raw.match(/#[0-9a-fA-F]{6}\b/g) ?? [];
  const colors = Array.from(new Set(matches.map((m) => m.toUpperCase()))).slice(0, 12);

  const lower = raw.toLowerCase();
  let suggestedFontKey: BrandFontKey | null = null;
  if (lower.includes('serif') || lower.includes('noto serif') || lower.includes('georgia')) {
    suggestedFontKey = 'editorial-serif';
  } else if (lower.includes('jetbrains') || lower.includes('mono')) {
    suggestedFontKey = 'technical-mono';
  } else if (lower.includes('inter') || lower.includes('consulting')) {
    suggestedFontKey = 'consulting-clean';
  } else if (lower.includes('sans')) {
    suggestedFontKey = 'modern-sans';
  }

  return { colors, suggestedFontKey };
}

export function validateLogoFile(file: {
  name: string;
  type: string;
  size: number;
}): { ok: boolean; error?: string } {
  const lowerName = file.name.toLowerCase();
  const lowerType = file.type.toLowerCase();
  if (lowerName.endsWith('.svg') || lowerType.includes('svg')) {
    return {
      ok: false,
      error:
        '上傳已拒絕，系統不接受 SVG 檔案（防範腳本注入風險），請改傳 PNG、WebP 或 JPG 圖片。',
    };
  }
  const allowedTypes = ['image/png', 'image/webp', 'image/jpeg'];
  const allowedExt = ['.png', '.webp', '.jpg', '.jpeg'];
  if (
    !allowedTypes.includes(lowerType) &&
    !allowedExt.some((ext) => lowerName.endsWith(ext))
  ) {
    return {
      ok: false,
      error:
        '上傳已拒絕，檔案格式不支援，請選擇 PNG、WebP 或 JPG 格式的品牌 Logo。',
    };
  }
  if (file.size > 5 * 1024 * 1024) {
    return {
      ok: false,
      error:
        '上傳已拒絕，原始檔案超過 5MB 上限，請先縮小尺寸後再重新上傳。',
    };
  }
  return { ok: true };
}

export async function compressLogoImageToDataUrl(
  file: File,
): Promise<{ ok: boolean; asset?: BrandLogoAsset; error?: string }> {
  const check = validateLogoFile(file);
  if (!check.ok) return { ok: false, error: check.error };

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('圖片解碼失敗'));
      el.src = objectUrl;
    });

    const scale = img.width > MAX_LOGO_WIDTH ? MAX_LOGO_WIDTH / img.width : 1;
    const targetW = Math.max(1, Math.round(img.width * scale));
    const targetH = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return {
        ok: false,
        error: '壓縮失敗，瀏覽器不支援 Canvas 2D 畫布，請改用新版 Chrome 或 Safari 後重試。',
      };
    }
    ctx.drawImage(img, 0, 0, targetW, targetH);

    // Prefer WebP for smaller footprint, fall back to PNG if needed
    let mimeType: BrandLogoAsset['mimeType'] = 'image/webp';
    let dataUrl = canvas.toDataURL('image/webp', 0.85);
    if (!dataUrl.startsWith('data:image/webp')) {
      mimeType = 'image/png';
      dataUrl = canvas.toDataURL('image/png');
    }

    const estimateBytes = (url: string) => {
      const b64 = url.split(',')[1] ?? '';
      return Math.ceil((b64.length * 3) / 4);
    };

    let compressedBytes = estimateBytes(dataUrl);
    if (compressedBytes > MAX_LOGO_BYTES && mimeType === 'image/webp') {
      dataUrl = canvas.toDataURL('image/webp', 0.65);
      compressedBytes = estimateBytes(dataUrl);
    }
    if (compressedBytes > MAX_LOGO_BYTES) {
      return {
        ok: false,
        error: `壓縮後檔案仍為 ${Math.round(
          compressedBytes / 1024,
        )}KB（超過 120KB 上限），請裁切或簡化背景後重新上傳。`,
      };
    }

    return {
      ok: true,
      asset: {
        mimeType,
        dataUrl,
        originalBytes: file.size,
        compressedBytes,
        updatedAt: new Date().toISOString(),
      },
    };
  } catch {
    return {
      ok: false,
      error: '讀取圖片失敗，檔案可能已損毀，請重新輸出 PNG 或 JPG 後再上傳。',
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export interface VoiceMatrixRow {
  context: string;
  guidance: string;
}

export function buildVoiceMatrix(axes: BrandVoiceAxes): VoiceMatrixRow[] {
  const toneStyle =
    axes.formality >= 7
      ? '像熟識同行般親切對話'
      : axes.formality <= 3
        ? '沉穩敬語與精準書面用語'
        : '自然務實、專業不生硬';
  const depthStyle =
    axes.accessibility >= 7
      ? '用白話短句與具體數字，避免縮寫'
      : axes.accessibility <= 3
        ? '保留產業專業術語與方法論深度'
        : '關鍵結論白話化，必要處附術語說明';
  const edgeStyle =
    axes.sharpness <= 4
      ? '直接點破誤區與代價，節奏明快'
      : axes.sharpness >= 7
        ? '溫和客觀陳述事實，避免強烈對比'
        : '清楚指出差異，不誇大恐嚇';
  const emotionStyle =
    axes.warmth >= 7
      ? '先同理客戶日常壓力再提方案'
      : axes.warmth <= 3
        ? '以數字、流程與風險邊界為核心'
        : '適度同理情境，收束到可驗證依據';

  return [
    { context: '首頁主標', guidance: `${depthStyle}；5 秒內講清楚能解決什麼問題。` },
    { context: '廣告文案', guidance: `${edgeStyle}；禁止空泛形容詞與誇大承諾。` },
    { context: 'Email 主旨', guidance: `${toneStyle}；建議 18–26 字直述主題。` },
    { context: 'CTA 按鈕', guidance: '主動動詞＋明確名詞（例：預約 20 分鐘盤點）。' },
    { context: '客服回覆', guidance: `${emotionStyle}；遇報價與客訴立即交接真人。` },
  ];
}

export function buildCopyableVoicePrompt(brandName: string, kit: BrandKit): string {
  const lines = [
    `你是「${brandName}」的品牌內容編輯。`,
    `語氣座標（1–10）：正式–口語 ${kit.voiceAxes.formality}／專家–白話 ${kit.voiceAxes.accessibility}／犀利–內斂 ${kit.voiceAxes.sharpness}／理性–感性 ${kit.voiceAxes.warmth}／傳統–創新 ${kit.voiceAxes.modernity}。`,
  ];
  if (kit.preferredTerms.length > 0) {
    lines.push(`偏好用詞：${kit.preferredTerms.join('、')}`);
  }
  if (kit.avoidedTerms.length > 0) {
    lines.push(`避免用詞：${kit.avoidedTerms.join('、')}`);
  }
  if (kit.contextToneNotes.trim()) {
    lines.push(`補充語境：${kit.contextToneNotes.trim()}`);
  }
  lines.push('原則：使用繁體中文，寫給真實人類看，禁止浮誇行銷詞與沒有依據的數字。');
  return lines.join('\n');
}

export function detectAvoidedTerms(text: string, avoidedTerms: string[]): string[] {
  if (!text || avoidedTerms.length === 0) return [];
  const lower = text.toLowerCase();
  const hits: string[] = [];
  for (const raw of avoidedTerms) {
    const term = raw.trim();
    if (!term) continue;
    if (lower.includes(term.toLowerCase())) {
      hits.push(term);
    }
  }
  return Array.from(new Set(hits));
}
