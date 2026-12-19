import type {
  AdCampaignMetricRow,
  AdPerformanceSnapshot,
  AdSnapshotExcludedReasons,
  AdSnapshotPlatform,
  AdSnapshotSummaryMetrics,
} from '../types/salespilot';

export const MAX_CSV_BYTES = 5 * 1024 * 1024; // 5MB hard cap

export interface CsvParseStageReport {
  encoding: 'UTF-8' | 'UTF-8 BOM' | 'UTF-16LE' | 'UTF-16BE';
  delimiter: ',' | '\t';
  headerRowIndex: number;
  rawRowsCount: number;
  keptRowsCount: number;
  excludedReasons: AdSnapshotExcludedReasons;
  excludedRowsCount: number;
  detectedCurrency: string | null;
  currencyWarning: string | null;
  mixedResultWarning: string | null;
  overlapWarning: string | null;
  resultTypeNote: string | null;
}

export interface ParsedAdCsvResult {
  ok: boolean;
  error?: string;
  platform: AdSnapshotPlatform;
  reportName: string;
  dateStart: string | null;
  dateEnd: string | null;
  currency: string;
  fileHash: string;
  summaryMetrics: AdSnapshotSummaryMetrics;
  excludedRowsCount: number;
  excludedReasons: AdSnapshotExcludedReasons;
  resultTypeNote: string | null;
  warnings: string[];
  stageReport: CsvParseStageReport;
}

const SUMMARY_PATTERNS = [
  /^總計$/i,
  /^合計$/i,
  /^總和$/i,
  /^total\b/i,
  /^grand\s*total\b/i,
  /^all\s+campaigns?\b/i,
  /^total:\s*account\b/i,
  /^total:\s*campaigns?\b/i,
  /^total:\s*search\b/i,
  /^所有廣告活動$/i,
  /^帳戶總計$/i,
  /^廣告活動總計$/i,
];

const INACTIVE_STATUS_PATTERNS = [
  /paused/i,
  /removed/i,
  /archived/i,
  /inactive/i,
  /off/i,
  /deleted/i,
  /暫停/,
  /已暫停/,
  /移除/,
  /已移除/,
  /封存/,
  /關閉/,
  /未投放/,
  /停用/,
];

const HEADER_KEYWORDS = [
  'campaign',
  '廣告活動',
  '行銷活動',
  'spend',
  '花費',
  'cost',
  '費用',
  'impressions',
  '曝光',
  'clicks',
  '點擊',
  'conversions',
  '轉換',
  'results',
  '結果',
  'amount spent',
  '花費金額',
];

const NON_CONVERSION_RESULT_PATTERNS = [
  /link_click/i,
  /landing_page_view/i,
  /post_engagement/i,
  /page_engagement/i,
  /video_view/i,
  /thruplay/i,
  /reach/i,
  /impression/i,
  /profile_visit/i,
  /互動/,
  /點閱/,
  /連結點擊/,
  /觀看/,
  /觸及/,
  /曝光/,
  /按讚/,
];

const CONVERSION_RESULT_PATTERNS = [
  /purchase/i,
  /lead/i,
  /conversion/i,
  /complete_registration/i,
  /initiate_checkout/i,
  /add_to_cart/i,
  /購買/,
  /潛在顧客/,
  /名單/,
  /轉換/,
  /註冊/,
  /詢價/,
  /訂單/,
  /成效/,
];

