export type BusinessType =
  | 'saas'
  | 'ecommerce'
  | 'agency_service'
  | 'local_business'
  | 'creator'
  | 'marketplace';

export type ComplianceLevel = 'normal' | 'high-risk';

export type GrowthPhase = 1 | 2 | 3;

export type ViewPerspective = 'boss' | 'agency';

export type RouteTabId = 'brain' | 'command' | 'ads' | 'reports' | 'admin';

export type RoutingInterceptTrigger =
  | 'pricing_inquiry'
  | 'booking_or_deal'
  | 'complaint_negative'
  | 'forbidden_word_hit';

export interface RoutingConfig {
  enableZeroCostReply: boolean;
  interceptTriggers: RoutingInterceptTrigger[];
}

export type AdPlatform = 'meta_fb_ig' | 'google_search' | 'line_broadcast';

export type AdGoal = 'lead_inquiry' | 'promo_conversion' | 'pain_awakening';

export type AdAngleType = 'pain_point' | 'contrarian' | 'social_proof';

export interface AdCampaignItem {
  id: string;
  tenantKey: string;
  platform: AdPlatform;
  goal: AdGoal;
  angle: AdAngleType;
  angleLabel: string;
  headline: string;
  body: string;
  cta: string;
  status: 'draft' | 'ready' | 'archived';
  createdAt: string;
}

export type LeadIntentLevel = 'high' | 'medium' | 'general';

export type AgentCode = 'A01' | 'A02' | 'A03' | 'A04' | 'A05';

export type AgentMode = 'intern' | 'fulltime';

export type GeoPromptCategory =
  | 'informational'
  | 'comparison'
  | 'recommendation'
  | 'tutorial'
  | 'decision';

export type ReportSeverity = 'Critical' | 'High' | 'Medium' | 'Low';

export interface LineQuotaStatus {
  planName: string;
  monthlyPushLimit: number;
  pushUsed: number;
  freeReplyUsed: number;
  alertThresholdPct: number;
  degradeFallbackChannel: string;
}

export interface IntegrationPreview {
  makeScenarioStatus: 'connected' | 'sandbox_mock' | 'paused';
  lineOaConnected: boolean;
  byokLlmProvider: string;
  byokKeyMasked: string;
  lineChannelTokenMasked?: string;
  monthlyBudgetCapNtd?: number;
  webhookZeroPolling?: boolean;
  makeBreakRetryEnabled?: boolean;
  adAccountMode: 'read_only_audit' | 'paused_locked';
  supabaseReady: boolean;
}

export interface Tenant {
  id: string;
  tenantKey?: string;
  name: string;
  shortName: string;
  industry: string;
  city: string;
  website: string;
  businessType: BusinessType;
  complianceLevel: ComplianceLevel;
  complianceNote: string;
  phase: GrowthPhase;
  avgOrderValueNtd: number;
  killSwitch?: boolean;
  lineChannelStatus?: string;
  routingConfig?: RoutingConfig;
  lineQuota: LineQuotaStatus;
  integrations: IntegrationPreview;
}

export interface CoreProduct {
  id: string;
  name: string;
  priceRangeNtd: string;
  differentiation: string;
  proofPoints: string[];
}

export interface VocPainPoint {
  id: string;
  painPoint: string;
  customerQuote: string;
  standardObjectionHandler: string;
}

export interface GeoPromptScenario {
  id: string;
  category: GeoPromptCategory;
  query: string;
  targetDirectAnswer: string;
}

export interface BrandToneScale {
  formality: number; // 1 (親切口語) - 5 (沉穩專業)
  evidenceFocus: number; // 1 (情感共鳴) - 5 (數據實證)
}

export interface CompanyBrain {
  tenantId: string;
  summary: string;
  positioning: string;
  headlineTestText?: string;
  coreProducts: CoreProduct[];
  icp: {
    decisionMaker: string;
    profile: string;
    budgetRangeNtd: string;
    decisionCycle: string;
    buyingTriggers: string[];
  };
  vocPainPoints: VocPainPoint[];
  geoProfile: {
    brandEntityStatement: string;
    authoritySignals: string[];
    topicClusters: string[];
    promptScenarios: GeoPromptScenario[];
  };
  brandVoice: {
    tone: string;
    toneScale?: BrandToneScale;
    forbiddenWords: string[];
    brandColorHex: string;
  };
  quoteHandoffRedline: {
    aiQuotableRange: string;
    mustHandoffConditions: string[];
    escalationChannel: string;
  };
  readinessScore: number; // 0 - 100
  lastUpdatedAt: string;
  lastIngestSource?: string;
}

