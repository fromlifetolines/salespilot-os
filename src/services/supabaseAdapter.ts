import { createInitialMockState } from '../data/mockTenants';
import { scanComplianceAndTone } from './complianceEngine';
import type {
  ApprovalTask,
  BusinessType,
  ComplianceLevel,
  GrowthPhase,
  LeadItem,
  SalesPilotStoreState,
  TenantWorkspaceBundle,
} from '../types/salespilot';

export interface SupabaseRuntimeConfig {
  enabled: boolean;
  url: string;
  anonKey: string;
  defaultTenantKey: string;
  makeApproveWebhookUrl: string;
  configError: string | null;
}

export interface LiveDispatchResult {
  ok: boolean;
  message: string;
  httpStatus?: number;
}

type JsonRecord = Record<string, unknown>;

export function getSupabaseRuntimeConfig(): SupabaseRuntimeConfig {
  const mode = import.meta.env.VITE_DATA_MODE;
  const url = (import.meta.env.VITE_SUPABASE_URL ?? '').trim().replace(/\/+$/, '');
  const anonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY ?? '').trim();
  const defaultTenantKey =
    (import.meta.env.VITE_DEFAULT_TENANT_KEY ?? 'demo_01').trim() || 'demo_01';
  const makeApproveWebhookUrl = (
    import.meta.env.VITE_MAKE_APPROVE_WEBHOOK_URL ?? ''
  ).trim();

  if (mode !== 'supabase') {
    return {
      enabled: false,
      url,
      anonKey,
      defaultTenantKey,
      makeApproveWebhookUrl,
      configError: null,
    };
  }

  // Hard security guard: never allow privileged server keys in frontend bundles
  const secretPrefix = ['sb', 'secret', ''].join('_');
  const privilegedRole = ['service', 'role'].join('_');
  if (anonKey.startsWith(secretPrefix) || anonKey.includes(privilegedRole)) {
    return {
      enabled: false,
      url,
      anonKey: '',
      defaultTenantKey,
      makeApproveWebhookUrl,
      configError:
        '安全攔截：偵測到伺服器端私密金鑰不可填入 VITE_SUPABASE_ANON_KEY，已退回 Mock 模式。',
    };
  }

  if (!url || !anonKey) {
    return {
      enabled: false,
      url,
      anonKey,
      defaultTenantKey,
      makeApproveWebhookUrl,
      configError:
        'VITE_DATA_MODE=supabase 但缺少 VITE_SUPABASE_URL 或 VITE_SUPABASE_ANON_KEY，已安全退回 Mock 展示模式。',
    };
  }

  return {
    enabled: true,
    url,
    anonKey,
    defaultTenantKey,
    makeApproveWebhookUrl,
    configError: null,
  };
}

export function buildSupabaseHeaders(apiKey: string): Record<string, string> {
  const headers: Record<string, string> = {
    apikey: apiKey,
    'Content-Type': 'application/json',
  };
  // Legacy JWT anon key starts with eyJ and requires Authorization: Bearer
  // New sb_publishable_ keys must only be sent in apikey header
  if (apiKey.startsWith('eyJ')) {
    headers.Authorization = `Bearer ${apiKey}`;
  }
  return headers;
}

function asString(value: unknown, fallback = ''): string {
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  return fallback;
}

function normalizeCompliance(value: unknown): ComplianceLevel {
  const raw = asString(value).toLowerCase();
  return raw === 'high-risk' || raw === 'high_risk' || raw === 'medical'
    ? 'high-risk'
    : 'normal';
}

function normalizeBusinessType(value: unknown): BusinessType {
  const raw = asString(value).toLowerCase();
  const allowed: BusinessType[] = [
    'saas',
    'ecommerce',
    'agency_service',
    'local_business',
    'creator',
    'marketplace',
  ];
  return allowed.includes(raw as BusinessType)
    ? (raw as BusinessType)
    : 'local_business';
}

function normalizePhase(value: unknown): GrowthPhase {
  const num = Number(value);
  if (num === 2 || num === 3) return num;
  return 1;
}

function normalizeTaskStatus(value: unknown): ApprovalTask['status'] {
  const raw = asString(value).toLowerCase();
  if (raw === 'approved' || raw === 'sent' || raw === 'completed') return 'approved';
  if (raw === 'rejected' || raw === 'cancelled') return 'rejected';
  if (raw === 'handoff_human' || raw === 'handoff') return 'handoff_human';
  if (raw === 'edited') return 'edited';
  return 'pending';
}

