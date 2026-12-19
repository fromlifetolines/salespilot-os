import { getIndustryTemplate } from '../data/industryTemplates';
import { createInitialMockState } from '../data/mockTenants';
import { DEFAULT_UNIT_ECONOMICS } from './adDiagnostics';
import { normalizeBrandKit, sanitizeLogoDataUrl } from './brandKit';
import { scanComplianceAndTone } from './complianceEngine';
import { mergeTrackingConfig } from './trackingHealth';
import type { LeadTopicTag } from '../lib/attributionCapture';
import type {
  AdAngleType,
  AdCampaignItem,
  AdGoal,
  AdPerformanceSnapshot,
  AdPlatform,
  AdSnapshotExcludedReasons,
  AdSnapshotPlatform,
  AdSnapshotSummaryMetrics,
  ApprovalTask,
  AuditChecksMap,
  AuditSnapshot,
  AuditType,
  BrandKit,
  BrandLogoAsset,
  BusinessType,
  ComplianceLevel,
  DealStatus,
  GrowthPhase,
  IndustryKey,
  LeadItem,
  LifecycleConfig,
  RoutingConfig,
  RoutingInterceptTrigger,
  SalesPilotStoreState,
  SeoProfile,
  TenantWorkspaceBundle,
  TrackingConfig,
  UnitEconomics,
} from '../types/salespilot';

export const DEFAULT_LIVE_FORBIDDEN_WORDS: readonly string[] = [
  '絕對',
  '保證',
  '100%',
  '省超多',
  '全台第一',
] as const;

export const DEFAULT_ROUTING_CONFIG: RoutingConfig = {
  enableZeroCostReply: true,
  interceptTriggers: [
    'pricing_inquiry',
    'booking_or_deal',
    'complaint_negative',
    'forbidden_word_hit',
  ],
};

export interface SupabaseRuntimeConfig {
  canAuthenticate: boolean;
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

export interface LiveTenantBrainPayload {
  name: string;
  positioning: string;
  summary: string;
  pricingRules: string;
  tone: string;
  forbiddenWords: string[];
  complianceLevel: ComplianceLevel;
  routingConfig?: RoutingConfig;
  killSwitch?: boolean;
}

export interface LiveLeadDealPatch {
  dealStatus?: DealStatus;
  dealValue?: number;
  dealCurrency?: string;
  lostReason?: string | null;
  dealClosedAt?: string | null;
  dealUpdatedAt?: string | null;
  snoozeUntil?: string | null;
}

export interface LiveBrainTextFields {
  positioning: string;
  summary: string;
  tone: string;
  aiQuotableRange: string;
}

/**
 * Pure mapper for LIVE `company_brain` text fields.
 * Guarantees empty/missing LIVE values return '' and NEVER fall back to DEMO mock clinic strings.
 */
export function mapLiveBrainTextFields(rawBrain: JsonRecord | null): LiveBrainTextFields {
  const positioning = rawBrain ? asString(rawBrain.positioning) : '';
  const summaryRaw = rawBrain ? asString(rawBrain.summary) : '';
  const tone = rawBrain ? asString(rawBrain.tone) : '';
  const aiQuotableRange = rawBrain
    ? asString(rawBrain.pricing_rules ?? rawBrain.pricingRules)
    : '';
  return {
    positioning,
    summary: summaryRaw || positioning || '',
    tone,
    aiQuotableRange,
  };
}

export interface CreateTenantWizardPayload {
  name: string;
  tenantKey: string;
  industry: string;
  industryKey?: IndustryKey;
  complianceLevel: ComplianceLevel;
  forbiddenWords: string[];
  bossEmail: string;
}

type JsonRecord = Record<string, unknown>;

export function getSupabaseRuntimeConfig(): SupabaseRuntimeConfig {
  const url = (import.meta.env.VITE_SUPABASE_URL ?? '').trim().replace(/\/+$/, '');
  const anonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY ?? '').trim();
  const defaultTenantKey =
    (import.meta.env.VITE_DEFAULT_TENANT_KEY ?? 'demo_01').trim() || 'demo_01';
  const makeApproveWebhookUrl = (
    import.meta.env.VITE_MAKE_APPROVE_WEBHOOK_URL ?? ''
  ).trim();

  // Hard security guard: never allow privileged server keys in frontend bundles
  const secretPrefix = ['sb', 'secret', ''].join('_');
  const privilegedRole = ['service', 'role'].join('_');
  if (anonKey.startsWith(secretPrefix) || anonKey.includes(privilegedRole)) {
    return {
      canAuthenticate: false,
      url,
      anonKey: '',
      defaultTenantKey,
      makeApproveWebhookUrl,
      configError:
        '登入無法啟用，偵測到不可放於前端的私密金鑰，請改用公開 anon 金鑰後重試。',
    };
  }

  if (!url || !anonKey) {
    return {
      canAuthenticate: false,
      url,
      anonKey,
      defaultTenantKey,
      makeApproveWebhookUrl,
      configError: null,
    };
  }

  return {
    canAuthenticate: true,
    url,
    anonKey,
    defaultTenantKey,
    makeApproveWebhookUrl,
    configError: null,
  };
}

export function buildSupabaseHeaders(
  apiKey: string,
  accessToken?: string,
): Record<string, string> {
  const headers: Record<string, string> = {
    apikey: apiKey,
    'Content-Type': 'application/json',
  };
  if (accessToken) {
    headers.Authorization = `Bearer ${accessToken}`;
  } else if (apiKey.startsWith('eyJ')) {
    headers.Authorization = `Bearer ${apiKey}`;
  }
  return headers;
}

function asString(value: unknown, fallback = ''): string {
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  return fallback;
}