export interface AiAgent {
  id: string;
  tenantId: string;
  code: AgentCode;
  name: string;
  roleTitle: string;
  description: string;
  mode: AgentMode;
  enabled: boolean;
  todayWorkHours: number;
  todayProcessedCount: number;
  costProfile: string;
  phaseRequired: GrowthPhase;
}

export interface LeadItem {
  id: string;
  tenantId: string;
  name: string;
  contextLabel: string;
  source: 'LINE OA' | '官網表單' | 'Meta 廣告' | 'Google 搜尋' | 'Email 詢價';
  icpGrade: 'A' | 'B' | 'C';
  responseCountdownSec: number; // 2-minute SLA countdown (0 - 120)
  identityStitchStatus: 'matched_line_email' | 'line_only' | 'email_only';
  lineUserId?: string | null;
  email?: string | null;
  behavioralStrategy: string;
  pdpaArticle8ConsentAt: string | null; // 個資法第 8 條同意時間戳
  stage: 'new' | 'qualified' | 'meeting_booked' | 'nurturing' | 'handoff_human';
  estimatedDealNtd: number;
  inquirySummary: string;
  createdAt: string;
}

export interface ComplianceFlaggedTerm {
  term: string;
  regulation: string;
  safeReplacement: string;
}

export interface ApprovalTask {
  id: string;
  tenantId: string;
  leadId: string;
  leadName: string;
  agentCode: AgentCode;
  channel:
    | 'LINE Reply (免費)'
    | 'LINE Push (計費)'
    | 'Email 培育'
    | 'GEO 內容草稿'
    | '廣告草稿 (PAUSED)';
  citedBrainPoints: string[];
  content: string;
  estimatedCostNtd: number;
  costLabel: string;
  complianceScan: {
    status: 'passed' | 'warning' | 'hard_locked';
    flaggedTerms: ComplianceFlaggedTerm[];
    aiToneWarningCount: number;
    aiClichéHits: string[];
  };
  liabilityAcknowledged?: boolean;
  liabilityAckAt?: string;
  customerMessage?: string;
  lineUserId?: string | null;
  replyToken?: string | null;
  supabaseRowId?: string;
  dispatchStatusNote?: string;
  sentAt?: string | null;
  status: 'pending' | 'approved' | 'edited' | 'rejected' | 'handoff_human';
  createdAt: string;
}

export interface ReportIssueItem {
  id: string;
  severity: ReportSeverity;
  title: string;
  plainImpact: string;
  recommendedAction: string;
}

export interface QuickWinItem {
  id: string;
  title: string;
  expectedOutcome: string;
  effort: 'low' | 'medium';
}

export interface GeoOpportunityQuery {
  id: string;
  query: string;
  track: 'official_site' | 'social_channel';
  impressions: number;
  ctrPct: number;
  avgPosition: number;
  recommendedAction: string;
}

export interface MonthlyReport {
  tenantId: string;
  periodLabel: string;
  monthlyLeads: number;
  bookedMeetings: number;
  replacedSalesSalaryNtd: number;
  lineCostSavedNtd: number;
  blockedViolationsCount?: number;
  avgFirstResponseSec: number;
  executiveSummary: string;
  issues: ReportIssueItem[];
  quickWins7Days: QuickWinItem[];
  geoOpportunityQueries: GeoOpportunityQuery[];
}

export interface TenantWorkspaceBundle {
  tenant: Tenant;
  brain: CompanyBrain;
  agents: AiAgent[];
  leads: LeadItem[];
  approvals: ApprovalTask[];
  adCampaigns?: AdCampaignItem[];
  report: MonthlyReport;
}

export interface SalesPilotStoreState {
  activeTenantId: string;
  globalKillSwitch: boolean;
  killSwitchTriggeredAt: string | null;
  tenants: Record<string, TenantWorkspaceBundle>;
}
