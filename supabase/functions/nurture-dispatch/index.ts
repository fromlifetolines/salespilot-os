/**
 * SalesPilot OS — Wave 6B Edge Function: nurture-dispatch (SKELETON — NOT DEPLOYED)
 *
 * Sync baseline: mirrors logic in `src/lib/automationGates.ts` (keep both aligned).
 * Schema alignment (Wave 6A Step 0):
 *   - tenant column : tenant_key text
 *   - leads PK      : id bigint (handled as string/number)
 *   - consent col   : leads.consent_marketing (boolean; ONLY true passes)
 *   - messaging API : LINE Messaging API v2 push (LINE Notify is discontinued — never use)
 */

const DEFAULT_ALLOWED_ORIGINS = [
  'https://fromlifetolines.github.io',
  'http://127.0.0.1:5173',
  'http://localhost:5173',
];

function getAllowedOrigins(): string[] {
  const raw = (Deno.env.get('ALLOWED_ORIGINS') ?? '').trim();
  if (!raw) return DEFAULT_ALLOWED_ORIGINS;
  return raw
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

function buildCorsHeaders(origin: string | null): Record<string, string> {
  const allowed = getAllowedOrigins();
  const headers: Record<string, string> = {
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-cron-secret',
    Vary: 'Origin',
  };
  if (origin && allowed.includes(origin)) {
    headers['Access-Control-Allow-Origin'] = origin;
  }
  return headers;
}

function jsonResp(
  status: number,
  body: Record<string, unknown>,
  corsHeaders: Record<string, string>,
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', ...corsHeaders },
  });
}

/**
 * Constant-time UTF-8 byte XOR comparison for CRON_SECRET (length >= 32 required).
 */
function timingSafeSecretEqual(provided: string, expected: string): boolean {
  if (expected.length < 32 || provided.length !== expected.length) return false;
  const enc = new TextEncoder();
  const a = enc.encode(provided);
  const b = enc.encode(expected);
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

function maskLineUserId(id: string): string {
  if (!id || id.length < 8) return '***';
  return `${id.slice(0, 4)}...${id.slice(-4)}`;
}

function isWithinQuietHours(
  now: Date,
  cfg: {
    quiet_hours_enabled: boolean;
    quiet_hours_start: string;
    quiet_hours_end: string;
    timezone: string;
  },
): boolean {
  if (!cfg.quiet_hours_enabled) return false;
  const parseMin = (v: string): number | null => {
    const m = /^(?:([01][0-9]|2[0-3]):([0-5][0-9]))$/.exec(v.trim());
    return m ? Number(m[1]) * 60 + Number(m[2]) : null;
  };
  const startMin = parseMin(cfg.quiet_hours_start);
  const endMin = parseMin(cfg.quiet_hours_end);
  if (startMin === null || endMin === null) return true; // fail-closed
  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: cfg.timezone || 'Asia/Taipei',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(now);
    const hRaw = Number(parts.find((p) => p.type === 'hour')?.value);
    const mRaw = Number(parts.find((p) => p.type === 'minute')?.value);
    if (!Number.isFinite(hRaw) || !Number.isFinite(mRaw)) return true;
    const hour = hRaw === 24 ? 0 : hRaw;
    const cur = hour * 60 + mRaw;
    if (startMin === endMin) return false;
    return startMin > endMin
      ? cur >= startMin || cur < endMin
      : cur >= startMin && cur < endMin;
  } catch {
    return true; // invalid timezone => fail-closed
  }
}

interface DispatchRequest {
  tenant_key: string;
  lead_id: number | string;
  channel: 'line_push' | 'email' | 'owner_alert';
  template_key?: string;
  idempotency_key: string;
  message_text?: string;
}