export function decodeCsvBytes(bytes: Uint8Array): {
  text: string;
  encoding: CsvParseStageReport['encoding'];
} {
  if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xfe) {
    const decoder = new TextDecoder('utf-16le');
    return { text: decoder.decode(bytes.subarray(2)), encoding: 'UTF-16LE' };
  }
  if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) {
    const decoder = new TextDecoder('utf-16be');
    return { text: decoder.decode(bytes.subarray(2)), encoding: 'UTF-16BE' };
  }
  if (
    bytes.length >= 3 &&
    bytes[0] === 0xef &&
    bytes[1] === 0xbb &&
    bytes[2] === 0xbf
  ) {
    const decoder = new TextDecoder('utf-8');
    return { text: decoder.decode(bytes.subarray(3)), encoding: 'UTF-8 BOM' };
  }

  // Heuristic for BOM-less UTF-16LE (common in some Google Ads exports)
  if (bytes.length >= 4) {
    let nullOdd = 0;
    const sampleLen = Math.min(bytes.length, 64);
    for (let i = 1; i < sampleLen; i += 2) {
      if (bytes[i] === 0) nullOdd += 1;
    }
    if (nullOdd > sampleLen / 4) {
      const decoder = new TextDecoder('utf-16le');
      return { text: decoder.decode(bytes), encoding: 'UTF-16LE' };
    }
  }

  const decoder = new TextDecoder('utf-8');
  return { text: decoder.decode(bytes), encoding: 'UTF-8' };
}

function detectDelimiter(lines: string[]): ',' | '\t' {
  const sample = lines.slice(0, 12);
  let tabScore = 0;
  let commaScore = 0;
  for (const line of sample) {
    tabScore += (line.match(/\t/g) ?? []).length;
    commaScore += (line.match(/,/g) ?? []).length;
  }
  return tabScore > commaScore ? '\t' : ',';
}

export function parseDelimitedLine(line: string, delimiter: ',' | '\t'): string[] {
  const cells: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      cells.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
}

