export interface CapturedAttribution {
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  utm_content?: string;
  utm_term?: string;
  gclid?: string;
  fbclid?: string;
  landing_path?: string;
  referrer_url?: string;
  attribution_captured_at: string;
}

export interface LeadTopicTag {
  id: string;
  tenantKey: string;
  leadId: string;
  topicSlug: string;
  topicLabel: string;
  source: 'manual' | 'rule' | 'form';
  createdAt: string;
}

export const ATTRIBUTION_STORAGE_KEY = 'salespilot_attribution_v1';
export const DEMO_TOPIC_TAGS_PREFIX = 'salespilot_topic_tags_demo_v1:';

const UTM_KEYS = [
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_content',
  'utm_term',
] as const;

const CLICK_ID_KEYS = ['gclid', 'fbclid'] as const;

const CONTROL_CHARS_RE = /[\u0000-\u001F\u007F]/g;

let memoryFallbackStore: CapturedAttribution | null = null;

function cleanText(raw: string | null | undefined, maxLen: number, lower = false): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const cleaned = raw.replace(CONTROL_CHARS_RE, '').trim();
  if (!cleaned) return undefined;
  const truncated = cleaned.slice(0, maxLen);
  return lower ? truncated.toLowerCase() : truncated;
}

export function sanitizeLandingPath(rawUrl: string): string | undefined {
  try {
    const parsed = new URL(rawUrl, 'https://placeholder.local');
    const cleanPath = parsed.pathname.replace(CONTROL_CHARS_RE, '').slice(0, 500);
    return cleanPath || '/';
  } catch {
    return undefined;
  }
}

export function sanitizeReferrerOrigin(rawReferrer: string | null | undefined): string | undefined {
  if (typeof rawReferrer !== 'string') return undefined;
  const cleaned = rawReferrer.replace(CONTROL_CHARS_RE, '').trim();
  if (!cleaned) return undefined;
  try {
    const parsed = new URL(cleaned);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return undefined;
    }
    return parsed.origin.slice(0, 500);
  } catch {
    return undefined;
  }
}

export function parseAttributionFromUrl(
  rawUrl: string,
  rawReferrer?: string | null,
  capturedAt = new Date().toISOString(),
): CapturedAttribution | null {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl, 'https://placeholder.local');
  } catch {
    return null;
  }

  const out: Partial<CapturedAttribution> = {};
  let hasAnyAllowlisted = false;

  for (const key of UTM_KEYS) {
    const lower = key === 'utm_source' || key === 'utm_medium';
    const val = cleanText(parsed.searchParams.get(key), 120, lower);
    if (val) {
      out[key] = val;
      hasAnyAllowlisted = true;
    }
  }

  for (const key of CLICK_ID_KEYS) {
    const val = cleanText(parsed.searchParams.get(key), 200, false);
    if (val) {
      out[key] = val;
      hasAnyAllowlisted = true;
    }
  }

  if (!hasAnyAllowlisted) {
    return null;
  }

  const landingPath = sanitizeLandingPath(rawUrl);
  if (landingPath) out.landing_path = landingPath;

  const refOrigin = sanitizeReferrerOrigin(rawReferrer);
  if (refOrigin) out.referrer_url = refOrigin;

  out.attribution_captured_at = capturedAt;
  return out as CapturedAttribution;
}

export function readStoredAttribution(): CapturedAttribution | null {
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      const raw = window.sessionStorage.getItem(ATTRIBUTION_STORAGE_KEY);
      if (!raw) return memoryFallbackStore;
      const parsed = JSON.parse(raw) as unknown;
      if (parsed && typeof parsed === 'object' && typeof (parsed as CapturedAttribution).attribution_captured_at === 'string') {
        return parsed as CapturedAttribution;
      }
      return null;
    }
  } catch {
    // Fallback to memory store in restricted / private / iframe environments
  }
  return memoryFallbackStore;
}

