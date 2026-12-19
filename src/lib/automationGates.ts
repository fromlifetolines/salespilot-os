/**
 * Pure TypeScript Wave 6B automation safety gates.
 * Zero Deno / DOM / Node dependencies so both the React simulator and Edge Functions stay aligned.
 *
 * Schema alignment (Wave 6A Step 0):
 * - tenant_key: text
 * - lead_id: bigint (handled as number | string in TS)
 * - consent_marketing: boolean (strictly true passes; false/null => blocked_no_consent)
 */

export type TouchLogStatus =
  | 'draft'
  | 'approved'
  | 'sending'
  | 'dry_run'
  | 'sent'
  | 'failed'
  | 'paused_kill_switch'
  | 'blocked_no_consent'
  | 'blocked_quiet_hours'
  | 'blocked_cap'
  | 'duplicate_skipped';

export interface AutomationControlConfig {
  tenantKey: string;
  emergencyPause: boolean;
  liveSendEnabled: boolean;
  dailyTouchCapPerLead: number; // 1..5
  quietHoursEnabled: boolean;
  quietHoursStart: string; // HH:MM
  quietHoursEnd: string; // HH:MM
  timezone: string; // e.g. 'Asia/Taipei'
  updatedAt?: string;
}

export const DEFAULT_AUTOMATION_CONTROLS: Omit<AutomationControlConfig, 'tenantKey'> = {
  emergencyPause: true,
  liveSendEnabled: false,
  dailyTouchCapPerLead: 1,
  quietHoursEnabled: true,
  quietHoursStart: '21:00',
  quietHoursEnd: '09:00',
  timezone: 'Asia/Taipei',
};

export interface GateReceipt {
  gate: 1 | 2 | 3 | 4 | 5 | 6;
  name: string;
  outcome: 'pass' | 'block' | 'skip';
  statusCode?: TouchLogStatus;
  reason: string;
}

export interface SixGatesInput {
  now: Date;
  authenticated: boolean;
  hasTenantAccess: boolean;
  control: AutomationControlConfig | null | undefined;
  consentMarketing: boolean | null | undefined;
  recentTouchStatusesLast24h: TouchLogStatus[];
  liveEnvEnabled: boolean;
  providerSecretConfigured: boolean;
}

export interface SixGatesResult {
  allowedToSendLive: boolean;
  finalStatus: TouchLogStatus;
  receipts: GateReceipt[];
}

function parseMinutesHhMm(raw: string): number | null {
  const m = /^(?:([01][0-9]|2[0-3]):([0-5][0-9]))$/.exec(raw.trim());
  if (!m) return null;
  return Number(m[1]) * 60 + Number(m[2]);
}

/**
 * Returns whether `now` falls inside the configured quiet hours window.
 * - Normalizes Intl hour === 24 to 0.
 * - Supports overnight windows (e.g. 21:00 - 09:00: cur >= start || cur < end)
 *   and same-day windows (e.g. 12:00 - 14:00: cur >= start && cur < end).
 * - Start inclusive (blocked), end exclusive (allowed).
 * - Invalid timezone/format fails closed (returns true = blocked).
 */