function parseAllRows(text: string, delimiter: ',' | '\t'): string[][] {
  const normalized = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentCell = '';
  let inQuotes = false;

  for (let i = 0; i < normalized.length; i += 1) {
    const ch = normalized[i];
    if (ch === '"') {
      if (inQuotes && normalized[i + 1] === '"') {
        currentCell += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      currentRow.push(currentCell.trim());
      currentCell = '';
    } else if (ch === '\n' && !inQuotes) {
      currentRow.push(currentCell.trim());
      if (currentRow.some((cell) => cell.length > 0)) {
        rows.push(currentRow);
      }
      currentRow = [];
      currentCell = '';
    } else {
      currentCell += ch;
    }
  }
  if (currentCell.length > 0 || currentRow.length > 0) {
    currentRow.push(currentCell.trim());
    if (currentRow.some((cell) => cell.length > 0)) {
      rows.push(currentRow);
    }
  }
  return rows;
}

function findHeaderRowIndex(rows: string[][]): number {
  const maxScan = Math.min(rows.length, 10);
  let bestIdx = 0;
  let bestScore = -1;

  for (let i = 0; i < maxScan; i += 1) {
    const row = rows[i];
    if (row.length < 2) continue;
    let score = 0;
    for (const cell of row) {
      const lower = cell.toLowerCase();
      if (HEADER_KEYWORDS.some((kw) => lower.includes(kw))) {
        score += 1;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestIdx = i;
    }
  }
  return bestIdx;
}

export function cleanNumber(raw: string | undefined): number {
  if (!raw) return 0;
  const trimmed = raw.trim();
  if (!trimmed || trimmed === '--' || trimmed === '—' || trimmed === '-' || trimmed.toLowerCase() === 'n/a') {
    return 0;
  }
  const cleaned = trimmed
    .replace(/NT\$/gi, '')
    .replace(/US\$/gi, '')
    .replace(/TWD|USD|HKD|JPY|EUR/gi, '')
    .replace(/[\$,%\s]/g, '')
    .replace(/,/g, '');
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? parsed : 0;
}

function normalizeHeader(h: string): string {
  return h.replace(/^\ufeff/, '').trim().toLowerCase();
}

function findColIndex(headers: string[], candidates: string[]): number {
  for (const cand of candidates) {
    const idx = headers.findIndex((h) => h === cand);
    if (idx >= 0) return idx;
  }
  for (const cand of candidates) {
    const idx = headers.findIndex((h) => h.includes(cand));
    if (idx >= 0) return idx;
  }
  return -1;
}

function detectCurrency(
  rows: string[][],
  headerRowIndex: number,
  headers: string[],
  spendCol: number,
  currencyCol: number,
): string | null {
  if (currencyCol >= 0) {
    for (let i = headerRowIndex + 1; i < rows.length; i += 1) {
      const code = (rows[i][currencyCol] ?? '').trim().toUpperCase();
      if (/^[A-Z]{3}$/.test(code)) return code;
    }
  }

  const spendHeader = spendCol >= 0 ? (rows[headerRowIndex][spendCol] ?? '') : '';
  const headerBlob = `${headers.join(' ')} ${spendHeader}`.toUpperCase();
  if (headerBlob.includes('TWD') || headerBlob.includes('NT$')) return 'TWD';
  if (headerBlob.includes('USD') || headerBlob.includes('US$')) return 'USD';
  if (headerBlob.includes('HKD')) return 'HKD';
  if (headerBlob.includes('JPY')) return 'JPY';

  if (spendCol >= 0) {
    for (let i = headerRowIndex + 1; i < Math.min(rows.length, headerRowIndex + 15); i += 1) {
      const val = (rows[i][spendCol] ?? '').toUpperCase();
      if (val.includes('NT$') || val.includes('TWD')) return 'TWD';
      if (val.includes('US$') || val.includes('USD')) return 'USD';
    }
  }

  return null;
}

function extractDateRangeFromLines(
  rows: string[][],
  headerRowIndex: number,
  dateStartCol: number,
  dateEndCol: number,
): { dateStart: string | null; dateEnd: string | null } {
  const dateRegex = /\b(20\d{2})[-/.](\d{1,2})[-/.](\d{1,2})\b/g;
  const dates: string[] = [];

  const pad = (n: string) => n.padStart(2, '0');

  if (dateStartCol >= 0 || dateEndCol >= 0) {
    for (let i = headerRowIndex + 1; i < rows.length; i += 1) {
      const sRaw = dateStartCol >= 0 ? (rows[i][dateStartCol] ?? '') : '';
      const eRaw = dateEndCol >= 0 ? (rows[i][dateEndCol] ?? '') : '';
      for (const raw of [sRaw, eRaw]) {
        const m = raw.match(/(20\d{2})[-/.](\d{1,2})[-/.](\d{1,2})/);
        if (m) dates.push(`${m[1]}-${pad(m[2])}-${pad(m[3])}`);
      }
    }
  }

  if (dates.length === 0) {
    for (let i = 0; i < headerRowIndex; i += 1) {
      const joined = rows[i].join(' ');
      let match: RegExpExecArray | null;
      dateRegex.lastIndex = 0;
      while ((match = dateRegex.exec(joined)) !== null) {
        dates.push(`${match[1]}-${pad(match[2])}-${pad(match[3])}`);
      }
    }
  }

  if (dates.length === 0) return { dateStart: null, dateEnd: null };
  dates.sort();
  return {
    dateStart: dates[0],
    dateEnd: dates[dates.length - 1],
  };
}

function detectPlatform(
  explicitPlatform: AdSnapshotPlatform | 'auto',
  headers: string[],
  rawTopLines: string,
): AdSnapshotPlatform {
  if (explicitPlatform !== 'auto') return explicitPlatform;
  const blob = `${rawTopLines} ${headers.join(' ')}`.toLowerCase();
  if (
    blob.includes('amount spent') ||
    blob.includes('result indicator') ||
    blob.includes('結果類型') ||
    blob.includes('花費金額') ||
    blob.includes('frequency') ||
    blob.includes('頻率') ||
    blob.includes('meta') ||
    blob.includes('facebook')
  ) {
    return 'meta';
  }
  if (
    blob.includes('google') ||
    blob.includes('conv. value') ||
    blob.includes('轉換價值') ||
    blob.includes('campaign status') ||
    blob.includes('廣告活動狀態') ||
    blob.includes('search')
  ) {
    return 'google';
  }
  return 'other';
}

function isSummaryRow(campaignName: string): boolean {
  const trimmed = campaignName.trim();
  if (!trimmed) return true;
  if (trimmed === '--' || trimmed === '—') return true;
  return SUMMARY_PATTERNS.some((re) => re.test(trimmed));
}

function isInactiveStatus(status: string): boolean {
  if (!status) return false;
  return INACTIVE_STATUS_PATTERNS.some((re) => re.test(status.trim()));
}

export async function computeSha256Hex(bytes: Uint8Array): Promise<string> {
  if (typeof globalThis.crypto !== 'undefined' && globalThis.crypto.subtle) {
    const copy = new Uint8Array(bytes.byteLength);
    copy.set(bytes);
    const hashBuffer = await globalThis.crypto.subtle.digest('SHA-256', copy.buffer);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
  }
  // Deterministic non-crypto fallback only for environments without SubtleCrypto
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < bytes.length; i += 1) {
    h1 ^= bytes[i];
    h1 = Math.imul(h1, 0x01000193) >>> 0;
    h2 ^= bytes[bytes.length - 1 - i];
    h2 = Math.imul(h2, 0x85ebca6b) >>> 0;
  }
  return `${h1.toString(16).padStart(8, '0')}${h2.toString(16).padStart(8, '0')}${bytes.length
    .toString(16)
    .padStart(8, '0')}`;
}

export function detectDateOverlap(
  platform: AdSnapshotPlatform,
  dateStart: string | null,
  dateEnd: string | null,
  existingSnapshots: AdPerformanceSnapshot[],
): AdPerformanceSnapshot | null {
  if (!dateStart || !dateEnd) return null;
  for (const snap of existingSnapshots) {
    if (snap.platform !== platform || !snap.dateStart || !snap.dateEnd) continue;
    if (dateStart <= snap.dateEnd && dateEnd >= snap.dateStart) {
      return snap;
    }
  }
  return null;
}

export async function parseAdReportCsvBytes(params: {
  bytes: Uint8Array;
  fileName: string;
  platformHint?: AdSnapshotPlatform | 'auto';
  expectedCurrency?: string;
  existingSnapshots?: AdPerformanceSnapshot[];
}): Promise<ParsedAdCsvResult> {
  const {
    bytes,
    fileName,
    platformHint = 'auto',
    expectedCurrency = 'TWD',
    existingSnapshots = [],
  } = params;

  const emptySummary: AdSnapshotSummaryMetrics = {
    totalSpend: 0,
    totalImpressions: 0,
    totalClicks: 0,
    totalConversions: 0,
    totalConversionValue: 0,
    blendedRoas: null,
    blendedCtrPct: 0,
    hasMixedResultTypes: false,
    resultTypesDetected: [],
    campaigns: [],
  };

  if (bytes.byteLength === 0) {
    return {
      ok: false,
      error: 'CSV 讀取失敗，檔案內容為空，請重新自廣告後台匯出後再上傳。',
      platform: platformHint === 'auto' ? 'other' : platformHint,
      reportName: fileName,
      dateStart: null,
      dateEnd: null,
      currency: expectedCurrency,
      fileHash: '',
      summaryMetrics: emptySummary,
      excludedRowsCount: 0,
      excludedReasons: { summaryRows: 0, inactiveRows: 0 },
      resultTypeNote: null,
      warnings: [],
      stageReport: {
        encoding: 'UTF-8',
        delimiter: ',',
        headerRowIndex: 0,
        rawRowsCount: 0,
        keptRowsCount: 0,
        excludedReasons: { summaryRows: 0, inactiveRows: 0 },
        excludedRowsCount: 0,
        detectedCurrency: null,
        currencyWarning: null,
        mixedResultWarning: null,
        overlapWarning: null,
        resultTypeNote: null,
      },
    };
  }

  if (bytes.byteLength > MAX_CSV_BYTES) {
    return {
      ok: false,
      error: 'CSV 檔案超過 5MB 上限，請縮小日期區間或只匯出「廣告活動層級」報表後重試。',
      platform: platformHint === 'auto' ? 'other' : platformHint,
      reportName: fileName,
      dateStart: null,
      dateEnd: null,
      currency: expectedCurrency,
      fileHash: '',
      summaryMetrics: emptySummary,
      excludedRowsCount: 0,
      excludedReasons: { summaryRows: 0, inactiveRows: 0 },
      resultTypeNote: null,
      warnings: [],
      stageReport: {
        encoding: 'UTF-8',
        delimiter: ',',
        headerRowIndex: 0,
        rawRowsCount: 0,
        keptRowsCount: 0,
        excludedReasons: { summaryRows: 0, inactiveRows: 0 },
        excludedRowsCount: 0,
        detectedCurrency: null,
        currencyWarning: null,
        mixedResultWarning: null,
        overlapWarning: null,
        resultTypeNote: null,
      },
    };
  }

  const fileHash = await computeSha256Hex(bytes);
  const { text, encoding } = decodeCsvBytes(bytes);
  const previewLines = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
  const delimiter = detectDelimiter(previewLines);
  const rows = parseAllRows(text, delimiter);

  if (rows.length < 2) {
    return {
      ok: false,
      error: 'CSV 解析失敗，找不到表頭與資料列，請確認下載的是活動成效報表或先下載標準空白範例。',
      platform: platformHint === 'auto' ? 'other' : platformHint,
      reportName: fileName,
      dateStart: null,
      dateEnd: null,
      currency: expectedCurrency,
      fileHash,
      summaryMetrics: emptySummary,
      excludedRowsCount: 0,
      excludedReasons: { summaryRows: 0, inactiveRows: 0 },
      resultTypeNote: null,
      warnings: [],
      stageReport: {
        encoding,
        delimiter,
        headerRowIndex: 0,
        rawRowsCount: rows.length,
        keptRowsCount: 0,
        excludedReasons: { summaryRows: 0, inactiveRows: 0 },
        excludedRowsCount: 0,
        detectedCurrency: null,
        currencyWarning: null,
        mixedResultWarning: null,
        overlapWarning: null,
        resultTypeNote: null,
      },
    };
  }

  const headerRowIndex = findHeaderRowIndex(rows);
  const rawHeaderRow = rows[headerRowIndex];
  const headers = rawHeaderRow.map(normalizeHeader);
  const topLinesText = rows
    .slice(0, headerRowIndex)
    .map((r) => r.join(' '))
    .join(' ');
  const platform = detectPlatform(platformHint, headers, topLinesText);

  const colCampaign = findColIndex(headers, [
    'campaign name',
    'campaign',
    '廣告活動名稱',
    '行銷活動名稱',
    '廣告活動',
    '行銷活動',
  ]);
  const colStatus = findColIndex(headers, [
    'campaign status',
    'campaign delivery',
    'delivery status',
    'status',
    '廣告活動狀態',
    '投遞狀態',
    '狀態',
  ]);
  const colResultType = findColIndex(headers, [
    'result indicator',
    'result type',
    '結果類型',
    '成效指標',
    '成果類型',
  ]);
  const colSpend = findColIndex(headers, [
    'amount spent',
    'amount spent (twd)',
    'amount spent (usd)',
    'cost',
    'spend',
    '花費金額',
    '費用',
    '花費',
  ]);
  const colImpressions = findColIndex(headers, ['impressions', '曝光次數', '曝光']);
  const colClicks = findColIndex(headers, [
    'link clicks',
    'clicks (all)',
    'clicks',
    '連結點擊次數',
    '點擊次數',
    '點擊',
  ]);
  const colConversions = findColIndex(headers, [
    'results',
    'purchases',
    'conversions',
    'all conv.',
    '結果',
    '成果',
    '購買次數',
    '轉換',
    '轉換次數',
  ]);
  const colConvValue = findColIndex(headers, [
    'purchases conversion value',
    'conversion value',
    'conv. value',
    'value',
    '轉換價值',
    '購買轉換價值',
    '營收價值',
  ]);
  const colCtr = findColIndex(headers, [
    'ctr (link click-through rate)',
    'ctr (all)',
    'ctr',
    '點閱率',
    '點擊率',
  ]);
  const colFrequency = findColIndex(headers, ['frequency', '頻率']);
  const colCurrency = findColIndex(headers, ['currency', 'currency code', '幣別', '貨幣']);
  const colDateStart = findColIndex(headers, ['reporting starts', 'start date', '開始日期', '報告開始日期']);
  const colDateEnd = findColIndex(headers, ['reporting ends', 'end date', '結束日期', '報告結束日期']);

  if (colCampaign < 0 || colSpend < 0) {
    return {
      ok: false,
      error:
        'CSV 欄位無法辨識，缺少「活動名稱（Campaign）」或「花費（Cost / Amount spent）」欄位，請改用標準欄位匯出後重試。',
      platform,
      reportName: fileName,
      dateStart: null,
      dateEnd: null,
      currency: expectedCurrency,
      fileHash,
      summaryMetrics: emptySummary,
      excludedRowsCount: 0,
      excludedReasons: { summaryRows: 0, inactiveRows: 0 },
      resultTypeNote: null,
      warnings: [],
      stageReport: {
        encoding,
        delimiter,
        headerRowIndex,
        rawRowsCount: rows.length - headerRowIndex - 1,
        keptRowsCount: 0,
        excludedReasons: { summaryRows: 0, inactiveRows: 0 },
        excludedRowsCount: 0,
        detectedCurrency: null,
        currencyWarning: null,
        mixedResultWarning: null,
        overlapWarning: null,
        resultTypeNote: null,
      },
    };
  }

  const duplicateMatch = existingSnapshots.find((s) => s.fileHash === fileHash);
  if (duplicateMatch) {
    return {
      ok: false,
      error: `上傳已阻擋，此檔案內容與既有快照「${duplicateMatch.reportName}」（${duplicateMatch.createdAt.slice(
        0,
        10,
      )}）完全相同（SHA-256 重複），請勿重複匯入或改選新日期區間報表。`,
      platform,
      reportName: fileName,
      dateStart: duplicateMatch.dateStart,
      dateEnd: duplicateMatch.dateEnd,
      currency: duplicateMatch.currency,
      fileHash,
      summaryMetrics: emptySummary,
      excludedRowsCount: 0,
      excludedReasons: { summaryRows: 0, inactiveRows: 0 },
      resultTypeNote: null,
      warnings: [],
      stageReport: {
        encoding,
        delimiter,
        headerRowIndex,
        rawRowsCount: rows.length - headerRowIndex - 1,
        keptRowsCount: 0,
        excludedReasons: { summaryRows: 0, inactiveRows: 0 },
        excludedRowsCount: 0,
        detectedCurrency: null,
        currencyWarning: null,
        mixedResultWarning: null,
        overlapWarning: null,
        resultTypeNote: null,
      },
    };
  }

  const detectedCurrency = detectCurrency(
    rows,
    headerRowIndex,
    headers,
    colSpend,
    colCurrency,
  );
  const currency = detectedCurrency ?? expectedCurrency;
  const warnings: string[] = [];
  let currencyWarning: string | null = null;
  if (detectedCurrency && detectedCurrency !== expectedCurrency) {
    currencyWarning = `幣別不一致：CSV 偵測為 ${detectedCurrency}，但企業大腦設定為 ${expectedCurrency}，系統不會自動混加，請確認匯率或統一幣別後解讀。`;
    warnings.push(currencyWarning);
  }

  const { dateStart, dateEnd } = extractDateRangeFromLines(
    rows,
    headerRowIndex,
    colDateStart,
    colDateEnd,
  );

  const overlapping = detectDateOverlap(platform, dateStart, dateEnd, existingSnapshots);
  let overlapWarning: string | null = null;
  if (overlapping) {
    overlapWarning = `日期區間重疊：此報表（${dateStart}–${dateEnd}）與既有 ${platform.toUpperCase()} 快照「${overlapping.reportName}」（${overlapping.dateStart}–${overlapping.dateEnd}）重疊，檢視總體花費時請避免重複計算。`;
    warnings.push(overlapWarning);
  }

  const excludedReasons: AdSnapshotExcludedReasons = {
    summaryRows: 0,
    inactiveRows: 0,
  };
  const campaigns: AdCampaignMetricRow[] = [];
  const resultTypesSet = new Set<string>();
  let hasNonConversionResult = false;

  const dataRows = rows.slice(headerRowIndex + 1);
  for (const row of dataRows) {
    const campaignName = (row[colCampaign] ?? '').trim();
    if (isSummaryRow(campaignName)) {
      excludedReasons.summaryRows += 1;
      continue;
    }

    const status = colStatus >= 0 ? (row[colStatus] ?? '').trim() : 'active';
    if (isInactiveStatus(status)) {
      excludedReasons.inactiveRows += 1;
      continue;
    }

    const spend = cleanNumber(row[colSpend]);
    const impressions = colImpressions >= 0 ? Math.round(cleanNumber(row[colImpressions])) : 0;
    const clicks = colClicks >= 0 ? Math.round(cleanNumber(row[colClicks])) : 0;
    const conversions = colConversions >= 0 ? cleanNumber(row[colConversions]) : 0;
    const conversionValue = colConvValue >= 0 ? cleanNumber(row[colConvValue]) : 0;
    const frequencyRaw = colFrequency >= 0 ? (row[colFrequency] ?? '').trim() : '';
    const frequency =
      frequencyRaw && frequencyRaw !== '--' && frequencyRaw !== '—'
        ? cleanNumber(frequencyRaw)
        : null;
    const resultType =
      colResultType >= 0 ? (row[colResultType] ?? '').trim() : '';

    if (resultType) {
      resultTypesSet.add(resultType);
      if (NON_CONVERSION_RESULT_PATTERNS.some((re) => re.test(resultType))) {
        hasNonConversionResult = true;
      }
    }

    const ctrPct =
      colCtr >= 0 && (row[colCtr] ?? '').trim() && (row[colCtr] ?? '').trim() !== '--'
        ? Number(cleanNumber(row[colCtr]).toFixed(2))
        : impressions > 0
          ? Number(((clicks / impressions) * 100).toFixed(2))
          : 0;

    const cpa = conversions > 0 ? Number((spend / conversions).toFixed(2)) : null;
    const roas = spend > 0 && conversionValue > 0 ? Number((conversionValue / spend).toFixed(2)) : null;
    const isRetargeting = /retarget|remarket|再行銷|舊客|暖受眾|rtg/i.test(campaignName);

    campaigns.push({
      campaignName,
      status: status || 'active',
      resultType,
      spend,
      impressions,
      clicks,
      conversions,
      conversionValue,
      ctrPct,
      frequency,
      cpa,
      roas,
      isRetargeting,
    });
  }

  const resultTypesDetected = Array.from(resultTypesSet);
  const hasConversionResult = resultTypesDetected.some((rt) =>
    CONVERSION_RESULT_PATTERNS.some((re) => re.test(rt)),
  );
  const hasMixedResultTypes =
    resultTypesDetected.length > 1 || (hasNonConversionResult && !hasConversionResult && resultTypesDetected.length > 0);

  let mixedResultWarning: string | null = null;
  let resultTypeNote: string | null = null;
  if (hasMixedResultTypes) {
    mixedResultWarning = `非成交目標不可與購買 CPA 混算：偵測到成果類型（${resultTypesDetected.join(
      '、',
    )}），系統已關閉自動「建議加碼」燈號，請先拆分購買／名單報表再判斷。`;
    warnings.push(mixedResultWarning);
    resultTypeNote = 'mixed_warning';
  } else if (hasNonConversionResult) {
    mixedResultWarning = `非成交目標不可與購買 CPA 混算：本報表結果類型為「${resultTypesDetected[0]}」，屬於流量或互動指標，不可直接套用成交 CPA 評估。`;
    warnings.push(mixedResultWarning);
    resultTypeNote = 'mixed_warning';
  } else if (resultTypesDetected.length === 1) {
    const first = resultTypesDetected[0].toLowerCase();
    if (first.includes('purchase') || first.includes('購買')) resultTypeNote = 'purchase';
    else if (first.includes('lead') || first.includes('名單') || first.includes('潛在')) {
      resultTypeNote = 'lead';
    } else {
      resultTypeNote = resultTypesDetected[0];
    }
  } else {
    resultTypeNote = platform === 'google' ? 'purchase' : null;
  }

  const totalSpend = Number(campaigns.reduce((s, c) => s + c.spend, 0).toFixed(2));
  const totalImpressions = campaigns.reduce((s, c) => s + c.impressions, 0);
  const totalClicks = campaigns.reduce((s, c) => s + c.clicks, 0);
  const totalConversions = Number(
    campaigns.reduce((s, c) => s + c.conversions, 0).toFixed(2),
  );
  const totalConversionValue = Number(
    campaigns.reduce((s, c) => s + c.conversionValue, 0).toFixed(2),
  );
  const blendedRoas =
    totalSpend > 0 && totalConversionValue > 0
      ? Number((totalConversionValue / totalSpend).toFixed(2))
      : null;
  const blendedCtrPct =
    totalImpressions > 0 ? Number(((totalClicks / totalImpressions) * 100).toFixed(2)) : 0;

  const excludedRowsCount = excludedReasons.summaryRows + excludedReasons.inactiveRows;

  return {
    ok: true,
    platform,
    reportName: fileName,
    dateStart,
    dateEnd,
    currency,
    fileHash,
    summaryMetrics: {
      totalSpend,
      totalImpressions,
      totalClicks,
      totalConversions,
      totalConversionValue,
      blendedRoas,
      blendedCtrPct,
      hasMixedResultTypes: Boolean(mixedResultWarning),
      resultTypesDetected,
      campaigns,
    },
    excludedRowsCount,
    excludedReasons,
    resultTypeNote,
    warnings,
    stageReport: {
      encoding,
      delimiter,
      headerRowIndex,
      rawRowsCount: dataRows.length,
      keptRowsCount: campaigns.length,
      excludedReasons,
      excludedRowsCount,
      detectedCurrency,
      currencyWarning,
      mixedResultWarning,
      overlapWarning,
      resultTypeNote,
    },
  };
}

export function generateBlankSampleCsv(): string {
  const header =
    'Campaign name,Campaign delivery,Result indicator,Reporting starts,Reporting ends,Amount spent (TWD),Impressions,Clicks,Results,Purchase conversion value,Frequency,Currency';
  const noteRow =
    '#欄位說明：活動名稱（不含總計列）,投遞狀態（active / paused）,結果類型（purchase / lead）,開始日期 YYYY-MM-DD,結束日期 YYYY-MM-DD,花費金額（純數字）,曝光次數,點擊次數,轉換筆數,轉換價值金額,頻率（Meta 選填）,幣別代碼 TWD';
  return `\uFEFF${header}\n${noteRow}\n`;
}
