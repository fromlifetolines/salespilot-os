import rawChecklist from '../data/trackingChecklist.json';
import type {
  TrackingConfig,
  TrackingHealthCheckRecord,
  TrackingHealthStatus,
  TrackingIdentifiers,
} from '../types/salespilot';

export interface TrackingPublicIdFieldDef {
  key: keyof TrackingIdentifiers;
  bossLabel: string;
  expertLabel: string;
  placeholder: string;
  formatHint: string;
}

export interface TrackingChecklistItemDef {
  id: string;
  defaultStatus: TrackingHealthStatus;
  bossTitle: string;
  bossDescription: string;
  expertTitle: string;
  expertThreshold: string;
  howToCheck: string;
}

export interface TrackingChecklistCatalog {
  version: string;
  honestStatusBanner: string;
  publicIdFields: TrackingPublicIdFieldDef[];
  checklist: TrackingChecklistItemDef[];
}

export const TRACKING_CHECKLIST: TrackingChecklistCatalog =
  rawChecklist as TrackingChecklistCatalog;

export const SECRET_WARNING_TEXT =
  '偵測到疑似密鑰或非公開格式，請勿將任何 Token 貼入前端';

export const PUBLIC_ID_REGEX: Record<keyof TrackingIdentifiers, RegExp> = {
  ga4_measurement_id: /^G-[A-Z0-9]{6,12}$/,
  gtm_container_id: /^GTM-[A-Z0-9]{5,10}$/,
  meta_pixel_id: /^\d{10,20}$/,
  google_ads_conversion_id: /^AW-\d{6,14}$/,
};

const SUSPECTED_SECRET_PATTERNS: readonly RegExp[] = [
  /EAA/i,
  /ya29\./i,
  /sb_secret_/i,
  /sk-[A-Za-z0-9]/i,
  /[0-9a-fA-F]{32,}/,
];

export const EMPTY_TRACKING_IDENTIFIERS: TrackingIdentifiers = {
  ga4_measurement_id: '',
  gtm_container_id: '',
  meta_pixel_id: '',
  google_ads_conversion_id: '',
};

export const DEMO_TRACKING_STORAGE_PREFIX = 'salespilot_tracking_demo_v1:';

export function getDemoTrackingStorageKey(tenantKey: string): string {
  return `${DEMO_TRACKING_STORAGE_PREFIX}${tenantKey.trim() || 'default'}`;
}

export function createDefaultTrackingConfig(tenantKey: string): TrackingConfig {
  const healthChecks: Record<string, TrackingHealthCheckRecord> = {};
  for (const item of TRACKING_CHECKLIST.checklist) {
    healthChecks[item.id] = {
      status: 'pending',
      measuredValue: '',
      checkedAt: '',
    };
  }
  return {
    tenantKey,
    identifiers: { ...EMPTY_TRACKING_IDENTIFIERS },
    healthChecks,
  };
}

export function mergeTrackingConfig(
  tenantKey: string,
  partial?: Partial<{
    identifiers: Partial<TrackingIdentifiers>;
    healthChecks: Record<string, Partial<TrackingHealthCheckRecord>>;
    updatedAt?: string;
  }> | null,
): TrackingConfig {
  const base = createDefaultTrackingConfig(tenantKey);
  if (!partial || typeof partial !== 'object') return base;

  const ids = partial.identifiers ?? {};
  base.identifiers = {
    ga4_measurement_id:
      typeof ids.ga4_measurement_id === 'string' ? ids.ga4_measurement_id : '',
    gtm_container_id:
      typeof ids.gtm_container_id === 'string' ? ids.gtm_container_id : '',
    meta_pixel_id: typeof ids.meta_pixel_id === 'string' ? ids.meta_pixel_id : '',
    google_ads_conversion_id:
      typeof ids.google_ads_conversion_id === 'string' ? ids.google_ads_conversion_id : '',
  };

  if (partial.healthChecks && typeof partial.healthChecks === 'object') {
    for (const item of TRACKING_CHECKLIST.checklist) {
      const incoming = partial.healthChecks[item.id];
      if (!incoming || typeof incoming !== 'object') continue;
      const status: TrackingHealthStatus =
        incoming.status === 'passed' || incoming.status === 'failed'
          ? incoming.status
          : 'pending';
      base.healthChecks[item.id] = {
        status,
        measuredValue:
          typeof incoming.measuredValue === 'string' ? incoming.measuredValue : '',
        checkedAt: typeof incoming.checkedAt === 'string' ? incoming.checkedAt : '',
      };
    }
  }

  if (typeof partial.updatedAt === 'string') {
    base.updatedAt = partial.updatedAt;
  }

  return base;
}