export function isWithinQuietHours(
  now: Date,
  cfg: Pick<
    AutomationControlConfig,
    'quietHoursEnabled' | 'quietHoursStart' | 'quietHoursEnd' | 'timezone'
  >,
): { blocked: boolean; reason: string } {
  if (!cfg.quietHoursEnabled) {
    return { blocked: false, reason: '未啟用靜音時段限制' };
  }

  const startMin = parseMinutesHhMm(cfg.quietHoursStart);
  const endMin = parseMinutesHhMm(cfg.quietHoursEnd);
  if (startMin === null || endMin === null) {
    return { blocked: true, reason: '靜音時段格式異常，採安全預設阻擋發送' };
  }

  let hour = 0;
  let minute = 0;
  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: cfg.timezone || 'Asia/Taipei',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(now);
    const hRaw = Number(parts.find((p) => p.type === 'hour')?.value);
    const mRaw = Number(parts.find((p) => p.type === 'minute')?.value);
    if (!Number.isFinite(hRaw) || !Number.isFinite(mRaw)) {
      return { blocked: true, reason: '無法解析當地時間，採安全預設阻擋發送' };
    }
    hour = hRaw === 24 ? 0 : hRaw;
    minute = mRaw;
  } catch {
    return { blocked: true, reason: `無效時區設定（${cfg.timezone}），採安全預設阻擋發送` };
  }

  const curMin = hour * 60 + minute;
  const hhmm = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;

  if (startMin === endMin) {
    return { blocked: false, reason: `目前時間 ${hhmm}，起訖相同不套用靜音阻擋` };
  }

  const isOvernight = startMin > endMin;
  const inside = isOvernight
    ? curMin >= startMin || curMin < endMin
    : curMin >= startMin && curMin < endMin;

  if (inside) {
    return {
      blocked: true,
      reason: `目前 ${cfg.timezone} 時間為 ${hhmm}，位於靜音時段（${cfg.quietHoursStart}–${cfg.quietHoursEnd}）`,
    };
  }
  return {
    blocked: false,
    reason: `目前 ${cfg.timezone} 時間為 ${hhmm}，不在靜音時段內`,
  };
}

/**
 * Counts only `sending` and `sent` statuses toward the 24-hour cap.
 * Excludes `dry_run`, `blocked_*`, `failed`, `draft`, and `duplicate_skipped`.
 */
export function countBillableTouchesLast24h(statuses: TouchLogStatus[]): number {
  let count = 0;
  for (const s of statuses) {
    if (s === 'sending' || s === 'sent') count += 1;
  }
  return count;
}

export function evaluateSixGates(input: SixGatesInput): SixGatesResult {
  const receipts: GateReceipt[] = [];

  // Gate 1: Authentication & tenant access
  if (!input.authenticated || !input.hasTenantAccess) {
    receipts.push({
      gate: 1,
      name: '身分驗證與租戶隔離',
      outcome: 'block',
      statusCode: 'failed',
      reason: !input.authenticated ? '尚未通過身分驗證' : '無此租戶存取權限',
    });
    return { allowedToSendLive: false, finalStatus: 'failed', receipts };
  }
  receipts.push({
    gate: 1,
    name: '身分驗證與租戶隔離',
    outcome: 'pass',
    reason: '已驗證身分且具備租戶存取權',
  });

  // Gate 2: Fail-closed Kill Switch (missing control row => paused_kill_switch)
  if (!input.control || input.control.emergencyPause) {
    const reason = !input.control
      ? '缺少自動化控制列，依 Fail-Closed 原則預設暫停'
      : '緊急暫停開關（emergency_pause）開啟中，停止所有對外發送';
    receipts.push({
      gate: 2,
      name: '緊急暫停總開關',
      outcome: 'block',
      statusCode: 'paused_kill_switch',
      reason,
    });
    return { allowedToSendLive: false, finalStatus: 'paused_kill_switch', receipts };
  }
  receipts.push({
    gate: 2,
    name: '緊急暫停總開關',
    outcome: 'pass',
    reason: '緊急暫停已解除',
  });

  // Gate 3: Strict boolean consent_marketing check (never uses non-existent pdpa_consent_at)
  if (input.consentMarketing !== true) {
    receipts.push({
      gate: 3,
      name: '行銷同意狀態（consent_marketing）',
      outcome: 'block',
      statusCode: 'blocked_no_consent',
      reason: '客戶尚未明確勾選行銷同意（consent_marketing 非 true），阻擋發送',
    });
    return { allowedToSendLive: false, finalStatus: 'blocked_no_consent', receipts };
  }
  receipts.push({
    gate: 3,
    name: '行銷同意狀態（consent_marketing）',
    outcome: 'pass',
    reason: '客戶已明確同意接收行銷訊息',
  });

  // Gate 4: Quiet hours
  const qh = isWithinQuietHours(input.now, input.control);
  if (qh.blocked) {
    receipts.push({
      gate: 4,
      name: '靜音時段保護',
      outcome: 'block',
      statusCode: 'blocked_quiet_hours',
      reason: qh.reason,
    });
    return { allowedToSendLive: false, finalStatus: 'blocked_quiet_hours', receipts };
  }
  receipts.push({
    gate: 4,
    name: '靜音時段保護',
    outcome: 'pass',
    reason: qh.reason,
  });

  // Gate 5: 24-hour touch frequency cap (sending / sent ONLY)
  const cap = Math.max(1, Math.min(5, Math.floor(input.control.dailyTouchCapPerLead)));
  const used = countBillableTouchesLast24h(input.recentTouchStatusesLast24h);
  if (used >= cap) {
    receipts.push({
      gate: 5,
      name: '24 小時單一客戶觸達上限',
      outcome: 'block',
      statusCode: 'blocked_cap',
      reason: `近 24 小時已觸達 ${used} 次（上限 ${cap} 次），本次阻擋以免過度打擾`,
    });
    return { allowedToSendLive: false, finalStatus: 'blocked_cap', receipts };
  }
  receipts.push({
    gate: 5,
    name: '24 小時單一客戶觸達上限',
    outcome: 'pass',
    reason: `近 24 小時已觸達 ${used} / ${cap} 次（未計入 dry_run 與阻擋紀錄）`,
  });

  // Gate 6: Live send mode + backend secret availability
  if (!input.control.liveSendEnabled || !input.liveEnvEnabled || !input.providerSecretConfigured) {
    const reasons: string[] = [];
    if (!input.control.liveSendEnabled) reasons.push('租戶尚未開啟正式發送');
    if (!input.liveEnvEnabled) reasons.push('後端環境開關未啟用');
    if (!input.providerSecretConfigured) reasons.push('後端平台秘鑰未設定');
    receipts.push({
      gate: 6,
      name: '正式發送模式檢查',
      outcome: 'skip',
      statusCode: 'dry_run',
      reason: `改以 DRY_RUN 演練（${reasons.join('、')}），不發出外部請求`,
    });
    return { allowedToSendLive: false, finalStatus: 'dry_run', receipts };
  }

  receipts.push({
    gate: 6,
    name: '正式發送模式檢查',
    outcome: 'pass',
    statusCode: 'sent',
    reason: '所有閘門通過且後端秘鑰齊全，可進入併發鎖與實際發送流程',
  });
  return { allowedToSendLive: true, finalStatus: 'sent', receipts };
}