function asStringArray(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value
      .map((item) => asString(item).trim())
      .filter((item) => item.length > 0);
  }
  if (typeof value === 'string') {
    return value
      .split(/[、,，\n]+/)
      .map((item) => item.trim())
      .filter((item) => item.length > 0);
  }
  return [];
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
  private readonly accessToken: string;

  constructor(config: SupabaseRuntimeConfig, accessToken: string) {
    this.config = config;
    this.accessToken = accessToken;
  }

  private get headers(): Record<string, string> {
    return buildSupabaseHeaders(this.config.anonKey, this.accessToken);
  }

  private async fetchTable(path: string): Promise<JsonRecord[]> {
    const res = await fetch(`${this.config.url}/rest/v1/${path}`, {
      method: 'GET',
      headers: this.headers,
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw new Error(
        `雲端資料讀取失敗，Supabase 回傳狀態 ${res.status}（${
          errText || res.statusText
        }），請確認已執行正式登入型 RLS SQL 後重試。`,
      );
    }

    const data = (await res.json()) as unknown;
    return Array.isArray(data) ? (data as JsonRecord[]) : [];
  }

  async loadWorkspaceState(): Promise<SalesPilotStoreState> {
    const mockBaseline = createInitialMockState();
    const templateBundle = Object.values(mockBaseline.tenants)[0];

    const [tenantRows, leadRows, taskRows, adRows, snapshotRows, auditSnapRows] = await Promise.all([
      this.fetchTable('tenants?select=*&limit=50'),
      this.fetchTable('leads?select=*&order=created_at.desc&limit=100').catch(() => []),
      this.fetchTable('approval_tasks?select=*&order=created_at.desc&limit=100'),
      this.fetchTable('ad_campaigns?select=*&order=created_at.desc&limit=100').catch(() => []),
      this.fetchTable('ad_performance_snapshots?select=*&order=date_end.desc.nullslast,created_at.desc&limit=50').catch(() => []),
      this.fetchTable('audit_snapshots?select=*&order=created_at.desc&limit=50').catch(() => []),
    ]);

    if (tenantRows.length === 0) {
      throw new Error(
        '讀取雲端租戶失敗，資料庫回傳 0 筆紀錄，請確認已於 Supabase SQL Editor 執行 authenticated RLS 規則後重試。',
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

      const rawBrain =
        row.company_brain && typeof row.company_brain === 'object'
          ? (row.company_brain as JsonRecord)
          : null;

      const rawRouting =
        row.routing_config && typeof row.routing_config === 'object'
          ? (row.routing_config as JsonRecord)
          : null;
      const parsedTriggers = rawRouting
        ? (asStringArray(rawRouting.intercept_triggers ?? rawRouting.interceptTriggers) as RoutingInterceptTrigger[])
        : [];
      const routingConfig: RoutingConfig = {
        enableZeroCostReply:
          typeof rawRouting?.enable_zero_cost_reply === 'boolean'
            ? rawRouting.enable_zero_cost_reply
            : typeof rawRouting?.enableZeroCostReply === 'boolean'
              ? rawRouting.enableZeroCostReply
              : DEFAULT_ROUTING_CONFIG.enableZeroCostReply,
        interceptTriggers:
          parsedTriggers.length > 0
            ? parsedTriggers
            : [...DEFAULT_ROUTING_CONFIG.interceptTriggers],
      };

      const parsedForbidden = rawBrain
        ? asStringArray(rawBrain.forbidden_words ?? rawBrain.forbiddenWords)
        : [];
      const effectiveForbiddenWords =
        parsedForbidden.length > 0 ? parsedForbidden : [...DEFAULT_LIVE_FORBIDDEN_WORDS];

      const matchingTasks = taskRows.filter((t) => {
        const tk = asString(t.tenant_key) || asString(t.tenant_id);
        return !tk || tk === tenantKey || tk === rowId;
      });

      const matchingLeads = leadRows.filter((l) => {
        const tk = asString(l.tenant_key) || asString(l.tenant_id);
        return !tk || tk === tenantKey || tk === rowId;
      });

      const rawUnitEcon =
        row.unit_economics && typeof row.unit_economics === 'object'
          ? (row.unit_economics as JsonRecord)
          : null;
      const unitEconomics: UnitEconomics = {
        avgOrderValue:
          rawUnitEcon && Number.isFinite(Number(rawUnitEcon.avg_order_value))
            ? Math.max(0, Number(rawUnitEcon.avg_order_value))
            : DEFAULT_UNIT_ECONOMICS.avgOrderValue,
        grossMarginPct:
          rawUnitEcon && Number.isFinite(Number(rawUnitEcon.gross_margin_pct))
            ? Math.max(0, Math.min(100, Number(rawUnitEcon.gross_margin_pct)))
            : DEFAULT_UNIT_ECONOMICS.grossMarginPct,
        salesCycleDays:
          rawUnitEcon && Number.isFinite(Number(rawUnitEcon.sales_cycle_days))
            ? Math.max(0, Math.round(Number(rawUnitEcon.sales_cycle_days)))
            : DEFAULT_UNIT_ECONOMICS.salesCycleDays,
        currency:
          rawUnitEcon && asString(rawUnitEcon.currency)
            ? asString(rawUnitEcon.currency).toUpperCase()
            : DEFAULT_UNIT_ECONOMICS.currency,
      };

      const matchingSnapshots: AdPerformanceSnapshot[] = snapshotRows
        .filter((s) => asString(s.tenant_key) === tenantKey)
        .map((s, idx) => {
          const rawSummary =
            s.summary_metrics && typeof s.summary_metrics === 'object'
              ? (s.summary_metrics as AdSnapshotSummaryMetrics)
              : {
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
          const rawExcluded =
            s.excluded_reasons && typeof s.excluded_reasons === 'object'
              ? (s.excluded_reasons as AdSnapshotExcludedReasons)
              : { summaryRows: 0, inactiveRows: 0 };
          const platformRaw = asString(s.platform);
          const platform: AdSnapshotPlatform =
            platformRaw === 'meta' || platformRaw === 'google' ? platformRaw : 'other';
          return {
            id: asString(s.id) || `snap-${idx}`,
            tenantKey,
            platform,
            reportName: asString(s.report_name) || 'CSV 快照',
            dateStart: asString(s.date_start) || null,
            dateEnd: asString(s.date_end) || null,
            currency: asString(s.currency) || unitEconomics.currency,
            fileHash: asString(s.file_hash),
            resultTypeNote: asString(s.result_type_note) || null,
            summaryMetrics: {
              ...rawSummary,
              campaigns: Array.isArray(rawSummary.campaigns) ? rawSummary.campaigns : [],
              resultTypesDetected: Array.isArray(rawSummary.resultTypesDetected)
                ? rawSummary.resultTypesDetected
                : [],
            },
            excludedRowsCount: Number(s.excluded_rows_count) || 0,
            excludedReasons: {
              summaryRows: Number(rawExcluded.summaryRows) || 0,
              inactiveRows: Number(rawExcluded.inactiveRows) || 0,
            },
            createdAt: asString(s.created_at) || new Date().toISOString(),
          };
        });

      const matchingAds: AdCampaignItem[] = adRows
        .filter((ad) => {
          const tk = asString(ad.tenant_key);
          return tk === tenantKey;
        })
        .map((ad, idx) => ({
          id: asString(ad.id) || `ad-${idx}`,
          tenantKey,
          platform: (asString(ad.platform) as AdPlatform) || 'meta_fb_ig',
          goal: (asString(ad.goal) as AdGoal) || 'lead_inquiry',
          angle: (asString(ad.angle) as AdAngleType) || 'pain_point',
          angleLabel:
            asString(ad.angle) === 'contrarian'
              ? '切角 B｜反常識破框型'
              : asString(ad.angle) === 'social_proof'
                ? '切角 C｜情境見證型'
                : '切角 A｜痛點直擊型',
          headline: asString(ad.headline),
          body: asString(ad.body),
          cta: asString(ad.cta) || '立即洽詢',
          utmContent: asString(ad.utm_content) || null,
          status:
            asString(ad.status) === 'ready' || asString(ad.status) === 'archived'
              ? (asString(ad.status) as AdCampaignItem['status'])
              : 'draft',
          createdAt: formatTs(ad.created_at),
        }));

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
        const scan = scanComplianceAndTone(aiDraft, complianceLevel, effectiveForbiddenWords);
        const displayName =
          asString(t.customer_name) ||
          asString(t.lead_name) ||
          (lineUserId
            ? `LINE 潛客 (${lineUserId.slice(0, 8)}…)`
            : `進線任務 #${taskId.slice(0, 6)}`);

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
          sentAt: asString(t.sent_at) || null,
          createdAt: asString(t.created_at) || new Date().toISOString(),
        };
      });

      const mappedLeads: LeadItem[] =
        matchingLeads.length > 0
          ? matchingLeads.map((l, idx) => {
              const lid = asString(l.id) || `sb-lead-${idx}`;
              const luid = asString(l.line_user_id) || null;
              const email = asString(l.email) || null;
              const dealStatusRaw = asString(l.deal_status).toLowerCase();
              const dealStatus: DealStatus =
                dealStatusRaw === 'won' || dealStatusRaw === 'lost' ? dealStatusRaw : 'open';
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
                estimatedDealNtd: Number(l.estimated_deal_ntd) || 0,
                dealStatus,
                dealValue: Number.isFinite(Number(l.deal_value))
                  ? Math.max(0, Number(l.deal_value))
                  : 0,
                dealCurrency: asString(l.deal_currency) || unitEconomics.currency,
                lostReason: asString(l.lost_reason) || null,
                dealClosedAt: asString(l.deal_closed_at) || null,
                dealUpdatedAt: asString(l.deal_updated_at ?? l.updated_at) || null,
                lastCustomerMessageAt: asString(l.last_customer_message_at) || null,
                snoozeUntil: asString(l.snooze_until) || null,
                inquirySummary:
                  asString(l.inquiry_summary) ||
                  asString(l.last_message) ||
                  '由 Make Scenario #1 寫入之真實進線紀錄。',
                createdAt: asString(l.created_at) || new Date().toISOString(),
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
              estimatedDealNtd: unitEconomics.avgOrderValue > 0 ? unitEconomics.avgOrderValue : 0,
              inquirySummary: a.customerMessage ?? a.content,
              createdAt: a.createdAt,
            }));

      const pendingCount = mappedApprovals.filter((a) => a.status === 'pending').length;

      const rawIndustryKey = asString(row.industry_key);
      const industryKey: IndustryKey = getIndustryTemplate(rawIndustryKey).key;
      const rawAuditChecks =
        row.audit_checks && typeof row.audit_checks === 'object'
          ? (row.audit_checks as AuditChecksMap)
          : {};
      const matchingAuditSnapshots: AuditSnapshot[] = auditSnapRows
        .filter((s) => asString(s.tenant_key) === tenantKey)
        .map((s, idx) => {
          const typeRaw = asString(s.audit_type);
          const auditType: AuditType =
            typeRaw === 'tracking' ||
            typeRaw === 'google_ads' ||
            typeRaw === 'meta_ads'
              ? typeRaw
              : 'combined';
          const scoreRaw = s.verified_score;
          const verifiedScore =
            scoreRaw === null || scoreRaw === undefined || scoreRaw === ''
              ? null
              : Number.isFinite(Number(scoreRaw))
                ? Number(scoreRaw)
                : null;
          return {
            id: asString(s.id) || `audit-snap-${idx}`,
            tenantKey,
            auditType,
            verifiedScore,
            coveragePct: Number.isFinite(Number(s.coverage_pct))
              ? Number(s.coverage_pct)
              : 0,
            passCount: Number(s.pass_count) || 0,
            warnCount: Number(s.warn_count) || 0,
            failCount: Number(s.fail_count) || 0,
            unverifiedCount: Number(s.unverified_count) || 0,
            payload:
              s.payload && typeof s.payload === 'object'
                ? (s.payload as Record<string, unknown>)
                : {},
            createdAt: asString(s.created_at) || new Date().toISOString(),
          };
        });

      const rawBrandKit =
        row.brand_kit && typeof row.brand_kit === 'object'
          ? normalizeBrandKit(row.brand_kit as Partial<BrandKit>)
          : normalizeBrandKit(null);
      const rawSeoProfile =
        row.seo_profile && typeof row.seo_profile === 'object'
          ? (row.seo_profile as Partial<SeoProfile>)
          : null;
      const seoProfile: SeoProfile = {
        brandName: asString(rawSeoProfile?.brandName) || tenantName,
        canonicalBaseUrl: asString(rawSeoProfile?.canonicalBaseUrl),
        publicContactEmail: asString(rawSeoProfile?.publicContactEmail),
        socialProfiles: asStringArray(rawSeoProfile?.socialProfiles),
        lastAuditSummary: asString(rawSeoProfile?.lastAuditSummary),
      };

      bundles[tenantKey] = {
        ...templateBundle,
        tenant: {
          ...templateBundle.tenant,
          id: tenantKey,
          tenantKey,
          name: tenantName,
          shortName: tenantName.slice(0, 8),
          industry: asString(row.industry) || templateBundle.tenant.industry,
          industryKey,
          city: asString(row.city) || '台灣（Supabase LIVE）',
          website: asString(row.website) || templateBundle.tenant.website,
          businessType: normalizeBusinessType(row.business_type),
          complianceLevel,
          complianceNote:
            complianceLevel === 'high-risk'
              ? '高風險合規硬鎖已啟用：命中台灣法規禁語將鎖定發送鍵。'
              : 'LIVE 真實營運模式：企業大腦修改會同步至 Supabase，核准草稿將透過 Make #2 發送真實 LINE 回覆。',
          phase: normalizePhase(row.phase),
          killSwitch: Boolean(row.kill_switch),
          lineChannelStatus: asString(row.line_channel_status) || 'connected',
          routingConfig,
          unitEconomics,
          auditChecks: rawAuditChecks,
          brandKit: rawBrandKit,
          seoProfile,
          avgOrderValueNtd: unitEconomics.avgOrderValue,
          integrations: {
            ...templateBundle.tenant.integrations,
            makeScenarioStatus: this.config.makeApproveWebhookUrl
              ? 'connected'
              : 'sandbox_mock',
            supabaseReady: true,
          },
        },
        brain: (() => {
          const liveText = mapLiveBrainTextFields(rawBrain);
          return {
            ...templateBundle.brain,
            tenantId: tenantKey,
            coreProducts: [],
            positioning: liveText.positioning,
            summary: liveText.summary,
            brandVoice: {
              ...templateBundle.brain.brandVoice,
              tone: liveText.tone,
              forbiddenWords: effectiveForbiddenWords,
            },
            quoteHandoffRedline: {
              ...templateBundle.brain.quoteHandoffRedline,
              aiQuotableRange: liveText.aiQuotableRange,
            },
            lastUpdatedAt: formatTs(row.updated_at ?? row.created_at),
            lastIngestSource: 'Supabase tenants 雲端同步',
          };
        })(),
        agents: templateBundle.agents.map((ag) => ({ ...ag, tenantId: tenantKey })),
        leads: mappedLeads,
        approvals: mappedApprovals,
        adCampaigns: matchingAds,
        adSnapshots: matchingSnapshots,
        auditSnapshots: matchingAuditSnapshots,
        report: {
          ...templateBundle.report,
          tenantId: tenantKey,
          monthlyLeads: Math.max(mappedLeads.length, mappedApprovals.length),
          bookedMeetings: mappedApprovals.filter((a) => a.status === 'approved').length,
          executiveSummary: `目前連線至 Supabase LIVE 環境（${tenantKey}）：共讀取 ${mappedApprovals.length} 筆審批紀錄，尚有 ${pendingCount} 筆待批准送出。`,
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

  async saveTenantBrainToCloud(
    tenantKey: string,
    payload: LiveTenantBrainPayload,
  ): Promise<LiveDispatchResult> {
    const url = `${this.config.url}/rest/v1/tenants?tenant_key=eq.${encodeURIComponent(
      tenantKey,
    )}`;

    const companyBrainJson = {
      positioning: payload.positioning.trim(),
      summary: payload.summary.trim(),
      pricing_rules: payload.pricingRules.trim(),
      tone: payload.tone.trim(),
      forbidden_words: payload.forbiddenWords,
      updated_at: new Date().toISOString(),
    };

    const patchBody: Record<string, unknown> = {
      name: payload.name.trim(),
      compliance_level: payload.complianceLevel,
      company_brain: companyBrainJson,
    };

    if (payload.routingConfig) {
      patchBody.routing_config = {
        enable_zero_cost_reply: payload.routingConfig.enableZeroCostReply,
        intercept_triggers: payload.routingConfig.interceptTriggers,
      };
    }

    if (typeof payload.killSwitch === 'boolean') {
      patchBody.kill_switch = payload.killSwitch;
    }

    try {
      let res = await fetch(url, {
        method: 'PATCH',
        headers: {
          ...this.headers,
          Prefer: 'return=representation',
        },
        body: JSON.stringify(patchBody),
      });

      // Graceful fallback if routing_config column hasn't been migrated yet
      if (!res.ok && patchBody.routing_config) {
        const fallbackBody = { ...patchBody };
        delete fallbackBody.routing_config;
        res = await fetch(url, {
          method: 'PATCH',
          headers: {
            ...this.headers,
            Prefer: 'return=representation',
          },
          body: JSON.stringify(fallbackBody),
        });
      }

      if (!res.ok) {
        const errText = await res.text().catch(() => '');
        return {
          ok: false,
          httpStatus: res.status,
          message: `儲存失敗，Supabase 拒絕更新（${res.status}：${
            errText || res.statusText
          }），請確認已執行 authenticated 更新權限 SQL 後重試。`,
        };
      }

      const updatedRows = (await res.json().catch(() => [])) as unknown[];
      if (Array.isArray(updatedRows) && updatedRows.length === 0) {
        return {
          ok: false,
          httpStatus: res.status,
          message:
            '儲存失敗，找不到對應租戶或缺少更新權限，請確認已於 Supabase SQL Editor 執行正式 RLS SQL 後重試。',
        };
      }

      return {
        ok: true,
        httpStatus: res.status,
        message: '企業大腦設定已同步至 Supabase 雲端，Make #1 下次進線將立即套用最新語氣與禁語黑名單。',
      };
    } catch {
      return {
        ok: false,
        message: '儲存失敗，無法連線至 Supabase 雲端資料庫，請檢查網路狀態後重試。',
      };
    }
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
          '發送失敗，尚未設定 VITE_MAKE_APPROVE_WEBHOOK_URL，請補齊環境變數設定後重試。',
      };
    }

    if (!task.lineUserId && !task.replyToken) {
      return {
        ok: false,
        message:
          '發送失敗，此筆任務缺少 line_user_id 與 reply_token，請確認 Make #1 入庫欄位後重試。',
      };
    }

    const rawId = task.supabaseRowId ?? task.id;
    const numericId = Number(rawId);
    const resolvedTaskId =
      Number.isFinite(numericId) && String(numericId) === String(rawId)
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
    } catch {
      return {
        ok: false,
        message: '發送失敗，呼叫 Make #2 Webhook 發生網路中斷，請檢查網路狀態後重試。',
      };
    }

    if (!webhookRes.ok) {
      const errBody = await webhookRes.text().catch(() => '');
      return {
        ok: false,
        httpStatus: webhookRes.status,
        message: `發送失敗，Make #2 回傳狀態 ${webhookRes.status}（${
          errBody || webhookRes.statusText
        }），資料庫狀態未變更，請檢查 Make #2 執行紀錄後重試。`,
      };
    }

    const patchRes = await this.patchApprovalRow(task.supabaseRowId ?? task.id, {
      status: 'approved',
      ai_draft: approvedText,
      sent_at: new Date().toISOString(),
    });

    if (!patchRes.ok) {
      return {
        ok: false,
        httpStatus: patchRes.httpStatus,
        message: `發送已觸發但同步資料庫失敗，${patchRes.message}`,
      };
    }

    return {
      ok: true,
      httpStatus: webhookRes.status,
      message: '已透過 Make #2 發送真實 LINE 回覆，並同步更新 Supabase 狀態為已批准。',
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
        ...this.headers,
        Prefer: 'return=minimal',
      },
      body: JSON.stringify(patch),
    });

    if (!res.ok) {
      if ('ai_draft' in patch && 'status' in patch) {
        const retry = await fetch(url, {
          method: 'PATCH',
          headers: {
            ...this.headers,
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
        message: `Supabase 更新失敗（${res.status}：${errText || res.statusText}），請重試。`,
      };
    }

    return { ok: true, httpStatus: res.status, message: '狀態已同步更新至 Supabase。' };
  }

  async saveAdCampaignToCloud(
    tenantKey: string,
    item: Omit<AdCampaignItem, 'id' | 'tenantKey' | 'createdAt'>,
  ): Promise<LiveDispatchResult> {
    const bodyWithUtm: Record<string, unknown> = {
      tenant_key: tenantKey,
      platform: item.platform,
      goal: item.goal,
      angle: item.angle,
      headline: item.headline,
      body: item.body,
      cta: item.cta,
      status: item.status,
    };
    if (item.utmContent) {
      bodyWithUtm.utm_content = item.utmContent;
    }

    try {
      let res = await fetch(`${this.config.url}/rest/v1/ad_campaigns`, {
        method: 'POST',
        headers: {
          ...this.headers,
          Prefer: 'return=representation',
        },
        body: JSON.stringify(bodyWithUtm),
      });

      if (!res.ok && 'utm_content' in bodyWithUtm) {
        const fallbackBody = { ...bodyWithUtm };
        delete fallbackBody.utm_content;
        res = await fetch(`${this.config.url}/rest/v1/ad_campaigns`, {
          method: 'POST',
          headers: {
            ...this.headers,
            Prefer: 'return=representation',
          },
          body: JSON.stringify(fallbackBody),
        });
      }

      if (!res.ok) {
        const errText = await res.text().catch(() => '');
        return {
          ok: false,
          httpStatus: res.status,
          message: `收藏廣告草稿失敗，資料庫回傳 ${res.status}（${
            errText || res.statusText
          }），請確認已執行 docs/phase3-migration.sql 建立 ad_campaigns 資料表。`,
        };
      }

      return { ok: true, httpStatus: res.status, message: '已收藏至 Supabase 雲端廣告彈藥庫。' };
    } catch {
      return {
        ok: false,
        message: '收藏廣告草稿失敗，無法連線至 Supabase，請檢查網路狀態後重試。',
      };
    }
  }

  async saveTenantUnitEconomics(
    tenantKey: string,
    unitEconomics: UnitEconomics,
  ): Promise<LiveDispatchResult> {
    const url = `${this.config.url}/rest/v1/tenants?tenant_key=eq.${encodeURIComponent(
      tenantKey,
    )}`;
    try {
      const res = await fetch(url, {
        method: 'PATCH',
        headers: {
          ...this.headers,
          Prefer: 'return=representation',
        },
        body: JSON.stringify({
          unit_economics: {
            avg_order_value: Math.max(0, unitEconomics.avgOrderValue),
            gross_margin_pct: Math.max(0, Math.min(100, unitEconomics.grossMarginPct)),
            sales_cycle_days: Math.max(0, Math.round(unitEconomics.salesCycleDays)),
            currency: (unitEconomics.currency || 'TWD').toUpperCase(),
          },
        }),
      });

      if (!res.ok) {
        const errText = await res.text().catch(() => '');
        return {
          ok: false,
          httpStatus: res.status,
          message: `單位經濟儲存失敗，Supabase 回傳 ${res.status}（${
            errText || res.statusText
          }），請確認已執行 docs/phase4-migration.sql 後重試。`,
        };
      }

      return {
        ok: true,
        httpStatus: res.status,
        message: '單位經濟參數已同步至 Supabase 雲端，真實戰報將以此單一來源計算保本門檻。',
      };
    } catch {
      return {
        ok: false,
        message: '單位經濟儲存失敗，無法連線至 Supabase 雲端資料庫，請檢查網路後重試。',
      };
    }
  }

  async updateLeadDeal(
    leadId: string,
    patch: LiveLeadDealPatch,
  ): Promise<LiveDispatchResult> {
    const url = `${this.config.url}/rest/v1/leads?id=eq.${encodeURIComponent(leadId)}`;
    const body: Record<string, unknown> = {
      deal_updated_at: new Date().toISOString(),
    };
    if (patch.dealStatus !== undefined) body.deal_status = patch.dealStatus;
    if (patch.dealValue !== undefined) body.deal_value = Math.max(0, patch.dealValue);
    if (patch.dealCurrency !== undefined) body.deal_currency = patch.dealCurrency;
    if (patch.lostReason !== undefined) body.lost_reason = patch.lostReason;
    if (patch.dealClosedAt !== undefined) body.deal_closed_at = patch.dealClosedAt;
    if (patch.snoozeUntil !== undefined) body.snooze_until = patch.snoozeUntil;

    try {
      const res = await fetch(url, {
        method: 'PATCH',
        headers: {
          ...this.headers,
          Prefer: 'return=representation',
        },
        body: JSON.stringify(body),
      });

      if (!res.ok) {
        const errText = await res.text().catch(() => '');
        return {
          ok: false,
          httpStatus: res.status,
          message: `成交狀態儲存失敗，Supabase 回傳 ${res.status}（${
            errText || res.statusText
          }），請確認已執行 docs/phase4-migration.sql 後重試。`,
        };
      }

      return {
        ok: true,
        httpStatus: res.status,
        message: '已更新至雲端 leads 紀錄。',
      };
    } catch {
      return {
        ok: false,
        message: '成交狀態儲存失敗，無法連線至 Supabase，請檢查網路狀態後重試。',
      };
    }
  }

  async insertAdPerformanceSnapshot(
    tenantKey: string,
    snapshot: Omit<AdPerformanceSnapshot, 'id' | 'tenantKey' | 'createdAt'>,
    userId?: string | null,
  ): Promise<LiveDispatchResult> {
    try {
      const body: Record<string, unknown> = {
        tenant_key: tenantKey,
        platform: snapshot.platform,
        report_name: snapshot.reportName,
        date_start: snapshot.dateStart,
        date_end: snapshot.dateEnd,
        currency: snapshot.currency,
        file_hash: snapshot.fileHash,
        result_type_note: snapshot.resultTypeNote,
        summary_metrics: snapshot.summaryMetrics,
        excluded_rows_count: snapshot.excludedRowsCount,
        excluded_reasons: snapshot.excludedReasons,
      };
      if (userId) body.imported_by = userId;

      const res = await fetch(`${this.config.url}/rest/v1/ad_performance_snapshots`, {
        method: 'POST',
        headers: {
          ...this.headers,
          Prefer: 'return=representation',
        },
        body: JSON.stringify(body),
      });

      if (res.status === 409) {
        return {
          ok: false,
          httpStatus: 409,
          message: '上傳已阻擋，雲端已存在相同 SHA-256 雜湊的 CSV 快照，請勿重複匯入。',
        };
      }

      if (!res.ok) {
        const errText = await res.text().catch(() => '');
        return {
          ok: false,
          httpStatus: res.status,
          message: `寫入廣告快照失敗，Supabase 回傳 ${res.status}（${
            errText || res.statusText
          }），請確認已執行 docs/phase4-migration.sql 後重試。`,
        };
      }

      return {
        ok: true,
        httpStatus: res.status,
        message: '廣告 CSV 清洗後快照已寫入雲端（僅存彙總指標，不保存原始檔或個資）。',
      };
    } catch {
      return {
        ok: false,
        message: '寫入廣告快照失敗，無法連線至 Supabase，請檢查網路狀態後重試。',
      };
    }
  }

  async deleteAdCampaignFromCloud(campaignId: string): Promise<LiveDispatchResult> {
    try {
      const res = await fetch(
        `${this.config.url}/rest/v1/ad_campaigns?id=eq.${encodeURIComponent(campaignId)}`,
        {
          method: 'DELETE',
          headers: this.headers,
        },
      );
      if (!res.ok) {
        const errText = await res.text().catch(() => '');
        return {
          ok: false,
          httpStatus: res.status,
          message: `移除廣告草稿失敗（${res.status}：${errText || res.statusText}），請重試。`,
        };
      }
      return { ok: true, httpStatus: res.status, message: '已從雲端彈藥庫移除。' };
    } catch {
      return {
        ok: false,
        message: '移除廣告草稿失敗，無法連線至雲端資料庫，請檢查網路狀態後重試。',
      };
    }
  }

  async saveAuditChecks(
    tenantKey: string,
    auditChecks: AuditChecksMap,
  ): Promise<LiveDispatchResult> {
    const url = `${this.config.url}/rest/v1/tenants?tenant_key=eq.${encodeURIComponent(
      tenantKey,
    )}`;
    try {
      const res = await fetch(url, {
        method: 'PATCH',
        headers: {
          ...this.headers,
          Prefer: 'return=representation',
        },
        body: JSON.stringify({ audit_checks: auditChecks }),
      });

      if (!res.ok) {
        const errText = await res.text().catch(() => '');
        return {
          ok: false,
          httpStatus: res.status,
          message: `儲存體檢草稿失敗，資料庫缺少欄位或拒絕寫入（${res.status}：${
            errText || res.statusText
          }），請先於 Supabase SQL Editor 執行 docs/wave1-migration.sql 後重試。`,
        };
      }

      return {
        ok: true,
        httpStatus: res.status,
        message: '已同步儲存最新體檢草稿與查核依據至 Supabase。',
      };
    } catch {
      return {
        ok: false,
        message: '儲存體檢草稿失敗，無法連線至 Supabase，請檢查網路後重試。',
      };
    }
  }

  async saveTenantIndustryKey(
    tenantKey: string,
    industryKey: IndustryKey,
    patch?: {
      industry?: string;
      complianceLevel?: ComplianceLevel;
      unitEconomics?: UnitEconomics;
      forbiddenWords?: string[];
    },
  ): Promise<LiveDispatchResult> {
    const url = `${this.config.url}/rest/v1/tenants?tenant_key=eq.${encodeURIComponent(
      tenantKey,
    )}`;
    const body: Record<string, unknown> = { industry_key: industryKey };
    if (patch?.industry) body.industry = patch.industry;
    if (patch?.complianceLevel) body.compliance_level = patch.complianceLevel;
    if (patch?.unitEconomics) {
      body.unit_economics = {
        avg_order_value: Math.max(0, patch.unitEconomics.avgOrderValue),
        gross_margin_pct: Math.max(0, Math.min(100, patch.unitEconomics.grossMarginPct)),
        sales_cycle_days: Math.max(0, Math.round(patch.unitEconomics.salesCycleDays)),
        currency: (patch.unitEconomics.currency || 'TWD').toUpperCase(),
      };
    }
    try {
      const res = await fetch(url, {
        method: 'PATCH',
        headers: {
          ...this.headers,
          Prefer: 'return=representation',
        },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const errText = await res.text().catch(() => '');
        return {
          ok: false,
          httpStatus: res.status,
          message: `套用產業模板失敗，資料庫尚未包含 industry_key 欄位（${res.status}：${
            errText || res.statusText
          }），請先執行 docs/wave1-migration.sql 後重試。`,
        };
      }
      return {
        ok: true,
        httpStatus: res.status,
        message: '已套用產業參考模板至雲端租戶（未動到既有客單價與已存文案）。',
      };
    } catch {
      return {
        ok: false,
        message: '套用產業模板失敗，無法連線至 Supabase，請檢查網路後重試。',
      };
    }
  }

  async saveBrandKit(
    tenantKey: string,
    brandKit: BrandKit,
  ): Promise<LiveDispatchResult> {
    const safeKit = normalizeBrandKit(brandKit);
    const url = `${this.config.url}/rest/v1/tenants?tenant_key=eq.${encodeURIComponent(
      tenantKey,
    )}`;
    try {
      const res = await fetch(url, {
        method: 'PATCH',
        headers: {
          ...this.headers,
          Prefer: 'return=representation',
        },
        body: JSON.stringify({ brand_kit: safeKit }),
      });
      if (!res.ok) {
        const errText = await res.text().catch(() => '');
        return {
          ok: false,
          httpStatus: res.status,
          message: `儲存品牌設定失敗，資料庫缺少欄位或拒絕寫入（${res.status}：${
            errText || res.statusText
          }），請先於 Supabase SQL Editor 執行 docs/wave2-migration.sql 後重試。`,
        };
      }
      return {
        ok: true,
        httpStatus: res.status,
        message: '已儲存品牌視覺與語氣設定至 Supabase（僅存輕量 JSON，不影響 Make #1 速度）。',
      };
    } catch {
      return {
        ok: false,
        message: '儲存品牌設定失敗，無法連線至 Supabase，請檢查網路後重試。',
      };
    }
  }

  async saveSeoProfile(
    tenantKey: string,
    seoProfile: SeoProfile,
  ): Promise<LiveDispatchResult> {
    const url = `${this.config.url}/rest/v1/tenants?tenant_key=eq.${encodeURIComponent(
      tenantKey,
    )}`;
    try {
      const res = await fetch(url, {
        method: 'PATCH',
        headers: {
          ...this.headers,
          Prefer: 'return=representation',
        },
        body: JSON.stringify({ seo_profile: seoProfile }),
      });
      if (!res.ok) {
        const errText = await res.text().catch(() => '');
        return {
          ok: false,
          httpStatus: res.status,
          message: `儲存搜尋設定失敗，資料庫缺少 seo_profile 欄位（${res.status}：${
            errText || res.statusText
          }），請先執行 docs/wave2-migration.sql 後重試。`,
        };
      }
      return {
        ok: true,
        httpStatus: res.status,
        message: '已同步儲存搜尋與公開資料設定。',
      };
    } catch {
      return {
        ok: false,
        message: '儲存搜尋設定失敗，無法連線至 Supabase，請檢查網路後重試。',
      };
    }
  }

  async fetchBrandLogo(tenantKey: string): Promise<BrandLogoAsset | null> {
    try {
      const rows = await this.fetchTable(
        `tenant_brand_assets?tenant_key=eq.${encodeURIComponent(
          tenantKey,
        )}&asset_type=eq.logo&select=mime_type,data_url,updated_at&limit=1`,
      );
      if (rows.length === 0) return null;
      const safeUrl = sanitizeLogoDataUrl(rows[0].data_url);
      if (!safeUrl) return null;
      const mimeRaw = asString(rows[0].mime_type);
      const mimeType: BrandLogoAsset['mimeType'] =
        mimeRaw === 'image/webp' || mimeRaw === 'image/jpeg'
          ? mimeRaw
          : 'image/png';
      return {
        mimeType,
        dataUrl: safeUrl,
        updatedAt: asString(rows[0].updated_at) || undefined,
      };
    } catch {
      return null;
    }
  }

  async saveBrandLogo(
    tenantKey: string,
    asset: BrandLogoAsset,
  ): Promise<LiveDispatchResult> {
    const safeUrl = sanitizeLogoDataUrl(asset.dataUrl);
    if (!safeUrl) {
      return {
        ok: false,
        message: '上傳 Logo 失敗，圖片格式不符合安全白名單（僅接受 PNG/WebP/JPG），請重新上傳。',
      };
    }
    try {
      const res = await fetch(`${this.config.url}/rest/v1/tenant_brand_assets`, {
        method: 'POST',
        headers: {
          ...this.headers,
          Prefer: 'resolution=merge-duplicates,return=representation',
        },
        body: JSON.stringify({
          tenant_key: tenantKey,
          asset_type: 'logo',
          mime_type: asset.mimeType,
          data_url: safeUrl,
          updated_at: new Date().toISOString(),
        }),
      });
      if (!res.ok) {
        const errText = await res.text().catch(() => '');
        return {
          ok: false,
          httpStatus: res.status,
          message: `上傳 Logo 失敗，資料表尚未建立或檔案過大（${res.status}：${
            errText || res.statusText
          }），請先執行 docs/wave2-migration.sql 後重試。`,
        };
      }
      return {
        ok: true,
        httpStatus: res.status,
        message: '已將壓縮後 Logo 安全存入獨立資產表（tenant_brand_assets）。',
      };
    } catch {
      return {
        ok: false,
        message: '上傳 Logo 失敗，無法連線至 Supabase，請檢查網路後重試。',
      };
    }
  }

  async deleteBrandLogo(tenantKey: string): Promise<LiveDispatchResult> {
    try {
      const res = await fetch(
        `${this.config.url}/rest/v1/tenant_brand_assets?tenant_key=eq.${encodeURIComponent(
          tenantKey,
        )}&asset_type=eq.logo`,
        {
          method: 'DELETE',
          headers: this.headers,
        },
      );
      if (!res.ok) {
        const errText = await res.text().catch(() => '');
        return {
          ok: false,
          httpStatus: res.status,
          message: `移除 Logo 失敗（${res.status}：${errText || res.statusText}），請確認已執行 docs/wave2-migration.sql 後重試。`,
        };
      }
      return { ok: true, httpStatus: res.status, message: '已移除雲端品牌 Logo。' };
    } catch {
      return {
        ok: false,
        message: '移除 Logo 失敗，無法連線至 Supabase，請檢查網路後重試。',
      };
    }
  }

  async fetchAuditSnapshots(tenantKey: string): Promise<AuditSnapshot[]> {
    try {
      const rows = await this.fetchTable(
        `audit_snapshots?tenant_key=eq.${encodeURIComponent(
          tenantKey,
        )}&order=created_at.desc&limit=50`,
      );
      return rows.map((s, idx) => ({
        id: asString(s.id) || `audit-snap-${idx}`,
        tenantKey,
        auditType:
          asString(s.audit_type) === 'tracking' ||
          asString(s.audit_type) === 'google_ads' ||
          asString(s.audit_type) === 'meta_ads'
            ? (asString(s.audit_type) as AuditType)
            : 'combined',
        verifiedScore:
          s.verified_score === null || s.verified_score === undefined
            ? null
            : Number.isFinite(Number(s.verified_score))
              ? Number(s.verified_score)
              : null,
        coveragePct: Number.isFinite(Number(s.coverage_pct))
          ? Number(s.coverage_pct)
          : 0,
        passCount: Number(s.pass_count) || 0,
        warnCount: Number(s.warn_count) || 0,
        failCount: Number(s.fail_count) || 0,
        unverifiedCount: Number(s.unverified_count) || 0,
        payload:
          s.payload && typeof s.payload === 'object'
            ? (s.payload as Record<string, unknown>)
            : {},
        createdAt: asString(s.created_at) || new Date().toISOString(),
      }));
    } catch {
      return [];
    }
  }

  async createAuditSnapshot(
    tenantKey: string,
    snapshot: Omit<AuditSnapshot, 'id' | 'tenantKey' | 'createdAt'>,
    userId?: string | null,
  ): Promise<LiveDispatchResult> {
    try {
      const body: Record<string, unknown> = {
        tenant_key: tenantKey,
        audit_type: snapshot.auditType,
        verified_score: snapshot.verifiedScore,
        coverage_pct: snapshot.coveragePct,
        pass_count: snapshot.passCount,
        warn_count: snapshot.warnCount,
        fail_count: snapshot.failCount,
        unverified_count: snapshot.unverifiedCount,
        payload: snapshot.payload,
      };
      if (userId) body.created_by = userId;

      const res = await fetch(`${this.config.url}/rest/v1/audit_snapshots`, {
        method: 'POST',
        headers: {
          ...this.headers,
          Prefer: 'return=representation',
        },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const errText = await res.text().catch(() => '');
        return {
          ok: false,
          httpStatus: res.status,
          message: `儲存體檢歷史快照失敗，資料表尚未建立或權限不足（${res.status}：${
            errText || res.statusText
          }），請先執行 docs/wave1-migration.sql 後重試。`,
        };
      }
      return {
        ok: true,
        httpStatus: res.status,
        message: '已寫入本次正式體檢快照（Append-only 留痕）。',
      };
    } catch {
      return {
        ok: false,
        message: '儲存體檢歷史快照失敗，無法連線至 Supabase，請檢查網路後重試。',
      };
    }
  }

  async createNewTenantInCloud(
    payload: CreateTenantWizardPayload,
  ): Promise<LiveDispatchResult> {
    const cleanKey = payload.tenantKey.trim().toLowerCase();
    const baseBody: Record<string, unknown> = {
      tenant_key: cleanKey,
      name: payload.name.trim(),
      industry: payload.industry,
      industry_key: payload.industryKey ?? 'general',
      compliance_level: payload.complianceLevel,
      line_channel_status: 'pending_setup',
      kill_switch: false,
      company_brain: {
        positioning: `${payload.name.trim()}｜${payload.industry}專屬顧問服務`,
        summary: `由代理商管理中心開通之新租戶（${payload.industry}）。`,
        pricing_rules: '標準項目提供公開參考區間；客製報價與特殊議價一律轉真人業務。',
        tone: '專業務實、直白好懂、不誇大承諾',
        forbidden_words: payload.forbiddenWords,
      },
      routing_config: {
        enable_zero_cost_reply: true,
        intercept_triggers: DEFAULT_ROUTING_CONFIG.interceptTriggers,
      },
    };
    try {
      let res = await fetch(`${this.config.url}/rest/v1/tenants`, {
        method: 'POST',
        headers: {
          ...this.headers,
          Prefer: 'return=representation',
        },
        body: JSON.stringify(baseBody),
      });

      if (!res.ok) {
        const fallbackBody = { ...baseBody };
        delete fallbackBody.industry_key;
        res = await fetch(`${this.config.url}/rest/v1/tenants`, {
          method: 'POST',
          headers: {
            ...this.headers,
            Prefer: 'return=representation',
          },
          body: JSON.stringify(fallbackBody),
        });
      }

      if (!res.ok) {
        const errText = await res.text().catch(() => '');
        return {
          ok: false,
          httpStatus: res.status,
          message: `新增客戶租戶失敗，資料庫回傳 ${res.status}（${
            errText || res.statusText
          }），請確認已執行 phase3-migration.sql 且目前帳號具 admin 角色。`,
        };
      }

      return {
        ok: true,
        httpStatus: res.status,
        message: `已在 Supabase 建立新租戶「${payload.name.trim()}」（${cleanKey}），可立即複製下方 Make.com 開通變數卡與權限綁定 SQL。`,
      };
    } catch {
      return {
        ok: false,
        message: '新增客戶租戶失敗，無法連線至 Supabase，請檢查網路狀態後重試。',
      };
    }
  }

  async invokeFunction<T = unknown>(
    functionName: string,
    body: Record<string, unknown>,
  ): Promise<{ ok: boolean; data?: T; error?: string; httpStatus?: number }> {
    const endpoint = `${this.config.url}/functions/v1/${encodeURIComponent(
      functionName,
    )}`;
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: this.headers,
        body: JSON.stringify(body),
      });

      const parsed = (await res.json().catch(() => null)) as
        | (Record<string, unknown> & { error?: string; message?: string })
        | null;

      if (!res.ok) {
        const reason =
          parsed?.error ?? parsed?.message ?? `HTTP ${res.status} ${res.statusText}`;
        return {
          ok: false,
          httpStatus: res.status,
          error: reason,
        };
      }

      return {
        ok: true,
        httpStatus: res.status,
        data: parsed as T,
      };
    } catch {
      return {
        ok: false,
        error: '無法連線至 Supabase Edge Function，請確認已完成函式部署與網路連線。',
      };
    }
  }

  /**
   * PostgREST `.maybeSingle()` equivalent (project uses raw fetch REST without `@supabase/supabase-js`).
   * Queries `limit=1` with default JSON array response so 0 rows safely returns `null` (no HTTP 406 / PGRST116).
   */
  async fetchLifecycleConfig(
    tenantKey: string,
  ): Promise<{ ok: boolean; config: LifecycleConfig | null; error?: string; httpStatus?: number }> {
    const endpoint = `${this.config.url}/rest/v1/tenant_lifecycle_configs?tenant_key=eq.${encodeURIComponent(
      tenantKey,
    )}&select=tenant_key,enabled_sequences,handoff_sla,segment_notes,hygiene_checks,updated_at&limit=1`;
    try {
      const res = await fetch(endpoint, {
        method: 'GET',
        headers: this.headers,
      });
      if (!res.ok) {
        const errText = await res.text().catch(() => '');
        return {
          ok: false,
          config: null,
          httpStatus: res.status,
          error: `讀取培育與分眾藍圖失敗（${res.status}：${
            errText || res.statusText
          }），若尚未建立資料表，請先至 Supabase SQL Editor 執行 docs/wave3-migration.sql。`,
        };
      }
      const rows = (await res.json().catch(() => [])) as unknown;
      if (!Array.isArray(rows) || rows.length === 0) {
        return { ok: true, config: null, httpStatus: res.status };
      }
      const r = rows[0] as JsonRecord;
      const toObj = (val: unknown): Record<string, unknown> =>
        val && typeof val === 'object' && !Array.isArray(val)
          ? (val as Record<string, unknown>)
          : {};
      return {
        ok: true,
        httpStatus: res.status,
        config: {
          tenantKey: asString(r.tenant_key) || tenantKey,
          enabledSequences: toObj(r.enabled_sequences) as Record<string, boolean>,
          handoffSla: toObj(r.handoff_sla) as LifecycleConfig['handoffSla'],
          segmentNotes: toObj(r.segment_notes) as Record<string, string>,
          hygieneChecks: toObj(r.hygiene_checks) as LifecycleConfig['hygieneChecks'],
          updatedAt: asString(r.updated_at) || undefined,
        },
      };
    } catch {
      return {
        ok: false,
        config: null,
        error: '讀取培育與分眾藍圖失敗，無法連線至 Supabase，請檢查網路狀態後重試。',
      };
    }
  }

  async saveLifecycleConfig(config: LifecycleConfig): Promise<LiveDispatchResult> {
    const endpoint = `${this.config.url}/rest/v1/tenant_lifecycle_configs?on_conflict=tenant_key`;
    const nowIso = new Date().toISOString();
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          ...this.headers,
          Prefer: 'resolution=merge-duplicates,return=minimal',
        },
        body: JSON.stringify({
          tenant_key: config.tenantKey,
          enabled_sequences: config.enabledSequences,
          handoff_sla: config.handoffSla,
          segment_notes: config.segmentNotes,
          hygiene_checks: config.hygieneChecks,
          updated_at: nowIso,
        }),
      });
      if (!res.ok) {
        const errText = await res.text().catch(() => '');
        return {
          ok: false,
          httpStatus: res.status,
          message: `儲存培育與分眾藍圖失敗（${res.status}：${
            errText || res.statusText
          }），請確認已執行 docs/wave3-migration.sql 且目前帳號具此租戶權限。`,
        };
      }
      return {
        ok: true,
        httpStatus: res.status,
        message: '已將培育與分眾藍圖設定儲存至 Supabase 雲端。',
      };
    } catch {
      return {
        ok: false,
        message: '儲存培育與分眾藍圖失敗，無法連線至 Supabase，請檢查網路狀態後重試。',
      };
    }
  }

  /**
   * Native PostgREST fetch (`limit=1`, default JSON array response).
   * Returns `null` safely when 0 rows exist (avoids HTTP 406 / PGRST116).
   * Project does NOT install `@supabase/supabase-js`.
   */
  async fetchTrackingConfig(
    tenantKey: string,
  ): Promise<{ ok: boolean; config: TrackingConfig | null; error?: string; httpStatus?: number }> {
    const endpoint = `${this.config.url}/rest/v1/tenant_tracking_configs?tenant_key=eq.${encodeURIComponent(
      tenantKey,
    )}&select=tenant_key,identifiers,health_checks,updated_at&limit=1`;
    try {
      const res = await fetch(endpoint, {
        method: 'GET',
        headers: this.headers,
      });
      if (!res.ok) {
        const errText = await res.text().catch(() => '');
        return {
          ok: false,
          config: null,
          httpStatus: res.status,
          error: `讀取追蹤與歸因健檢失敗（${res.status}：${
            errText || res.statusText
          }），若尚未建立資料表，請先至 Supabase SQL Editor 執行 docs/wave4-migration.sql。`,
        };
      }
      const rows = (await res.json().catch(() => [])) as unknown;
      if (!Array.isArray(rows) || rows.length === 0) {
        return { ok: true, config: null, httpStatus: res.status };
      }
      const r = rows[0] as JsonRecord;
      const toObj = (val: unknown): Record<string, unknown> =>
        val && typeof val === 'object' && !Array.isArray(val)
          ? (val as Record<string, unknown>)
          : {};
      return {
        ok: true,
        httpStatus: res.status,
        config: mergeTrackingConfig(asString(r.tenant_key) || tenantKey, {
          identifiers: toObj(r.identifiers) as Partial<TrackingConfig['identifiers']>,
          healthChecks: toObj(r.health_checks) as TrackingConfig['healthChecks'],
          updatedAt: asString(r.updated_at) || undefined,
        }),
      };
    } catch {
      return {
        ok: false,
        config: null,
        error: '讀取追蹤與歸因健檢失敗，無法連線至 Supabase，請檢查網路狀態後重試。',
      };
    }
  }

  async saveTrackingConfig(config: TrackingConfig): Promise<LiveDispatchResult> {
    const endpoint = `${this.config.url}/rest/v1/tenant_tracking_configs?on_conflict=tenant_key`;
    const nowIso = new Date().toISOString();
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          ...this.headers,
          Prefer: 'resolution=merge-duplicates,return=minimal',
        },
        body: JSON.stringify({
          tenant_key: config.tenantKey,
          identifiers: config.identifiers,
          health_checks: config.healthChecks,
          updated_at: nowIso,
        }),
      });
      if (!res.ok) {
        const errText = await res.text().catch(() => '');
        return {
          ok: false,
          httpStatus: res.status,
          message: `儲存追蹤與歸因健檢失敗（${res.status}：${
            errText || res.statusText
          }），請確認已執行 docs/wave4-migration.sql 且目前帳號具此租戶權限。`,
        };
      }
      return {
        ok: true,
        httpStatus: res.status,
        message: '已將公開識別碼與人工健檢進度儲存至 Supabase 雲端。',
      };
    } catch {
      return {
        ok: false,
        message: '儲存追蹤與歸因健檢失敗，無法連線至 Supabase，請檢查網路狀態後重試。',
      };
    }
  }

  private wave6aAttributionSchemaReady: boolean | null = null;
  private wave6aTagsSchemaReady: boolean | null = null;

  private isSchemaMissingError(status: number, bodyText: string): boolean {
    if (status !== 400 && status !== 404) return false;
    return /42703|42P01|PGRST204|PGRST205|does not exist|schema cache/i.test(bodyText);
  }

  /**
   * Isolated optional query for Wave 6A attribution columns.
   * NEVER pollutes the core `leads?select=*` query; caches `schemaReady=false` on first 42703/PGRST204 miss.
   */
  async fetchLeadAttributionSafe(tenantKey: string): Promise<{
    schemaReady: boolean;
    records: Record<
      string,
      {
        utmSource?: string;
        utmMedium?: string;
        utmCampaign?: string;
        utmContent?: string;
        utmTerm?: string;
        gclid?: string;
        fbclid?: string;
        landingPath?: string;
        referrerUrl?: string;
        attributionCapturedAt?: string;
      }
    >;
  }> {
    if (this.wave6aAttributionSchemaReady === false) {
      return { schemaReady: false, records: {} };
    }
    const endpoint = `${this.config.url}/rest/v1/leads?tenant_key=eq.${encodeURIComponent(
      tenantKey,
    )}&select=id,utm_source,utm_medium,utm_campaign,utm_content,utm_term,gclid,fbclid,landing_path,referrer_url,attribution_captured_at&limit=100`;
    try {
      const res = await fetch(endpoint, { method: 'GET', headers: this.headers });
      if (!res.ok) {
        const errText = await res.text().catch(() => '');
        if (this.isSchemaMissingError(res.status, errText)) {
          this.wave6aAttributionSchemaReady = false;
          return { schemaReady: false, records: {} };
        }
        return { schemaReady: true, records: {} };
      }
      this.wave6aAttributionSchemaReady = true;
      const rows = (await res.json().catch(() => [])) as unknown;
      if (!Array.isArray(rows)) return { schemaReady: true, records: {} };
      const map: Record<
        string,
        {
          utmSource?: string;
          utmMedium?: string;
          utmCampaign?: string;
          utmContent?: string;
          utmTerm?: string;
          gclid?: string;
          fbclid?: string;
          landingPath?: string;
          referrerUrl?: string;
          attributionCapturedAt?: string;
        }
      > = {};
      for (const raw of rows) {
        const r = raw as JsonRecord;
        const id = asString(r.id);
        if (!id) continue;
        map[id] = {
          utmSource: asString(r.utm_source) || undefined,
          utmMedium: asString(r.utm_medium) || undefined,
          utmCampaign: asString(r.utm_campaign) || undefined,
          utmContent: asString(r.utm_content) || undefined,
          utmTerm: asString(r.utm_term) || undefined,
          gclid: asString(r.gclid) || undefined,
          fbclid: asString(r.fbclid) || undefined,
          landingPath: asString(r.landing_path) || undefined,
          referrerUrl: asString(r.referrer_url) || undefined,
          attributionCapturedAt: asString(r.attribution_captured_at) || undefined,
        };
      }
      return { schemaReady: true, records: map };
    } catch {
      return { schemaReady: false, records: {} };
    }
  }

  async fetchLeadTopicTagsSafe(tenantKey: string): Promise<{
    schemaReady: boolean;
    tags: LeadTopicTag[];
  }> {
    if (this.wave6aTagsSchemaReady === false) {
      return { schemaReady: false, tags: [] };
    }
    const endpoint = `${this.config.url}/rest/v1/lead_topic_tags?tenant_key=eq.${encodeURIComponent(
      tenantKey,
    )}&select=id,tenant_key,lead_id,topic_slug,topic_label,source,created_at&order=created_at.desc&limit=200`;
    try {
      const res = await fetch(endpoint, { method: 'GET', headers: this.headers });
      if (!res.ok) {
        const errText = await res.text().catch(() => '');
        if (this.isSchemaMissingError(res.status, errText)) {
          this.wave6aTagsSchemaReady = false;
          return { schemaReady: false, tags: [] };
        }
        return { schemaReady: true, tags: [] };
      }
      this.wave6aTagsSchemaReady = true;
      const rows = (await res.json().catch(() => [])) as unknown;
      if (!Array.isArray(rows)) return { schemaReady: true, tags: [] };
      const tags: LeadTopicTag[] = rows.map((raw) => {
        const r = raw as JsonRecord;
        const src = asString(r.source);
        return {
          id: asString(r.id),
          tenantKey: asString(r.tenant_key) || tenantKey,
          leadId: asString(r.lead_id),
          topicSlug: asString(r.topic_slug),
          topicLabel: asString(r.topic_label),
          source: src === 'rule' || src === 'form' ? src : 'manual',
          createdAt: asString(r.created_at) || new Date().toISOString(),
        };
      });
      return { schemaReady: true, tags };
    } catch {
      return { schemaReady: false, tags: [] };
    }
  }

  async addLeadTopicTagSafe(input: {
    tenantKey: string;
    leadId: string;
    topicSlug: string;
    topicLabel: string;
  }): Promise<LiveDispatchResult> {
    if (this.wave6aTagsSchemaReady === false) {
      return {
        ok: false,
        message: '新增失敗，尚未執行 docs/wave6a-migration.sql 建立 lead_topic_tags 資料表。',
      };
    }
    const leadIdNum = Number(input.leadId);
    if (!Number.isFinite(leadIdNum)) {
      return {
        ok: false,
        message: '新增失敗，此筆名單識別碼非資料庫 bigint 格式，請同步最新名單後重試。',
      };
    }
    try {
      const res = await fetch(`${this.config.url}/rest/v1/lead_topic_tags`, {
        method: 'POST',
        headers: {
          ...this.headers,
          Prefer: 'return=minimal',
        },
        body: JSON.stringify({
          tenant_key: input.tenantKey,
          lead_id: leadIdNum,
          topic_slug: input.topicSlug,
          topic_label: input.topicLabel,
          source: 'manual',
        }),
      });
      if (!res.ok) {
        const errText = await res.text().catch(() => '');
        if (this.isSchemaMissingError(res.status, errText)) {
          this.wave6aTagsSchemaReady = false;
        }
        return {
          ok: false,
          httpStatus: res.status,
          message: `新增興趣標籤失敗（${res.status}），請確認已執行 docs/wave6a-migration.sql 且未重複新增相同標籤。`,
        };
      }
      return { ok: true, httpStatus: res.status, message: '已新增興趣標籤。' };
    } catch {
      return { ok: false, message: '新增興趣標籤失敗，無法連線至 Supabase。' };
    }
  }

  async deleteLeadTopicTagSafe(tagId: string): Promise<LiveDispatchResult> {
    if (this.wave6aTagsSchemaReady === false) {
      return {
        ok: false,
        message: '刪除失敗，尚未執行 docs/wave6a-migration.sql 建立 lead_topic_tags 資料表。',
      };
    }
    try {
      const res = await fetch(
        `${this.config.url}/rest/v1/lead_topic_tags?id=eq.${encodeURIComponent(tagId)}`,
        { method: 'DELETE', headers: this.headers },
      );
      if (!res.ok) {
        return {
          ok: false,
          httpStatus: res.status,
          message: `移除興趣標籤失敗（${res.status}），請確認網路狀態與帳號權限後重試。`,
        };
      }
      return { ok: true, httpStatus: res.status, message: '已移除興趣標籤。' };
    } catch {
      return { ok: false, message: '移除興趣標籤失敗，無法連線至 Supabase。' };
    }
  }
}