export function loadDemoTrackingConfig(tenantKey: string): TrackingConfig {
  if (typeof window === 'undefined') {
    return createDefaultTrackingConfig(tenantKey);
  }
  try {
    const raw = window.localStorage.getItem(getDemoTrackingStorageKey(tenantKey));
    if (!raw) return createDefaultTrackingConfig(tenantKey);
    const parsed = JSON.parse(raw) as Partial<TrackingConfig>;
    return mergeTrackingConfig(tenantKey, parsed);
  } catch {
    return createDefaultTrackingConfig(tenantKey);
  }
}

export function saveDemoTrackingConfig(config: TrackingConfig): TrackingConfig {
  const next: TrackingConfig = {
    ...mergeTrackingConfig(config.tenantKey, config),
    updatedAt: new Date().toISOString(),
  };
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(
        getDemoTrackingStorageKey(config.tenantKey),
        JSON.stringify(next),
      );
    } catch {
      // Ignore storage quota issues
    }
  }
  return next;
}

export interface IdentifierValidationResult {
  ok: boolean;
  isSuspectedSecret: boolean;
  error?: string;
}

/**
 * Dual guardrail:
 * 1) Blocks any suspected secret / token pattern (EAA, ya29., sb_secret_, sk-, >=32 hex, whitespace).
 * 2) Allows empty '', otherwise enforces strict positive public ID regex allowlist.
 */
export function validateTrackingIdentifier(
  key: keyof TrackingIdentifiers,
  rawValue: string,
): IdentifierValidationResult {
  if (rawValue === '') {
    return { ok: true, isSuspectedSecret: false };
  }

  if (/\s/.test(rawValue)) {
    return {
      ok: false,
      isSuspectedSecret: true,
      error: `${SECRET_WARNING_TEXT}（不可包含空白字元）。`,
    };
  }

  if (rawValue.length > 32) {
    return {
      ok: false,
      isSuspectedSecret: true,
      error: `${SECRET_WARNING_TEXT}（長度異常超過公開代碼上限）。`,
    };
  }

  for (const pattern of SUSPECTED_SECRET_PATTERNS) {
    if (pattern.test(rawValue)) {
      return {
        ok: false,
        isSuspectedSecret: true,
        error: SECRET_WARNING_TEXT,
      };
    }
  }

  const allowRegex = PUBLIC_ID_REGEX[key];
  if (!allowRegex.test(rawValue)) {
    const fieldDef = TRACKING_CHECKLIST.publicIdFields.find((f) => f.key === key);
    return {
      ok: false,
      isSuspectedSecret: false,
      error: `格式不符，${fieldDef?.expertLabel ?? key} 須為 ${
        fieldDef?.formatHint ?? '有效公開代碼格式'
      }（或留空）。`,
    };
  }

  return { ok: true, isSuspectedSecret: false };
}

export function validateTrackingConfig(config: TrackingConfig): {
  ok: boolean;
  fieldErrors: Partial<Record<keyof TrackingIdentifiers, string>>;
  checkErrors: Record<string, string>;
  hasSuspectedSecret: boolean;
} {
  const fieldErrors: Partial<Record<keyof TrackingIdentifiers, string>> = {};
  const checkErrors: Record<string, string> = {};
  let hasSuspectedSecret = false;

  for (const field of TRACKING_CHECKLIST.publicIdFields) {
    const res = validateTrackingIdentifier(field.key, config.identifiers[field.key]);
    if (!res.ok) {
      fieldErrors[field.key] = res.error;
      if (res.isSuspectedSecret) hasSuspectedSecret = true;
    }
  }

  for (const item of TRACKING_CHECKLIST.checklist) {
    const rec = config.healthChecks[item.id];
    if (!rec) continue;
    if (rec.status === 'passed' || rec.status === 'failed') {
      if (!rec.measuredValue.trim()) {
        checkErrors[item.id] =
          '切為已達標或未達標時，請填寫量測數值或查核備註（防範假綠燈）。';
      }
    }
  }

  return {
    ok: Object.keys(fieldErrors).length === 0 && Object.keys(checkErrors).length === 0,
    fieldErrors,
    checkErrors,
    hasSuspectedSecret,
  };
}