Deno.serve(async (req: Request): Promise<Response> => {
  const corsHeaders = buildCorsHeaders(req.headers.get('Origin'));
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders });
  }
  if (req.method !== 'POST') {
    return jsonResp(405, { ok: false, error: 'method_not_allowed' }, corsHeaders);
  }

  const supabaseUrl = (Deno.env.get('SUPABASE_URL') ?? '').replace(/\/+$/, '');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  const cronSecret = Deno.env.get('CRON_SECRET') ?? '';
  const lineToken = Deno.env.get('LINE_CHANNEL_ACCESS_TOKEN') ?? '';
  const liveEnvEnabled = Deno.env.get('ENABLE_LIVE_EXTERNAL_SEND') === 'true';

  if (!supabaseUrl || !serviceRoleKey) {
    return jsonResp(500, { ok: false, status: 'paused_kill_switch', error: 'server_env_missing' }, corsHeaders);
  }

  const serviceHeaders: Record<string, string> = {
    apikey: serviceRoleKey,
    'Content-Type': 'application/json',
  };
  if (serviceRoleKey.startsWith('eyJ')) {
    serviceHeaders.Authorization = `Bearer ${serviceRoleKey}`;
  }

  let body: DispatchRequest;
  try {
    body = (await req.json()) as DispatchRequest;
  } catch {
    return jsonResp(400, { ok: false, error: 'invalid_json_body' }, corsHeaders);
  }

  const tenantKey = String(body.tenant_key ?? '').trim();
  const leadIdStr = String(body.lead_id ?? '').trim();
  const idempotencyKey = String(body.idempotency_key ?? '').trim().slice(0, 200);
  if (!tenantKey || !/^\d+$/.test(leadIdStr) || !idempotencyKey) {
    return jsonResp(400, { ok: false, error: 'missing_required_fields' }, corsHeaders);
  }
  const leadIdNum = Number(leadIdStr);

  // Gate 1: CRON_SECRET (constant-time) OR verified Supabase user JWT with tenant_key access
  const providedCron = req.headers.get('x-cron-secret') ?? '';
  let authenticated = false;
  let actorUserId: string | null = null;

  if (providedCron && cronSecret.length >= 32 && timingSafeSecretEqual(providedCron, cronSecret)) {
    authenticated = true;
  } else {
    const authHeader = req.headers.get('Authorization') ?? '';
    if (authHeader.startsWith('Bearer ')) {
      const userRes = await fetch(`${supabaseUrl}/auth/v1/user`, {
        method: 'GET',
        headers: {
          apikey: Deno.env.get('SUPABASE_ANON_KEY') ?? serviceRoleKey,
          Authorization: authHeader,
        },
      });
      if (userRes.ok) {
        const userJson = (await userRes.json().catch(() => null)) as { id?: string } | null;
        if (userJson?.id) {
          const memberRes = await fetch(
            `${supabaseUrl}/rest/v1/tenant_members?user_id=eq.${encodeURIComponent(
              userJson.id,
            )}&or=(role.eq.admin,tenant_key.eq.${encodeURIComponent(tenantKey)})&select=id&limit=1`,
            { method: 'GET', headers: serviceHeaders },
          );
          const memberRows = memberRes.ok ? ((await memberRes.json().catch(() => [])) as unknown[]) : [];
          if (Array.isArray(memberRows) && memberRows.length > 0) {
            authenticated = true;
            actorUserId = userJson.id;
          }
        }
      }
    }
  }

  if (!authenticated) {
    return jsonResp(401, { ok: false, status: 'failed', error: 'unauthorized' }, corsHeaders);
  }

  const writeTouchLog = async (
    status: string,
    keyOverride: string | null,
    blockedReason: string | null,
  ): Promise<{ ok: boolean; conflict: boolean }> => {
    const res = await fetch(`${supabaseUrl}/rest/v1/lead_touch_logs`, {
      method: 'POST',
      headers: { ...serviceHeaders, Prefer: 'return=minimal' },
      body: JSON.stringify({
        tenant_key: tenantKey,
        lead_id: leadIdNum,
        channel: body.channel,
        template_key: body.template_key ? String(body.template_key).slice(0, 120) : null,
        status,
        idempotency_key: keyOverride,
        blocked_reason: blockedReason ? blockedReason.slice(0, 300) : null,
        actor_user_id: actorUserId,
      }),
    });
    if (res.ok) return { ok: true, conflict: false };
    const text = await res.text().catch(() => '');
    const conflict = res.status === 409 || text.includes('23505');
    return { ok: false, conflict };
  };

  // Gate 2: Fail-closed tenant_automation_controls
  const ctrlRes = await fetch(
    `${supabaseUrl}/rest/v1/tenant_automation_controls?tenant_key=eq.${encodeURIComponent(
      tenantKey,
    )}&select=emergency_pause,live_send_enabled,daily_touch_cap_per_lead,quiet_hours_enabled,quiet_hours_start,quiet_hours_end,timezone&limit=1`,
    { method: 'GET', headers: serviceHeaders },
  );
  if (!ctrlRes.ok) {
    return jsonResp(503, { ok: false, status: 'paused_kill_switch', reason: 'control_lookup_failed' }, corsHeaders);
  }
  const ctrlRows = (await ctrlRes.json().catch(() => [])) as Array<{
    emergency_pause: boolean;
    live_send_enabled: boolean;
    daily_touch_cap_per_lead: number;
    quiet_hours_enabled: boolean;
    quiet_hours_start: string;
    quiet_hours_end: string;
    timezone: string;
  }>;
  const ctrl = ctrlRows[0];
  if (!ctrl || ctrl.emergency_pause) {
    await writeTouchLog('paused_kill_switch', null, 'missing_or_paused_control');
    return jsonResp(200, { ok: false, live_sent: false, status: 'paused_kill_switch' }, corsHeaders);
  }

  // Gate 3: Fetch lead and verify strict boolean consent_marketing === true
  const leadRes = await fetch(
    `${supabaseUrl}/rest/v1/leads?id=eq.${encodeURIComponent(
      leadIdStr,
    )}&tenant_key=eq.${encodeURIComponent(tenantKey)}&select=id,line_user_id,consent_marketing&limit=1`,
    { method: 'GET', headers: serviceHeaders },
  );
  if (!leadRes.ok) {
    return jsonResp(503, { ok: false, status: 'failed', reason: 'lead_lookup_failed' }, corsHeaders);
  }
  const leadRows = (await leadRes.json().catch(() => [])) as Array<{
    id: number;
    line_user_id: string | null;
    consent_marketing: boolean | null;
  }>;
  const lead = leadRows[0];
  if (!lead) {
    return jsonResp(404, { ok: false, status: 'failed', error: 'lead_not_found' }, corsHeaders);
  }
  if (lead.consent_marketing !== true) {
    await writeTouchLog('blocked_no_consent', null, 'consent_marketing_not_true');
    return jsonResp(200, { ok: false, live_sent: false, status: 'blocked_no_consent' }, corsHeaders);
  }

  // Gate 4: Quiet hours
  if (isWithinQuietHours(new Date(), ctrl)) {
    await writeTouchLog('blocked_quiet_hours', null, 'within_quiet_hours');
    return jsonResp(200, { ok: false, live_sent: false, status: 'blocked_quiet_hours' }, corsHeaders);
  }

  // Gate 5: 24-hour touch frequency cap (sending / sent ONLY)
  const sinceIso = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const capRes = await fetch(
    `${supabaseUrl}/rest/v1/lead_touch_logs?tenant_key=eq.${encodeURIComponent(
      tenantKey,
    )}&lead_id=eq.${encodeURIComponent(leadIdStr)}&channel=eq.${encodeURIComponent(
      body.channel,
    )}&status=in.(sending,sent)&created_at=gte.${encodeURIComponent(sinceIso)}&select=id&limit=10`,
    { method: 'GET', headers: serviceHeaders },
  );
  const capRows = capRes.ok ? ((await capRes.json().catch(() => [])) as unknown[]) : [];
  if (Array.isArray(capRows) && capRows.length >= ctrl.daily_touch_cap_per_lead) {
    await writeTouchLog('blocked_cap', null, 'daily_cap_reached');
    return jsonResp(200, { ok: false, live_sent: false, status: 'blocked_cap' }, corsHeaders);
  }

  // Gate 6: Mode check (default DRY_RUN — prefix dry_run: so it never blocks future live send)
  if (!ctrl.live_send_enabled || !liveEnvEnabled || (body.channel === 'line_push' && !lineToken)) {
    await writeTouchLog('dry_run', `dry_run:${idempotencyKey}`, 'live_send_disabled_or_missing_secret');
    return jsonResp(
      200,
      {
        ok: true,
        live_sent: false,
        mode: 'dry_run',
        status: 'dry_run',
        channel: body.channel,
        masked_target: lead.line_user_id ? maskLineUserId(lead.line_user_id) : null,
      },
      corsHeaders,
    );
  }

  // Live send guard: only line_push implemented in skeleton; TOCTOU atomic lock via status='sending'
  if (body.channel !== 'line_push') {
    await writeTouchLog('dry_run', `dry_run:${idempotencyKey}`, 'channel_provider_pending');
    return jsonResp(
      200,
      { ok: true, live_sent: false, mode: 'dry_run', status: 'dry_run', reason: 'channel_not_configured' },
      corsHeaders,
    );
  }

  const targetLineId = String(lead.line_user_id ?? '').trim();
  if (!/^U[0-9a-f]{32}$/i.test(targetLineId)) {
    await writeTouchLog('failed', null, 'invalid_line_user_id_format');
    return jsonResp(400, { ok: false, live_sent: false, status: 'failed', error: 'invalid_target' }, corsHeaders);
  }

  const lock = await writeTouchLog('sending', idempotencyKey, null);
  if (lock.conflict) {
    return jsonResp(200, { ok: true, live_sent: false, status: 'duplicate_skipped' }, corsHeaders);
  }
  if (!lock.ok) {
    return jsonResp(503, { ok: false, live_sent: false, status: 'failed', error: 'lock_write_failed' }, corsHeaders);
  }

  const messageText = String(body.message_text ?? '').trim();
  const abortCtrl = new AbortController();
  const timer = setTimeout(() => abortCtrl.abort(), 10_000);
  try {
    const pushRes = await fetch('https://api.line.me/v2/bot/message/push', {
      method: 'POST',
      signal: abortCtrl.signal,
      headers: {
        Authorization: `Bearer ${lineToken}`,
        'Content-Type': 'application/json',
        'X-Line-Retry-Key': crypto.randomUUID(),
      },
      body: JSON.stringify({
        to: targetLineId,
        messages: [{ type: 'text', text: messageText }],
      }),
    });

    if (!pushRes.ok) {
      // Do not blindly retry 429/5xx; record failure for human inspection
      const errNote = `line_http_${pushRes.status}`;
      await fetch(
        `${supabaseUrl}/rest/v1/lead_touch_logs?tenant_key=eq.${encodeURIComponent(
          tenantKey,
        )}&idempotency_key=eq.${encodeURIComponent(idempotencyKey)}&status=eq.sending`,
        {
          method: 'PATCH',
          headers: { ...serviceHeaders, Prefer: 'return=minimal' },
          body: JSON.stringify({ status: 'failed', blocked_reason: errNote }),
        },
      );
      return jsonResp(
        200,
        { ok: false, live_sent: false, status: 'failed', http_status: pushRes.status },
        corsHeaders,
      );
    }

    await fetch(
      `${supabaseUrl}/rest/v1/lead_touch_logs?tenant_key=eq.${encodeURIComponent(
        tenantKey,
      )}&idempotency_key=eq.${encodeURIComponent(idempotencyKey)}&status=eq.sending`,
      {
        method: 'PATCH',
        headers: { ...serviceHeaders, Prefer: 'return=minimal' },
        body: JSON.stringify({ status: 'sent' }),
      },
    );
    return jsonResp(
      200,
      {
        ok: true,
        live_sent: true,
        status: 'sent',
        masked_target: maskLineUserId(targetLineId),
      },
      corsHeaders,
    );
  } catch {
    await fetch(
      `${supabaseUrl}/rest/v1/lead_touch_logs?tenant_key=eq.${encodeURIComponent(
        tenantKey,
      )}&idempotency_key=eq.${encodeURIComponent(idempotencyKey)}&status=eq.sending`,
      {
        method: 'PATCH',
        headers: { ...serviceHeaders, Prefer: 'return=minimal' },
        body: JSON.stringify({ status: 'failed', blocked_reason: 'line_timeout_or_network_error' }),
      },
    );
    return jsonResp(502, { ok: false, live_sent: false, status: 'failed', error: 'dispatch_error' }, corsHeaders);
  } finally {
    clearTimeout(timer);
  }
});
