import { contrastRatio, sanitizeHex } from './brandKit';

export const MAX_FRAMER_FILE_BYTES = 10 * 1024 * 1024; // 10MB
export const MAX_FRAMER_TOTAL_PIXELS = 40_000_000; // 40MP

export type FramerLayout = 'browser' | 'mobile_9_16' | 'before_after';
export type FramerFitMode = 'contain' | 'cover';

export interface CalloutPin {
  id: 1 | 2 | 3;
  enabled: boolean;
  xPct: number; // 0..100
  yPct: number; // 0..100
  label: string;
}

export interface MagicBytesValidationResult {
  ok: boolean;
  detectedMime?: 'image/png' | 'image/jpeg' | 'image/webp';
  error?: string;
}

/**
 * Pure Magic Bytes header verification for PNG, JPEG, and WebP.
 * Strictly blocks SVG / disguised executables / mismatched MIME headers.
 */
export function verifyImageMagicBytes(bytes: Uint8Array): MagicBytesValidationResult {
  if (bytes.length < 12) {
    return {
      ok: false,
      error: '檔案讀取失敗，檔案內容過短或已損毀，請改選有效之 PNG、JPG 或 WebP 圖片。',
    };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return { ok: true, detectedMime: 'image/png' };
  }

  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { ok: true, detectedMime: 'image/jpeg' };
  }

  // WebP: RIFF....WEBP
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return { ok: true, detectedMime: 'image/webp' };
  }

  return {
    ok: false,
    error:
      '上傳已拒絕，檔案實際檔頭（Magic Bytes）並非合法的 PNG、JPEG 或 WebP 圖片，請勿修改副檔名偽裝格式。',
  };
}

export function validateScreenshotFileMeta(meta: {
  name: string;
  type: string;
  size: number;
}): { ok: boolean; error?: string } {
  const lowerName = meta.name.toLowerCase();
  const lowerType = meta.type.toLowerCase();

  if (
    lowerName.endsWith('.svg') ||
    lowerName.endsWith('.svgz') ||
    lowerType.includes('svg')
  ) {
    return {
      ok: false,
      error:
        '上傳已拒絕，系統封鎖 SVG / SVGZ 向量檔以防腳本注入風險，請改用 PNG、JPEG 或 WebP 截圖。',
    };
  }

  const allowedMimes = ['image/png', 'image/jpeg', 'image/webp'];
  if (!allowedMimes.includes(lowerType)) {
    return {
      ok: false,
      error:
        '上傳已拒絕，僅接受 MIME 為 PNG、JPEG 或 WebP 的點陣圖片，請確認檔案格式後重試。',
    };
  }

  if (meta.size <= 0) {
    return {
      ok: false,
      error: '上傳已拒絕，檔案為空（0 bytes），請重新擷取畫面後再上傳。',
    };
  }

  if (meta.size > MAX_FRAMER_FILE_BYTES) {
    return {
      ok: false,
      error: `上傳已拒絕，檔案大小超過 10MB 上限（目前約 ${(
        meta.size /
        (1024 * 1024)
      ).toFixed(1)}MB），請先壓縮後再上傳。`,
    };
  }

  return { ok: true };
}

export async function validateScreenshotFileFull(
  file: File,
): Promise<MagicBytesValidationResult> {
  const metaCheck = validateScreenshotFileMeta({
    name: file.name,
    type: file.type,
    size: file.size,
  });
  if (!metaCheck.ok) return { ok: false, error: metaCheck.error };

  const headerSlice = await file.slice(0, 16).arrayBuffer();
  return verifyImageMagicBytes(new Uint8Array(headerSlice));
}

export function validateDecodedPixelBudget(
  width: number,
  height: number,
): { ok: boolean; error?: string } {
  const total = Math.max(0, width) * Math.max(0, height);
  if (total <= 0) {
    return {
      ok: false,
      error: '圖片解碼失敗，長寬尺寸為 0，請改傳有效截圖。',
    };
  }
  if (total > MAX_FRAMER_TOTAL_PIXELS) {
    return {
      ok: false,
      error: `圖片解析度過高（${width}×${height}，超過 4,000 萬像素上限），為避免手機端記憶體不足，請縮小尺寸後再上傳。`,
    };
  }
  return { ok: true };
}

/**
 * Computes WCAG-safe foreground, muted subtitle, and pin badge colors
 * for ANY framer canvas background (#FAFAFA, #FFFFFF, #171717, or brand_kit primary).
 */
export function resolveFramerContrastPalette(bgRaw: string): {
  backgroundHex: string;
  titleHex: '#FFFFFF' | '#09090B';
  mutedHex: string;
  badgeBgHex: '#FFFFFF' | '#09090B';
  badgeTextHex: '#FFFFFF' | '#09090B';
  borderHex: string;
  contrastWithWhite: number;
  contrastWithDark: number;
} {
  const backgroundHex = sanitizeHex(bgRaw, '#FAFAFA');
  const contrastWithWhite = contrastRatio('#FFFFFF', backgroundHex);
  const contrastWithDark = contrastRatio('#09090B', backgroundHex);
  const useWhiteInk = contrastWithWhite >= contrastWithDark;

  return {
    backgroundHex,
    titleHex: useWhiteInk ? '#FFFFFF' : '#09090B',
    mutedHex: useWhiteInk ? '#D4D4D8' : '#52525B',
    badgeBgHex: useWhiteInk ? '#FFFFFF' : '#09090B',
    badgeTextHex: useWhiteInk ? '#09090B' : '#FFFFFF',
    borderHex: useWhiteInk ? '#3F3F46' : '#E4E4E7',
    contrastWithWhite,
    contrastWithDark,
  };
}