export function buildMetaCapiPayloadTemplate(identifiers: TrackingIdentifiers): string {
  const payload = {
    _notice: '範本預覽 · 尚未自動回傳（Token 僅存於後端 Secrets，切勿填入前端）',
    pixel_id: identifiers.meta_pixel_id || '<META_PIXEL_ID>',
    data: [
      {
        event_name: 'Purchase',
        event_time: '<UNIX_TIMESTAMP_SECONDS>',
        event_id: '<UNIQUE_DEDUP_EVENT_ID>',
        action_source: 'website',
        user_data: {
          em: ['<SHA256_LOWERCASE_TRIMMED>'],
          ph: ['<SHA256_LOWERCASE_TRIMMED>'],
          fbc: '<OPTIONAL_FBCLID_COOKIE>',
          fbp: '<OPTIONAL_FBP_COOKIE>',
        },
        custom_data: {
          currency: 'TWD',
          value: '<REAL_DEAL_VALUE_NUMERIC>',
        },
      },
    ],
  };
  return JSON.stringify(payload, null, 2);
}

export function buildGoogleOfflinePayloadTemplate(identifiers: TrackingIdentifiers): string {
  const payload = {
    _notice: '範本預覽 · 尚未自動回傳（Developer Token / OAuth 僅存於後端 Secrets）',
    conversion_action: identifiers.google_ads_conversion_id
      ? `${identifiers.google_ads_conversion_id}/<CONVERSION_LABEL>`
      : 'AW-<CONVERSION_ID>/<CONVERSION_LABEL>',
    gclid: '<GCLID_FROM_LANDING_PAGE>',
    conversion_date_time: '<YYYY-MM-DD HH:MM:SS+08:00>',
    conversion_value: '<REAL_DEAL_VALUE_NUMERIC>',
    currency_code: 'TWD',
    order_id: '<UNIQUE_DEDUP_EVENT_ID>',
    user_identifiers: [
      {
        hashed_email: '<SHA256_LOWERCASE_TRIMMED>',
      },
      {
        hashed_phone_number: '<SHA256_LOWERCASE_TRIMMED>',
      },
    ],
  };
  return JSON.stringify(payload, null, 2);
}

export function buildEngineerChecklistText(
  companyName: string,
  config: TrackingConfig,
): string {
  const lines: string[] = [
    `# ${companyName}｜追蹤與歸因工程師安裝／健檢清單`,
    `狀態：${TRACKING_CHECKLIST.honestStatusBanner}`,
    '',
    '## 一、公開追蹤識別碼（不含任何密鑰／Token）',
  ];

  for (const field of TRACKING_CHECKLIST.publicIdFields) {
    const val = config.identifiers[field.key] || '（尚未填寫）';
    lines.push(`- ${field.expertLabel}（${field.bossLabel}）：${val}`);
  }

  lines.push('', '## 二、待確認或未達標健檢項目');
  const openItems = TRACKING_CHECKLIST.checklist.filter((item) => {
    const status = config.healthChecks[item.id]?.status ?? 'pending';
    return status !== 'passed';
  });

  if (openItems.length === 0) {
    lines.push('- 目前 6 項皆已標記人工達標（仍建議每季複檢）。');
  } else {
    for (const item of openItems) {
      const rec = config.healthChecks[item.id];
      const statusLabel = rec?.status === 'failed' ? '未達標' : '待實測';
      lines.push(
        `- [${statusLabel}] ${item.expertTitle}（門檻：${item.expertThreshold}）`,
      );
      lines.push(`  檢核方式：${item.howToCheck}`);
      if (rec?.measuredValue.trim()) {
        lines.push(`  目前備註：${rec.measuredValue.trim()}`);
      }
    }
  }

  lines.push(
    '',
    '## 三、資安提醒',
    '- Meta CAPI Access Token、Google Ads Developer Token 與 OAuth 憑證請直接設定於後端環境變數（Make.com / Edge Function Secrets），嚴禁貼入前端或公開文件。',
  );

  return lines.join('\n');
}