export function captureAndPersistAttribution(
  rawUrl?: string,
  rawReferrer?: string | null,
): CapturedAttribution | null {
  const href =
    rawUrl ?? (typeof window !== 'undefined' ? window.location.href : '');
  const ref =
    rawReferrer !== undefined
      ? rawReferrer
      : typeof document !== 'undefined'
        ? document.referrer
        : '';

  const incoming = href ? parseAttributionFromUrl(href, ref) : null;
  if (!incoming) {
    // Preserve existing stored attribution when navigating internal pages without query params
    return readStoredAttribution();
  }

  memoryFallbackStore = incoming;
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      window.sessionStorage.setItem(ATTRIBUTION_STORAGE_KEY, JSON.stringify(incoming));
    }
  } catch {
    // Keep memoryFallbackStore silently when sessionStorage throws
  }
  return incoming;
}

export function clearStoredAttributionMemoryForTests(): void {
  memoryFallbackStore = null;
}

/**
 * Generates a PostgreSQL-safe topic_slug matching `^[a-z0-9][a-z0-9_-]{0,63}$`.
 */
export function buildTopicSlug(label: string): string {
  const ascii = label
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '_')
    .replace(/^[_-]+|[_-]+$/g, '')
    .slice(0, 64);
  if (/^[a-z0-9][a-z0-9_-]{0,63}$/.test(ascii)) {
    return ascii;
  }
  // Stable deterministic hash slug for non-ASCII (e.g. Traditional Chinese) topic labels
  let h = 2166136261;
  const trimmed = label.trim();
  for (let i = 0; i < trimmed.length; i += 1) {
    h ^= trimmed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `topic_${(h >>> 0).toString(36).slice(0, 12)}`;
}

export function getDemoTopicTagsStorageKey(tenantKey: string): string {
  return `${DEMO_TOPIC_TAGS_PREFIX}${tenantKey.trim() || 'default'}`;
}

export function loadDemoTopicTags(tenantKey: string): LeadTopicTag[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(getDemoTopicTagsStorageKey(tenantKey));
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is LeadTopicTag =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof (item as LeadTopicTag).id === 'string' &&
        typeof (item as LeadTopicTag).leadId === 'string' &&
        typeof (item as LeadTopicTag).topicSlug === 'string' &&
        typeof (item as LeadTopicTag).topicLabel === 'string',
    );
  } catch {
    return [];
  }
}

export function saveDemoTopicTags(tenantKey: string, tags: LeadTopicTag[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(getDemoTopicTagsStorageKey(tenantKey), JSON.stringify(tags));
  } catch {
    // Ignore storage quota / restriction errors
  }
}

export function addDemoTopicTag(
  tenantKey: string,
  leadId: string,
  topicLabel: string,
  source: LeadTopicTag['source'] = 'manual',
): { ok: boolean; tags: LeadTopicTag[]; error?: string } {
  const cleanLabel = topicLabel.replace(CONTROL_CHARS_RE, '').trim().slice(0, 80);
  if (!cleanLabel) {
    return {
      ok: false,
      tags: loadDemoTopicTags(tenantKey),
      error: '新增失敗，標籤名稱不可為空白，請輸入主題文字後重試。',
    };
  }
  const slug = buildTopicSlug(cleanLabel);
  const current = loadDemoTopicTags(tenantKey);
  if (current.some((t) => t.leadId === leadId && t.topicSlug === slug)) {
    return { ok: true, tags: current };
  }
  const next: LeadTopicTag[] = [
    {
      id: `demo-tag-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      tenantKey,
      leadId,
      topicSlug: slug,
      topicLabel: cleanLabel,
      source,
      createdAt: new Date().toISOString(),
    },
    ...current,
  ];
  saveDemoTopicTags(tenantKey, next);
  return { ok: true, tags: next };
}

export function removeDemoTopicTag(tenantKey: string, tagId: string): LeadTopicTag[] {
  const next = loadDemoTopicTags(tenantKey).filter((t) => t.id !== tagId);
  saveDemoTopicTags(tenantKey, next);
  return next;
}