export function normalizeEmailForHash(email: string | null | undefined): string | null {
  if (typeof email !== 'string') return null;
  const normalized = email.trim().toLowerCase();
  if (!normalized || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) return null;
  return normalized;
}

/**
 * Accepts recognizable Taiwan mobile numbers or E.164 Taiwan mobile (+8869xxxxxxxx / 8869xxxxxxxx / 09xxxxxxxx)
 * and outputs digits-only without `+` (e.g. `886912345678`). Returns null for invalid/ambiguous input.
 */
export function normalizeTwPhoneForHash(phone: string | null | undefined): string | null {
  if (typeof phone !== 'string') return null;
  const trimmed = phone.trim();
  if (!trimmed) return null;
  // Reject strings containing unexpected letters or multiple symbols
  if (/[A-Za-z]/.test(trimmed)) return null;

  const digits = trimmed.replace(/[\s\-()]/g, '').replace(/^\+/, '');
  if (/^09\d{8}$/.test(digits)) {
    return `886${digits.slice(1)}`;
  }
  if (/^8869\d{8}$/.test(digits)) {
    return digits;
  }
  if (/^88609\d{8}$/.test(digits)) {
    return `886${digits.slice(4)}`;
  }
  return null;
}

const PREVIEW_TOKEN_PATTERNS: readonly RegExp[] = [
  /EAA[A-Za-z0-9]/,
  /ya29\.[A-Za-z0-9._-]/,
  /sb_secret_/i,
  /sk-[A-Za-z0-9]{10,}/,
  /Bearer\s+[A-Za-z0-9._-]{10,}/i,
];

export function hasSuspectedSecretInPreview(value: unknown): boolean {
  const serialized = typeof value === 'string' ? value : JSON.stringify(value ?? '');
  if (!serialized) return false;
  return PREVIEW_TOKEN_PATTERNS.some((re) => re.test(serialized));
}
