#!/usr/bin/env node
/**
 * SalesPilot OS — Phase 2 後端與 LINE Push 本機驗證腳本
 * 僅讀取本機 .env.local，不將任何金鑰寫入程式碼。
 * 用法：
 *   node scripts/verify-phase2.mjs check-db
 *   node scripts/verify-phase2.mjs test-webhook <approval_task_id>
 *   node scripts/verify-phase2.mjs test-line-push "<message>"
 */

import fs from 'node:fs';
import path from 'node:path';

function loadEnvLocal() {
  const envPath = path.resolve(process.cwd(), '.env.local');
  const vars = { ...process.env };
  if (fs.existsSync(envPath)) {
    const content = fs.readFileSync(envPath, 'utf8');
    for (const rawLine of content.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith('#')) continue;
      const eq = line.indexOf('=');
      if (eq === -1) continue;
      const key = line.slice(0, eq).trim();
      const val = line.slice(eq + 1).trim().replace(/^['"]|['"]$/g, '');
      if (key && !(key in process.env)) vars[key] = val;
    }
  }
  return vars;
}

function buildSupabaseHeaders(apiKey) {
  const headers = {
    apikey: apiKey,
    'Content-Type': 'application/json',
  };
  if (apiKey.startsWith('eyJ')) {
    headers.Authorization = `Bearer ${apiKey}`;
  }
  return headers;
}

function maskToken(value) {
  if (!value) return '(empty)';
  if (value.length <= 10) return '***';
  return `${value.slice(0, 6)}…${value.slice(-4)}`;
}

async function checkDatabase(env) {
  const url = (env.VITE_SUPABASE_URL || 'https://lemhagnywgpcwywxfwqw.supabase.co').replace(/\/+$/, '');
  const key = env.SUPABASE_SECRET_KEY || env.VITE_SUPABASE_ANON_KEY || '';
  if (!key) {
    console.error('[ERROR] 缺少 SUPABASE_SECRET_KEY 或 VITE_SUPABASE_ANON_KEY（請填入 .env.local）');
    process.exit(1);
  }

  console.log(`[INFO] Supabase URL: ${url}`);
  console.log(`[INFO] 使用金鑰: ${maskToken(key)} (${key.startsWith('sb_secret_') ? 'sb_secret_ 僅放 apikey' : key.startsWith('eyJ') ? 'JWT apikey + Bearer' : 'publishable apikey'})`);

  const tables = ['tenants', 'leads', 'approval_tasks'];
  for (const table of tables) {
    const res = await fetch(`${url}/rest/v1/${table}?select=*&limit=10`, {
      headers: buildSupabaseHeaders(key),
    });
    const text = await res.text();
    console.log(`\n=== TABLE: ${table} (HTTP ${res.status}) ===`);
    if (!res.ok) {
      console.log(text);
      continue;
    }
    const rows = JSON.parse(text);
    console.log(`筆數：${rows.length}`);
    for (const row of rows) {
      if (table === 'approval_tasks') {
        console.log(
          JSON.stringify(
            {
              id: row.id,
              tenant_key: row.tenant_key,
              status: row.status,
              line_user_id: row.line_user_id ? maskToken(row.line_user_id) : null,
              customer_message: row.customer_message ?? row.incoming_message ?? null,
              ai_draft: row.ai_draft ?? row.draft_content ?? row.content ?? null,
              created_at: row.created_at,
            },
            null,
            2,
          ),
        );
      } else {
        const sanitized = { ...row };
        for (const k of Object.keys(sanitized)) {
          if (/(token|secret|key|password)/i.test(k) && typeof sanitized[k] === 'string') {
            sanitized[k] = maskToken(sanitized[k]);
          }
        }
        console.log(JSON.stringify(sanitized));
      }
    }
  }
}

async function testWebhook(env, taskId) {
  const webhookUrl = env.VITE_MAKE_APPROVE_WEBHOOK_URL;
  const lineUserId = env.TEST_LINE_USER_ID;
  if (!webhookUrl) {
    console.error('[ERROR] 缺少 VITE_MAKE_APPROVE_WEBHOOK_URL');
    process.exit(1);
  }
  const payload = {
    approval_task_id: taskId || `manual-test-${Date.now()}`,
    tenant_key: env.VITE_DEFAULT_TENANT_KEY || 'demo_01',
    line_user_id: lineUserId || '',
    reply_token: '',
    approved_text: '【SalesPilot OS 實機測試】Make Scenario #2 核准發送管線已驗證成功！',
    delivery_mode: 'push_primary',
    approved_at: new Date().toISOString(),
  };
  const res = await fetch(webhookUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  console.log(`Make #2 Webhook HTTP ${res.status}:`, await res.text());
}

async function testLinePush(env, message) {
  const token = env.LINE_CHANNEL_ACCESS_TOKEN;
  const to = env.TEST_LINE_USER_ID;
  if (!token || !to) {
    console.error('[ERROR] 缺少 LINE_CHANNEL_ACCESS_TOKEN 或 TEST_LINE_USER_ID');
    process.exit(1);
  }
  const res = await fetch('https://api.line.me/v2/bot/message/push', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      to,
      messages: [
        {
          type: 'text',
          text: message || '【SalesPilot OS 實機測試】這則訊息由 LINE Push API 直接送達。',
        },
      ],
    }),
  });
  console.log(`LINE Push API HTTP ${res.status}:`, await res.text());
}

const env = loadEnvLocal();
const [cmd, arg] = process.argv.slice(2);

if (cmd === 'check-db') {
  await checkDatabase(env);
} else if (cmd === 'test-webhook') {
  await testWebhook(env, arg);
} else if (cmd === 'test-line-push') {
  await testLinePush(env, arg);
} else {
  console.log('用法: node scripts/verify-phase2.mjs [check-db | test-webhook <id> | test-line-push <msg>]');
}