function formatTs(raw: unknown): string {
  const str = asString(raw);
  if (!str) return new Date().toISOString().slice(0, 16).replace('T', ' ');
  return str.replace('T', ' ').slice(0, 16);
}

export class SupabaseLiveClient {
  private readonly config: SupabaseRuntimeConfig;

  constructor(config: SupabaseRuntimeConfig) {
    this.config = config;
  }

  private async fetchTable(path: string): Promise<JsonRecord[]> {
    const res = await fetch(`${this.config.url}/rest/v1/${path}`, {
      method: 'GET',
      headers: buildSupabaseHeaders(this.config.anonKey),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw new Error(`Supabase 查詢失敗 (${res.status})：${errText || res.statusText}`);
    }

    const data = (await res.json()) as unknown;
    return Array.isArray(data) ? (data as JsonRecord[]) : [];
  }

  async loadWorkspaceState(): Promise<SalesPilotStoreState> {
    const mockBaseline = createInitialMockState();
    const templateBundle = Object.values(mockBaseline.tenants)[0];

    const [tenantRows, leadRows, taskRows] = await Promise.all([
      this.fetchTable('tenants?select=*&limit=20'),
      this.fetchTable('leads?select=*&order=created_at.desc&limit=50').catch(() => []),
      this.fetchTable('approval_tasks?select=*&order=created_at.desc&limit=50'),
    ]);

    if (tenantRows.length === 0) {
      throw new Error(
        `Supabase tenants 資料表回傳 0 筆資料（可能尚未建立租戶或受 RLS 權限攔截，請檢查 docs/INTEGRATION_CONTRACT.md 中的 RLS SQL）。`,
      );
    }

    const bundles: Record<string, TenantWorkspaceBundle> = {};

    for (const row of tenantRows) {
      const tenantKey =
        asString(row.tenant_key) || asString(row.slug) || asString(row.id) || 'demo_01';
      const rowId = asString(row.id) || tenantKey;
      const complianceLevel = normalizeCompliance(row.compliance_level);
      const tenantName =
        asString(row.name) || asString(row.company_name) || `雲端租戶 (${tenantKey})`;

      const matchingTasks = taskRows.filter((t) => {
        const tk = asString(t.tenant_key) || asString(t.tenant_id);
        return !tk || tk === tenantKey || tk === rowId;
      });

      const matchingLeads = leadRows.filter((l) => {
        const tk = asString(l.tenant_key) || asString(l.tenant_id);
        return !tk || tk === tenantKey || tk === rowId;
      });

      const mappedApprovals: ApprovalTask[] = matchingTasks.map((t, idx) => {
        const taskId = asString(t.id) || `sb-task-${idx}`;
        const aiDraft =
          asString(t.ai_draft) ||
          asString(t.draft_content) ||
          asString(t.content) ||
          '（此筆草稿內容為空）';
        const customerMsg =
          asString(t.customer_message) ||
          asString(t.incoming_message) ||
          asString(t.message_text);
        const lineUserId = asString(t.line_user_id) || null;
        const replyToken = asString(t.reply_token) || null;
        const scan = scanComplianceAndTone(aiDraft, complianceLevel);
        const displayName =
          asString(t.customer_name) ||
          asString(t.lead_name) ||
          (lineUserId ? `LINE 潛客 (${lineUserId.slice(0, 8)}…)` : `進線任務 #${taskId.slice(0, 6)}`);

        return {
          id: taskId,
          supabaseRowId: taskId,
          tenantId: tenantKey,
          leadId: asString(t.lead_id) || `lead-${taskId}`,
          leadName: displayName,
          agentCode: 'A02',
          channel: replyToken ? 'LINE Reply (免費)' : 'LINE Push (計費)',
          citedBrainPoints: customerMsg
            ? [`客戶來訊：${customerMsg.slice(0, 46)}`]
            : ['即時來自 Make #1 → Supabase approval_tasks'],
          content: aiDraft,
          customerMessage: customerMsg || undefined,
          lineUserId,
          replyToken,
          estimatedCostNtd: replyToken ? 0 : 0.18,
          costLabel: replyToken
            ? 'LINE Reply 優先（過期自動改 Push）'
            : 'LINE Push API（審批後即時發送）',
          complianceScan: {
            status: scan.status,
            flaggedTerms: scan.flaggedTerms,
            aiToneWarningCount: scan.aiStyleHits.length,
            aiClichéHits: scan.aiStyleHits.map((h) => h.term),
          },
          status: normalizeTaskStatus(t.status),
          createdAt: formatTs(t.created_at),
        };
      });

      // Synthesize lead radar entries from real leads table or approval_tasks
      const mappedLeads: LeadItem[] =
        matchingLeads.length > 0
          ? matchingLeads.map((l, idx) => {
              const lid = asString(l.id) || `sb-lead-${idx}`;
              const luid = asString(l.line_user_id) || null;
              const email = asString(l.email) || null;
              return {
                id: lid,
                tenantId: tenantKey,
                name:
                  asString(l.name) ||
                  asString(l.display_name) ||
                  (luid ? `LINE 客戶 (${luid.slice(0, 8)}…)` : `客戶 #${idx + 1}`),
                contextLabel:
                  asString(l.last_message) ||
                  asString(l.inquiry_summary) ||
                  'LINE 官方帳號即時進線',
                source: 'LINE OA',
                icpGrade: 'A',
                responseCountdownSec: 120,
                identityStitchStatus:
                  luid && email
                    ? 'matched_line_email'
                    : luid
                      ? 'line_only'
                      : 'email_only',
                lineUserId: luid,
                email,
                behavioralStrategy: '即時讀取 Supabase leads 紀錄，核准後透過 Make #2 回覆。',
                pdpaArticle8ConsentAt: asString(l.pdpa_consent_at) || null,
                stage: 'new',
                estimatedDealNtd: Number(l.estimated_deal_ntd) || 38000,
                inquirySummary:
                  asString(l.inquiry_summary) ||
                  asString(l.last_message) ||
                  '由 Make Scenario #1 寫入之真實進線紀錄。',
                createdAt: formatTs(l.created_at),
              };
            })
          : mappedApprovals.map((a) => ({
              id: a.leadId,
              tenantId: tenantKey,
              name: a.leadName,
              contextLabel: a.customerMessage ?? 'LINE 官方帳號進線',
              source: 'LINE OA',
              icpGrade: 'A',
              responseCountdownSec: 120,
              identityStitchStatus: a.lineUserId ? 'line_only' : 'email_only',
              lineUserId: a.lineUserId ?? null,
              email: null,
              behavioralStrategy: 'Make #1 自動萃取並由 Gemini 產生初稿，等待人工批准送出。',
              pdpaArticle8ConsentAt: a.createdAt,
              stage: a.status === 'approved' ? 'qualified' : 'new',
              estimatedDealNtd: 38000,
              inquirySummary: a.customerMessage ?? a.content,
              createdAt: a.createdAt,
            }));

      const pendingCount = mappedApprovals.filter((a) => a.status === 'pending').length;
      const rawBrain =
        row.company_brain && typeof row.company_brain === 'object'
          ? (row.company_brain as JsonRecord)
          : null;

      bundles[tenantKey] = {
        ...templateBundle,
        tenant: {
          ...templateBundle.tenant,
          id: tenantKey,
          tenantKey,
          name: tenantName,
          shortName: tenantName.slice(0, 8),
          industry: asString(row.industry) || templateBundle.tenant.industry,
          city: asString(row.city) || '台灣（Supabase 雲端）',
          website: asString(row.website) || templateBundle.tenant.website,
          businessType: normalizeBusinessType(row.business_type),
          complianceLevel,
          complianceNote:
            complianceLevel === 'high-risk'
              ? '高風險合規硬鎖已啟用：命中台灣法規禁語將鎖定發送鍵。'
              : 'Supabase 雲端多租戶即時模式：核准草稿將觸發 Make #2 Webhook 發送真實 LINE 回覆。',
          phase: normalizePhase(row.phase),
          integrations: {
            ...templateBundle.tenant.integrations,
            makeScenarioStatus: this.config.makeApproveWebhookUrl
              ? 'connected'
              : 'sandbox_mock',
            supabaseReady: true,
          },
        },
        brain: {
          ...templateBundle.brain,
          tenantId: tenantKey,
          positioning:
            (rawBrain && asString(rawBrain.positioning)) || templateBundle.brain.positioning,
          brandVoice: {
            ...templateBundle.brain.brandVoice,
            tone: (rawBrain && asString(rawBrain.tone)) || templateBundle.brain.brandVoice.tone,
          },
        },
        agents: templateBundle.agents.map((ag) => ({ ...ag, tenantId: tenantKey })),
        leads: mappedLeads,
        approvals: mappedApprovals,
        report: {
          ...templateBundle.report,
          tenantId: tenantKey,
          monthlyLeads: Math.max(mappedLeads.length, mappedApprovals.length),
          bookedMeetings: mappedApprovals.filter((a) => a.status === 'approved').length,
          executiveSummary: `目前連線至 Supabase 真實環境（${tenantKey}）：共讀取 ${mappedApprovals.length} 筆審批紀錄，尚有 ${pendingCount} 筆待您批准送出。`,
        },
      };
    }

    const activeTenantId = bundles[this.config.defaultTenantKey]
      ? this.config.defaultTenantKey
      : Object.keys(bundles)[0];

    return {
      activeTenantId,
      globalKillSwitch: false,
      killSwitchTriggeredAt: null,
      tenants: bundles,
    };
  }

  async approveAndDispatchViaMake(params: {
    tenantKey: string;
    task: ApprovalTask;
    approvedText: string;
  }): Promise<LiveDispatchResult> {
    const { tenantKey, task, approvedText } = params;

    if (!this.config.makeApproveWebhookUrl) {
      return {
        ok: false,
        message:
          '無法發送：尚未設定 VITE_MAKE_APPROVE_WEBHOOK_URL（Make #2 Webhook 網址），請先補齊 .env.local 後重試。',
      };
    }

    if (!task.lineUserId && !task.replyToken) {
      return {
        ok: false,
        message:
          '無法發送：此筆審批任務缺少 line_user_id 與 reply_token，無法指定 LINE 收件對象。',
      };
    }

    const rawId = task.supabaseRowId ?? task.id;
    const numericId = Number(rawId);
    const resolvedTaskId = Number.isFinite(numericId) && String(numericId) === String(rawId)
      ? numericId
      : rawId;

    const payload = {
      task_id: resolvedTaskId,
      approval_task_id: resolvedTaskId,
      tenant_key: tenantKey,
      line_user_id: task.lineUserId ?? '',
      reply_token: task.replyToken ?? '',
      approved_text: approvedText,
      ai_draft: approvedText,
      message: approvedText,
      delivery_mode: 'push_primary',
      compliance_acknowledged: Boolean(task.liabilityAcknowledged),
      approved_at: new Date().toISOString(),
    };

    let webhookRes: Response;
    try {
      webhookRes = await fetch(this.config.makeApproveWebhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
    } catch (err) {
      return {
        ok: false,
        message: `呼叫 Make #2 Webhook 網路失敗：${
          err instanceof Error ? err.message : '未知網路錯誤'
        }`,
      };
    }

    if (!webhookRes.ok) {
      const errBody = await webhookRes.text().catch(() => '');
      return {
        ok: false,
        httpStatus: webhookRes.status,
        message: `Make #2 Webhook 回傳錯誤 (${webhookRes.status})：${
          errBody || webhookRes.statusText
        }。資料庫狀態未更新，請檢查 Make #2 執行紀錄。`,
      };
    }

    // Update Supabase approval_tasks row after Make #2 confirms success
    const patchRes = await this.patchApprovalRow(task.supabaseRowId ?? task.id, {
      status: 'approved',
      ai_draft: approvedText,
      sent_at: new Date().toISOString(),
    });

    if (!patchRes.ok) {
      return {
        ok: false,
        httpStatus: patchRes.httpStatus,
        message: `Make #2 已接受發送，但更新 Supabase 狀態失敗：${patchRes.message}`,
      };
    }

    return {
      ok: true,
      httpStatus: webhookRes.status,
      message: '已觸發 Make #2 發送真實 LINE 回覆，並同步更新 Supabase 狀態為 approved。',
    };
  }

  async patchApprovalRow(
    rowId: string,
    patch: Record<string, unknown>,
  ): Promise<LiveDispatchResult> {
    const url = `${this.config.url}/rest/v1/approval_tasks?id=eq.${encodeURIComponent(
      rowId,
    )}`;

    const res = await fetch(url, {
      method: 'PATCH',
      headers: {
        ...buildSupabaseHeaders(this.config.anonKey),
        Prefer: 'return=minimal',
      },
      body: JSON.stringify(patch),
    });

    if (!res.ok) {
      // Fallback: if ai_draft column differs, retry updating status only
      if ('ai_draft' in patch && 'status' in patch) {
        const retry = await fetch(url, {
          method: 'PATCH',
          headers: {
            ...buildSupabaseHeaders(this.config.anonKey),
            Prefer: 'return=minimal',
          },
          body: JSON.stringify({ status: patch.status }),
        });
        if (retry.ok) {
          return { ok: true, httpStatus: retry.status, message: '狀態已同步更新至 Supabase。' };
        }
      }
      const errText = await res.text().catch(() => '');
      return {
        ok: false,
        httpStatus: res.status,
        message: `Supabase 更新失敗 (${res.status})：${errText || res.statusText}`,
      };
    }

    return { ok: true, httpStatus: res.status, message: '狀態已同步更新至 Supabase。' };
  }
}
