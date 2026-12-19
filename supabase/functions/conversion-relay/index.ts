/**
 * SalesPilot OS — Wave 6B Edge Function: conversion-relay (SKELETON — NOT DEPLOYED)
 *
 * Reads ONLY public IDs from `tenant_tracking_configs` and pairs them with backend
 * secrets via `Deno.env.get(...)`. Prefers existing `public.leads.event_id` for dedup.
 * Default mode is strictly `dry_run`.
 */

const DEFAULT_ALLOWED_ORIGINS = [
  'https://fromlifetolines.github.io',
  'http://127.0.0.1:5173',
  'http://localhost:5173',
];

function buildCorsHeaders(origin: string | null): Record<string, string> {
  const raw = (Deno.env.get('ALLOWED_ORIGINS') ?? '').trim();
  const allowed = raw
    ? raw.split(',').map((s) => s.trim()).filter(Boolean)
    : DEFAULT_ALLOWED_ORIGINS;
  const headers: Record<string, string> = {
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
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

async function sha256Hex(raw: string): Promise<string> {
  const bytes = new TextEncoder().encode(raw);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function normalizeEmail(raw: string | null | undefined): string | null {
  if (typeof raw !== 'string') return null;
  const norm = raw.trim().toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(norm) ? norm : null;
}

function normalizeTwPhone(raw: string | null | undefined): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || /[A-Za-z]/.test(trimmed)) return null;
  const digits = trimmed.replace(/[\s\-()]/g, '').replace(/^\+/, '');
  if (/^09\d{8}$/.test(digits)) return `886${digits.slice(1)}`;
  if (/^8869\d{8}$/.test(digits)) return digits;
  if (/^88609\d{8}$/.test(digits)) return `886${digits.slice(4)}`;
  return null;
}

interface RelayRequest {
  tenant_key: string;
  lead_id: number | string;
  platform: 'meta_capi' | 'google_ads';
  event_name?: string;
  value?: number;
  currency?: string;
  phone?: string;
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
  const metaToken = Deno.env.get('META_CAPI_ACCESS_TOKEN') ?? '';
  const metaGraphVersion = (Deno.env.get('META_GRAPH_API_VERSION') ?? '').trim();
  const liveRelayEnabled = Deno.env.get('ENABLE_LIVE_CONVERSION_RELAY') === 'true';

  if (!supabaseUrl || !serviceRoleKey) {
    return jsonResp(500, { ok: false, live_sent: false, error: 'server_env_missing' }, corsHeaders);
  }

  const serviceHeaders: Record<string, string> = {
    apikey: serviceRoleKey,
    'Content-Type': 'application/json',
  };
  if (serviceRoleKey.startsWith('eyJ')) {
    serviceHeaders.Authorization = `Bearer ${serviceRoleKey}`;
  }

  let body: RelayRequest;
  try {
    body = (await req.json()) as RelayRequest;
  } catch {
    return jsonResp(400, { ok: false, error: 'invalid_json_body' }, corsHeaders);
  }

  const tenantKey = String(body.tenant_key ?? '').trim();
  const leadIdStr = String(body.lead_id ?? '').trim();
  if (!tenantKey || !/^\d+$/.test(leadIdStr)) {
    return jsonResp(400, { ok: false, error: 'missing_required_fields' }, corsHeaders);
  }

  // Verify user JWT + tenant_key membership
  const authHeader = req.headers.get('Authorization') ?? '';
  if (!authHeader.startsWith('Bearer ')) {
    return jsonResp(401, { ok: false, error: 'unauthorized' }, corsHeaders);
  }
  const userRes = await fetch(`${supabaseUrl}/auth/v1/user`, {
    method: 'GET',
    headers: {
      apikey: Deno.env.get('SUPABASE_ANON_KEY') ?? serviceRoleKey,
      Authorization: authHeader,
    },
  });
  if (!userRes.ok) {
    return jsonResp(401, { ok: false, error: 'unauthorized' }, corsHeaders);
  }
  const userJson = (await userRes.json().catch(() => null)) as { id?: string } | null;
  if (!userJson?.id) {
    return jsonResp(401, { ok: false, error: 'unauthorized' }, corsHeaders);
  }
  const memberRes = await fetch(
    `${supabaseUrl}/rest/v1/tenant_members?user_id=eq.${encodeURIComponent(
      userJson.id,
    )}&or=(role.eq.admin,tenant_key.eq.${encodeURIComponent(tenantKey)})&select=id&limit=1`,
    { method: 'GET', headers: serviceHeaders },
  );
  const memberRows = memberRes.ok ? ((await memberRes.json().catch(() => [])) as unknown[]) : [];
  if (!Array.isArray(memberRows) || memberRows.length === 0) {
    return jsonResp(403, { ok: false, error: 'forbidden_tenant' }, corsHeaders);
  }

  // Google Ads offline conversion OAuth is intentionally deferred
  if (body.platform === 'google_ads') {
    return jsonResp(
      200,
      {
        ok: true,
        live_sent: false,
        mode: 'dry_run',
        status: 'not_implemented_requires_oauth_env',
      },
      corsHeaders,
    );
  }

  const eventValue = Number(body.value ?? 0);
  if (!Number.isFinite(eventValue) || eventValue < 0) {
    return jsonResp(400, { ok: false, error: 'invalid_event_value' }, corsHeaders);
  }

  const [leadRes, trkRes] = await Promise.all([
    fetch(
      `${supabaseUrl}/rest/v1/leads?id=eq.${encodeURIComponent(
        leadIdStr,
      )}&tenant_key=eq.${encodeURIComponent(
        tenantKey,
      )}&select=id,email,event_id,fbclid,gclid,deal_value,deal_currency,consent_marketing&limit=1`,
      { method: 'GET', headers: serviceHeaders },
    ),
    fetch(
      `${supabaseUrl}/rest/v1/tenant_tracking_configs?tenant_key=eq.${encodeURIComponent(
        tenantKey,
      )}&select=identifiers&limit=1`,
      { method: 'GET', headers: serviceHeaders },
    ),
  ]);

  const leadRows = leadRes.ok
    ? ((await leadRes.json().catch(() => [])) as Array<{
        id: number;
        email: string | null;
        event_id: string | null;
        fbclid: string | null;
        deal_value: number | null;
        deal_currency: string | null;
        consent_marketing: boolean | null;
      }>)
    : [];
  const lead = leadRows[0];
  if (!lead) {
    return jsonResp(404, { ok: false, error: 'lead_not_found' }, corsHeaders);
  }
  if (lead.consent_marketing !== true) {
    return jsonResp(200, { ok: false, live_sent: false, status: 'blocked_no_consent' }, corsHeaders);
  }

  const trkRows = trkRes.ok
    ? ((await trkRes.json().catch(() => [])) as Array<{
        identifiers?: { meta_pixel_id?: string };
      }>)
    : [];
  const metaPixelId = String(trkRows[0]?.identifiers?.meta_pixel_id ?? '').trim();

  // Prefer existing leads.event_id; generate fallback UUID only when empty
  const existingEventId = String(lead.event_id ?? '').trim();
  const eventId = existingEventId || crypto.randomUUID();
  const eventIdSource: 'leads.event_id' | 'generated_fallback' = existingEventId
    ? 'leads.event_id'
    : 'generated_fallback';

  const normEmail = normalizeEmail(lead.email);
  const normPhone = normalizeTwPhone(body.phone);
  const userData: Record<string, unknown> = {};
  if (normEmail) userData.em = [await sha256Hex(normEmail)];
  if (normPhone) userData.ph = [await sha256Hex(normPhone)];
  if (lead.fbclid) userData.fbc = lead.fbclid;

  const eventTimeUnixSeconds = Math.floor(Date.now() / 1000);
  const currency = String(body.currency ?? lead.deal_currency ?? 'TWD').trim().toUpperCase() || 'TWD';
  const payload = {
    data: [
      {
        event_name: String(body.event_name ?? 'Purchase').trim() || 'Purchase',
        event_time: eventTimeUnixSeconds,
        event_id: eventId,
        action_source: 'website',
        user_data: userData,
        custom_data: {
          currency,
          value: eventValue,
        },
      },
    ],
  };

  if (!liveRelayEnabled || !metaToken || !metaGraphVersion || !/^\d{10,20}$/.test(metaPixelId)) {
    return jsonResp(
      200,
      {
        ok: true,
        live_sent: false,
        mode: 'dry_run',
        event_id: eventId,
        event_id_source: eventIdSource,
        event_time_unit: 'unix_seconds',
        hashed_fields: Object.keys(userData),
        pixel_configured: /^\d{10,20}$/.test(metaPixelId),
        secret_configured: Boolean(metaToken && metaGraphVersion),
      },
      corsHeaders,
    );
  }

  const abortCtrl = new AbortController();
  const timer = setTimeout(() => abortCtrl.abort(), 10_000);
  try {
    const url = `https://graph.facebook.com/${encodeURIComponent(
      metaGraphVersion,
    )}/${encodeURIComponent(metaPixelId)}/events`;
    const relayRes = await fetch(url, {
      method: 'POST',
      signal: abortCtrl.signal,
      headers: {
        Authorization: `Bearer ${metaToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });
    return jsonResp(
      200,
      {
        ok: relayRes.ok,
        live_sent: relayRes.ok,
        mode: 'live',
        http_status: relayRes.status,
        event_id: eventId,
        event_id_source: eventIdSource,
      },
      corsHeaders,
    );
  } catch {
    return jsonResp(
      502,
      {
        ok: false,
        live_sent: false,
        mode: 'live',
        error: 'relay_network_or_timeout',
        event_id: eventId,
        event_id_source: eventIdSource,
      },
      corsHeaders,
    );
  } finally {
    clearTimeout(timer);
  }
});
