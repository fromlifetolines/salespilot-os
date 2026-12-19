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
  utmContent?: string | null;
  status: 'draft' | 'ready' | 'archived';
  createdAt: string;
}

export type LeadIntentLevel = 'high' | 'medium' | 'general';

export type DealStatus = 'open' | 'won' | 'lost';

export type AdSnapshotPlatform = 'meta' | 'google' | 'other';

export type AdDiagnosticVerdict =
  | 'scale'
  | 'observe'
  | 'stop_loss'
  | 'insufficient_data';

export type IndustryKey =
  | 'saas'
  | 'ecommerce'
  | 'local_service'
  | 'b2b'
  | 'education'
  | 'app'
  | 'real_estate'
  | 'medical'
  | 'finance'
  | 'agency'
  | 'general';

export type AuditCheckStatus = 'pass' | 'warn' | 'fail' | 'unverified';

export interface AuditCheckRecord {
  status: AuditCheckStatus;
  evidenceNote: string;
  checkedAt: string;
}

export type AuditChecksMap = Record<string, AuditCheckRecord>;

export type AuditType = 'tracking' | 'google_ads' | 'meta_ads' | 'combined';

export interface AuditSnapshot {
  id: string;
  tenantKey: string;
  auditType: AuditType;
  verifiedScore: number | null;
  coveragePct: number;
  passCount: number;
  warnCount: number;
  failCount: number;
  unverifiedCount: number;
  payload: Record<string, unknown>;
  createdAt: string;
}

export type BrandFontKey =
  | 'modern-sans'
  | 'editorial-serif'
  | 'consulting-clean'
  | 'technical-mono';

export type BrandKitPresetId =
  | 'precision-mono'
  | 'editorial-warm'
  | 'consulting-report';

export interface BrandVoiceAxes {
  formality: number; // 1 (正式) - 10 (口語)
  accessibility: number; // 1 (專家) - 10 (白話)
  sharpness: number; // 1 (犀利) - 10 (內斂)
  warmth: number; // 1 (理性) - 10 (感性)
  modernity: number; // 1 (傳統) - 10 (創新)
}

export interface BrandKit {
  presetId: BrandKitPresetId;
  primaryHex: string;
  accentHex: string;
  headingFontKey: BrandFontKey;
  bodyFontKey: BrandFontKey;
  voiceAxes: BrandVoiceAxes;
  preferredTerms: string[];
  avoidedTerms: string[];
  contextToneNotes: string;
  brandNotes: string;
}

export interface BrandLogoAsset {
  mimeType: 'image/png' | 'image/webp' | 'image/jpeg';
  dataUrl: string;
  originalBytes?: number;
  compressedBytes?: number;
  updatedAt?: string;
}

export interface SeoProfile {
  brandName: string;
  canonicalBaseUrl: string;
  publicContactEmail: string;
  socialProfiles: string[];
  lastAuditSummary: string;
}

export interface UnitEconomics {
  avgOrderValue: number;
  grossMarginPct: number;
  salesCycleDays: number;
  currency: string;
}

export interface AdCampaignMetricRow {
  campaignName: string;
  status: string;
  resultType: string;
  spend: number;
  impressions: number;
  clicks: number;
  conversions: number;
  conversionValue: number;
  ctrPct: number;
  frequency: number | null;
  cpa: number | null;
  roas: number | null;
  isRetargeting?: boolean;
}

export interface AdSnapshotExcludedReasons {
  summaryRows: number;
  inactiveRows: number;
}

export interface AdSnapshotSummaryMetrics {
  totalSpend: number;
  totalImpressions: number;
  totalClicks: number;
  totalConversions: number;
  totalConversionValue: number;
  blendedRoas: number | null;
  blendedCtrPct: number;
  hasMixedResultTypes: boolean;
  resultTypesDetected: string[];
  campaigns: AdCampaignMetricRow[];
}

export interface AdPerformanceSnapshot {
  id: string;
  tenantKey: string;
  platform: AdSnapshotPlatform;
  reportName: string;
  dateStart: string | null;
  dateEnd: string | null;
  currency: string;
  fileHash: string;
  resultTypeNote: string | null;
  summaryMetrics: AdSnapshotSummaryMetrics;
  excludedRowsCount: number;
  excludedReasons: AdSnapshotExcludedReasons;
  createdAt: string;
}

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
  industryKey?: IndustryKey;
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
  unitEconomics?: UnitEconomics;
  auditChecks?: AuditChecksMap;
  brandKit?: BrandKit;
  seoProfile?: SeoProfile;
  brandLogo?: BrandLogoAsset | null;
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
  dealStatus?: DealStatus;
  dealValue?: number;
  dealCurrency?: string;
  lostReason?: string | null;
  dealClosedAt?: string | null;
  dealUpdatedAt?: string | null;
  lastCustomerMessageAt?: string | null;
  snoozeUntil?: string | null;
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

export interface LifecycleConfig {
  tenantKey: string;
  enabledSequences: Record<string, boolean>;
  handoffSla: Record<string, { checked: boolean; note?: string; updatedAt?: string }>;
  segmentNotes: Record<string, string>;
  hygieneChecks: Record<string, { checked: boolean; checkedAt?: string; note?: string }>;
  updatedAt?: string;
}

export type TrackingHealthStatus = 'pending' | 'passed' | 'failed';

export interface TrackingIdentifiers {
  ga4_measurement_id: string;
  gtm_container_id: string;
  meta_pixel_id: string;
  google_ads_conversion_id: string;
}

export interface TrackingHealthCheckRecord {
  status: TrackingHealthStatus;
  measuredValue: string;
  checkedAt: string;
}

export interface TrackingConfig {
  tenantKey: string;
  identifiers: TrackingIdentifiers;
  healthChecks: Record<string, TrackingHealthCheckRecord>;
  updatedAt?: string;
}

export interface TenantWorkspaceBundle {
  tenant: Tenant;
  brain: CompanyBrain;
  agents: AiAgent[];
  leads: LeadItem[];
  approvals: ApprovalTask[];
  adCampaigns?: AdCampaignItem[];
  adSnapshots?: AdPerformanceSnapshot[];
  auditSnapshots?: AuditSnapshot[];
  report: MonthlyReport;
}

export interface SalesPilotStoreState {
  activeTenantId: string;
  globalKillSwitch: boolean;
  killSwitchTriggeredAt: string | null;
  tenants: Record<string, TenantWorkspaceBundle>;
}
