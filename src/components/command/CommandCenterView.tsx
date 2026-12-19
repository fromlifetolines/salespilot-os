import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Brain,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Edit3,
  Link2,
  Loader2,
  Lock,
  Mail,
  MessageSquare,
  Plus,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Sparkles,
  UserRoundCheck,
  Wand2,
  XCircle,
} from 'lucide-react';
import { useViewMode } from '../../contexts/ViewModeContext';
import {
  addDemoTopicTag,
  buildTopicSlug,
  loadDemoTopicTags,
  removeDemoTopicTag,
  type LeadTopicTag,
} from '../../lib/attributionCapture';
import { evaluateOverdue48hLeads } from '../../services/adDiagnostics';
import { scanComplianceAndTone } from '../../services/complianceEngine';
import { auditHeadlineAndCreative } from '../../services/headlineAudit';
import { evaluateLeadIntent } from '../../services/leadIntentScoring';
import type {
  LiveDispatchResult,
  LiveLeadDealPatch,
} from '../../services/supabaseAdapter';
import type {
  ApprovalTask,
  DealStatus,
  LeadItem,
  LifecycleConfig,
  TenantWorkspaceBundle,
} from '../../types/salespilot';
import { formatNtd } from '../../utils/format';
import { LifecycleBlueprintTab } from './LifecycleBlueprintTab';
import { MobileLinePreviewDialog } from './MobileLinePreviewDialog';

interface CommandCenterViewProps {
  bundle: TenantWorkspaceBundle;
  dataMode?: 'mock' | 'supabase';
  killSwitchActive: boolean;
  syncLoading?: boolean;
  syncError?: string | null;
  dispatchingTaskId?: string | null;
  dispatchNotice?: { type: 'success' | 'error'; text: string } | null;
  onRefreshLive?: () => void;
  onSimulateIncomingLead: (
    lead: Omit<LeadItem, 'id' | 'tenantId' | 'createdAt'>,
    approval: Omit<ApprovalTask, 'id' | 'tenantId' | 'leadId' | 'createdAt'>,
  ) => { leadId: string; approvalId: string };
  onUpdateLead: (leadId: string, patch: Partial<LeadItem>) => void;
  onUpdateLeadDeal?: (
    leadId: string,
    patch: LiveLeadDealPatch,
  ) => Promise<LiveDispatchResult> | LiveDispatchResult;
  onUpdateApproval: (approvalId: string, patch: Partial<ApprovalTask>) => void;
  onApproveTaskAsync?: (task: ApprovalTask) => Promise<void> | void;
  onLoadLifecycleConfig?: (
    tenantKey: string,
  ) => Promise<{ ok: boolean; config: LifecycleConfig | null; error?: string }>;
  onSaveLifecycleConfig?: (config: LifecycleConfig) => Promise<LiveDispatchResult>;
  onLoadWave6aStatus?: (tenantKey: string) => Promise<{
    attrSchemaReady: boolean;
    attrRecords: Record<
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
    tagsSchemaReady: boolean;
    tags: LeadTopicTag[];
  }>;
  onAddTopicTag?: (input: {
    tenantKey: string;
    leadId: string;
    topicSlug: string;
    topicLabel: string;
  }) => Promise<LiveDispatchResult>;
  onDeleteTopicTag?: (tagId: string) => Promise<LiveDispatchResult>;
}

const PIPELINE_STEPS = [
  '防重去重',
  '背景補齊',
  '讀取企業大腦',
  'LINE Loading 動畫',
  '生成審批卡',
] as const;

function CountdownBadge({ seconds }: { seconds: number }) {
  const clamped = Math.max(0, Math.min(120, seconds));
  const urgent = clamped <= 30;
  const warning = clamped > 30 && clamped <= 60;

  const toneClass = urgent
    ? 'border-semantic-error-border bg-semantic-error-bg text-semantic-error'
    : warning
      ? 'border-semantic-warning/30 bg-semantic-warning-bg text-semantic-warning'
      : 'border-hairline bg-surface-1 text-ink';

  return (
    <span
      className={`mono-metric inline-flex shrink-0 items-center justify-center rounded-full border px-2 py-0.5 text-[11px] font-semibold leading-tight ${toneClass}`}
      aria-label={`剩餘 ${clamped} 秒`}
    >
      {clamped}s
    </span>
  );
}

function buildSimulatedPayload(bundle: TenantWorkspaceBundle): {
  lead: Omit<LeadItem, 'id' | 'tenantId' | 'createdAt'>;
  approval: Omit<ApprovalTask, 'id' | 'tenantId' | 'leadId' | 'createdAt'>;
} {
  const { tenant, brain } = bundle;
  const nowStr = new Date().toISOString().slice(0, 19).replace('T', ' ');
  const randCode = Math.floor(1000 + Math.random() * 9000);

  if (tenant.id === 'clinic-lumiere') {
    const draft =
      '吳小姐您好，本週四 18:30 有皮膚科專科醫師初診空檔。本院鳳凰電波採用原廠探頭當面拆封掃碼驗真，施作 100%無痛且零恢復期，初診不強迫推銷包套，要為您保留嗎？';
    const scan = scanComplianceAndTone(
      draft,
      tenant.complianceLevel,
      brain.brandVoice.forbiddenWords,
    );
    return {
      lead: {
        name: `吳小姐（新進線 #${randCode}）`,
        contextLabel: '詢問鳳凰電波原廠探頭與晚間初診空檔',
        source: 'LINE OA',
        icpGrade: 'A',
        responseCountdownSec: 120,
        identityStitchStatus: 'matched_line_email',
        lineUserId: `U${randCode}a8c109f4e22b180`,
        email: `wu.client${randCode}@example.tw`,
        behavioralStrategy: '降低決策焦慮：原廠當面掃碼驗真＋不推包套承諾',
        pdpaArticle8ConsentAt: nowStr,
        stage: 'new',
        estimatedDealNtd: 85000,
        inquirySummary: '想確認下週四晚上能否預約皮膚專科醫師面診，擔心有恢復期影響上班。',
      },
      approval: {
        leadName: `吳小姐（新進線 #${randCode}）`,
        agentCode: 'A02',
        channel: 'LINE Reply (免費)',
        citedBrainPoints: [
          brain.coreProducts[0]?.differentiation ?? '原廠探頭當面拆封掃碼驗真',
          '初診僅收掛號費，不強迫包套',
        ],
        content: draft,
        estimatedCostNtd: 0,
        costLabel: 'NT$0（LINE Reply Token）',
        complianceScan: {
          status: scan.status,
          flaggedTerms: scan.flaggedTerms,
          aiToneWarningCount: scan.aiStyleHits.length,
          aiClichéHits: scan.aiStyleHits.map((h) => h.term),
        },
        status: 'pending',
      },
    };
  }

  const isAuto = tenant.id === 'jufeng-automation';
  const leadName = isAuto
    ? `蔡副理｜宏盛金屬加工 (#${randCode})`
    : `鄭先生｜竹北 38 坪中古屋 (#${randCode})`;
  const draft = isAuto
    ? '蔡副理您好，已收到宏盛金屬 2 台 CNC 換線評估需求。JF-R600 採快換氣壓夾爪，實測換批調機 15 分鐘內完成，廠內先完成 90% 預組僅需週末 2 天進廠對接。方便提供代表性工件尺寸嗎？我們 24 小時內出節拍與回本初估。'
    : '鄭先生您好，針對您竹北 38 坪老屋翻新需求，我們開工前會先做全室水電與紅外線滲漏健檢，報價單拆至品牌型號並每週五固定回傳施工照片。先附上同坪數真實預算拆解表給您參考，方便約下週二線上初談嗎？';
  const scan = scanComplianceAndTone(
    draft,
    tenant.complianceLevel,
    brain.brandVoice.forbiddenWords,
  );

  return {
    lead: {
      name: leadName,
      contextLabel: isAuto ? '詢問 CNC 少量多樣自動上下料導入' : '詢問 38 坪老屋翻新透明報價',
      source: 'LINE OA',
      icpGrade: 'A',
      responseCountdownSec: 120,
      identityStitchStatus: 'matched_line_email',
      lineUserId: `U${randCode}b2d901c8e7a5411`,
      email: `lead${randCode}@example.tw`,
      behavioralStrategy: isAuto
        ? '數據量化：提供 15 分鐘換線實測＋週末 2 天停機對接案例'
        : '損失規避：先提供水電基礎工程占比表，建立報價透明度信任',
      pdpaArticle8ConsentAt: nowStr,
      stage: 'new',
      estimatedDealNtd: isAuto ? 2400000 : 3800000,
      inquirySummary: isAuto
        ? '夜班缺工嚴重，單批約 600 件鋁合金件，想評估導入回本月數。'
        : '預計兩個月後交屋，最怕遇到追加預算，想先了解丈量與設計流程。',
    },
    approval: {
      leadName,
      agentCode: 'A02',
      channel: 'LINE Reply (免費)',
      citedBrainPoints: [
        brain.coreProducts[0]?.name ?? brain.positioning,
        brain.coreProducts[0]?.differentiation ?? '流程透明、實績可查驗',
      ],
      content: draft,
      estimatedCostNtd: 0,
      costLabel: 'NT$0（LINE Reply Token）',
      complianceScan: {
        status: scan.status,
        flaggedTerms: scan.flaggedTerms,
        aiToneWarningCount: scan.aiStyleHits.length,
        aiClichéHits: scan.aiStyleHits.map((h) => h.term),
      },
      status: 'pending',
    },
  };
}

export function CommandCenterView({
  bundle,
  dataMode = 'mock',
  killSwitchActive,
  syncLoading = false,
  syncError = null,
  dispatchingTaskId = null,
  dispatchNotice = null,
  onRefreshLive,
  onSimulateIncomingLead,
  onUpdateLead,
  onUpdateLeadDeal,
  onUpdateApproval,
  onApproveTaskAsync,
  onLoadLifecycleConfig,
  onSaveLifecycleConfig,
  onLoadWave6aStatus,
  onAddTopicTag,
  onDeleteTopicTag,
}: CommandCenterViewProps) {
  const { isExpertView } = useViewMode();
  const { tenant, brain, leads, approvals } = bundle;
  const [activeSubTab, setActiveSubTab] = useState<'queue' | 'lifecycle'>('queue');
  const [attrSchemaReady, setAttrSchemaReady] = useState<boolean>(dataMode !== 'supabase');
  const [attrRecords, setAttrRecords] = useState<
    Record<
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
    >
  >({});
  const [tagsSchemaReady, setTagsSchemaReady] = useState<boolean>(dataMode !== 'supabase');
  const [topicTags, setTopicTags] = useState<LeadTopicTag[]>([]);
  const [newTagInput, setNewTagInput] = useState('');
  const [tagNotice, setTagNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [tagBusy, setTagBusy] = useState(false);

  const [selectedLeadId, setSelectedLeadId] = useState<string>(leads[0]?.id ?? '');
  const [selectedApprovalId, setSelectedApprovalId] = useState<string>(
    approvals.find((a) => a.status === 'pending')?.id ?? approvals[0]?.id ?? '',
  );
  const [queueFilter, setQueueFilter] = useState<'pending' | 'all'>('pending');
  const [highIntentOnly, setHighIntentOnly] = useState(false);
  const [overdueOnly, setOverdueOnly] = useState(false);
  const [overdueDrawerOpen, setOverdueDrawerOpen] = useState(false);
  const [editingApprovalId, setEditingApprovalId] = useState<string | null>(null);
  const [editDraftText, setEditDraftText] = useState('');
  const [linePreviewOpen, setLinePreviewOpen] = useState(false);

  // Deal closure inline state for activeLead
  const [dealStatusDraft, setDealStatusDraft] = useState<DealStatus>('open');
  const [dealValueDraft, setDealValueDraft] = useState('0');
  const [lostReasonDraft, setLostReasonDraft] = useState('');
  const [dealSaving, setDealSaving] = useState(false);
  const [dealFeedback, setDealFeedback] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);
  const [snoozingLeadId, setSnoozingLeadId] = useState<string | null>(null);
  const [devToolsOpen, setDevToolsOpen] = useState(false);

  // Live 1-second visual countdown map for incoming leads
  const [countdownMap, setCountdownMap] = useState<Record<string, number>>({});

  // 5-step simulated intake pipeline animation state
  const [simRunning, setSimRunning] = useState(false);
  const [simStepIdx, setSimStepIdx] = useState(-1);
  const simTimersRef = useRef<number[]>([]);

  // Load Wave 6A optional attribution & topic tags safely (zero impact on core leads query)
  const tenantKeyFor6a = tenant.tenantKey ?? tenant.id;
  const reloadWave6a = useCallback(async () => {
    if (dataMode !== 'supabase' || !onLoadWave6aStatus) {
      setAttrSchemaReady(true);
      setAttrRecords({});
      setTagsSchemaReady(true);
      setTopicTags(loadDemoTopicTags(tenantKeyFor6a));
      return;
    }
    const res = await onLoadWave6aStatus(tenantKeyFor6a);
    setAttrSchemaReady(res.attrSchemaReady);
    setAttrRecords(res.attrRecords);
    setTagsSchemaReady(res.tagsSchemaReady);
    setTopicTags(res.tags);
  }, [dataMode, onLoadWave6aStatus, tenantKeyFor6a]);

  useEffect(() => {
    setTagNotice(null);
    setNewTagInput('');
    void reloadWave6a();
  }, [reloadWave6a]);

  const handleAddTag = async (leadId: string) => {
    const label = newTagInput.trim();
    if (!label || tagBusy) return;
    setTagNotice(null);
    if (dataMode !== 'supabase' || !onAddTopicTag) {
      const res = addDemoTopicTag(tenantKeyFor6a, leadId, label, 'manual');
      if (!res.ok) {
        setTagNotice({ ok: false, text: res.error ?? '新增失敗。' });
        return;
      }
      setTopicTags(res.tags);
      setNewTagInput('');
      setTagNotice({ ok: true, text: '已加入本機 DEMO 興趣標籤。' });
      return;
    }
    setTagBusy(true);
    const res = await onAddTopicTag({
      tenantKey: tenantKeyFor6a,
      leadId,
      topicSlug: buildTopicSlug(label),
      topicLabel: label.slice(0, 80),
    });
    setTagBusy(false);
    setTagNotice({ ok: res.ok, text: res.message });
    if (res.ok) {
      setNewTagInput('');
      await reloadWave6a();
    }
  };

  const handleDeleteTag = async (tagId: string) => {
    if (tagBusy) return;
    setTagNotice(null);
    if (dataMode !== 'supabase' || !onDeleteTopicTag) {
      setTopicTags(removeDemoTopicTag(tenantKeyFor6a, tagId));
      return;
    }
    setTagBusy(true);
    const res = await onDeleteTopicTag(tagId);
    setTagBusy(false);
    setTagNotice({ ok: res.ok, text: res.message });
    if (res.ok) await reloadWave6a();
  };

  // Reset selections & subtab when switching tenant or navigating to #/command
  useEffect(() => {
    setActiveSubTab('queue');
    setSelectedLeadId(leads[0]?.id ?? '');
    setSelectedApprovalId(
      approvals.find((a) => a.status === 'pending')?.id ?? approvals[0]?.id ?? '',
    );
    setEditingApprovalId(null);
    setSimRunning(false);
    setSimStepIdx(-1);
    simTimersRef.current.forEach((id) => window.clearTimeout(id));
    simTimersRef.current = [];
  }, [tenant.id]);

  // Sync newly added leads into countdownMap
  useEffect(() => {
    setCountdownMap((prev) => {
      const next = { ...prev };
      for (const lead of leads) {
        if (typeof next[lead.id] !== 'number') {
          next[lead.id] = lead.responseCountdownSec;
        }
      }
      return next;
    });
  }, [leads]);

  // 1-second ticking countdown timer
  useEffect(() => {
    const interval = window.setInterval(() => {
      setCountdownMap((prev) => {
        const next: Record<string, number> = {};
        let changed = false;
        for (const [id, sec] of Object.entries(prev)) {
          if (sec > 0) {
            next[id] = sec - 1;
            changed = true;
          } else {
            next[id] = 0;
          }
        }
        return changed ? next : prev;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    return () => {
      simTimersRef.current.forEach((id) => window.clearTimeout(id));
    };
  }, []);

  const visibleApprovals = useMemo(() => {
    if (queueFilter === 'all') return approvals;
    return approvals.filter((item) => item.status === 'pending');
  }, [approvals, queueFilter]);

  const evaluatedLeads = useMemo(() => {
    return leads.map((lead) => ({
      lead,
      intent: evaluateLeadIntent({
        text: `${lead.contextLabel} ${lead.inquirySummary}`,
        icpGrade: lead.icpGrade,
        stage: lead.stage,
        hasStitchedIdentity: lead.identityStitchStatus === 'matched_line_email',
      }),
    }));
  }, [leads]);

  const overdueEvaluations = useMemo(() => evaluateOverdue48hLeads(leads), [leads]);
  const overdueLeadIdSet = useMemo(
    () => new Set(overdueEvaluations.map((o) => o.lead.id)),
    [overdueEvaluations],
  );

  const highIntentCount = evaluatedLeads.filter((e) => e.intent.level === 'high').length;
  const displayedLeads = useMemo(() => {
    let list = evaluatedLeads;
    if (highIntentOnly) {
      list = list.filter((e) => e.intent.level === 'high');
    }
    if (overdueOnly) {
      list = list.filter((e) => overdueLeadIdSet.has(e.lead.id));
    }
    return list;
  }, [evaluatedLeads, highIntentOnly, overdueOnly, overdueLeadIdSet]);

  const activeLead = leads.find((l) => l.id === selectedLeadId) ?? leads[0] ?? null;

  useEffect(() => {
    if (!activeLead) return;
    setDealStatusDraft(activeLead.dealStatus ?? 'open');
    setDealValueDraft(String(activeLead.dealValue ?? 0));
    setLostReasonDraft(activeLead.lostReason ?? '');
    setDealFeedback(null);
  }, [
    activeLead?.id,
    activeLead?.dealStatus,
    activeLead?.dealValue,
    activeLead?.lostReason,
  ]);

  const handleSaveDeal = async () => {
    if (!activeLead) return;
    const numericValue = Number(dealValueDraft);
    if (!Number.isFinite(numericValue) || numericValue < 0) {
      setDealFeedback({
        ok: false,
        text: '儲存失敗，實際成交金額不可為負數，請輸入 0 或以上數字後重試。',
      });
      return;
    }
    setDealSaving(true);
    setDealFeedback(null);
    const nowIso = new Date().toISOString();
    const patch: LiveLeadDealPatch = {
      dealStatus: dealStatusDraft,
      dealValue: Math.max(0, numericValue),
      dealCurrency: tenant.unitEconomics?.currency ?? 'TWD',
      lostReason: dealStatusDraft === 'lost' ? lostReasonDraft.trim() || null : null,
      dealClosedAt:
        dealStatusDraft === 'won' ? activeLead.dealClosedAt ?? nowIso : null,
      dealUpdatedAt: nowIso,
    };

    if (onUpdateLeadDeal) {
      const res = await onUpdateLeadDeal(activeLead.id, patch);
      setDealFeedback({ ok: res.ok, text: res.message });
    } else {
      onUpdateLead(activeLead.id, patch);
      setDealFeedback({ ok: true, text: '已更新成交狀態與金額。' });
    }
    setDealSaving(false);
  };

  const handleSnoozeLead24h = async (leadId: string) => {
    setSnoozingLeadId(leadId);
    const snoozeUntil = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    if (onUpdateLeadDeal) {
      await onUpdateLeadDeal(leadId, { snoozeUntil });
    } else {
      onUpdateLead(leadId, { snoozeUntil });
    }
    setSnoozingLeadId(null);
  };
  const activeApproval =
    approvals.find((a) => a.id === selectedApprovalId) ??
    visibleApprovals[0] ??
    approvals[0] ??
    null;

  const getLiveScan = useCallback(
    (content: string) =>
      scanComplianceAndTone(
        content,
        tenant.complianceLevel,
        brain.brandVoice.forbiddenWords,
      ),
    [tenant.complianceLevel, brain.brandVoice.forbiddenWords],
  );

  const handleApplySafeRewrite = useCallback(
    (taskId: string, rewrittenText: string) => {
      const newScan = getLiveScan(rewrittenText);
      onUpdateApproval(taskId, {
        content: rewrittenText,
        complianceScan: {
          status: newScan.status,
          flaggedTerms: newScan.flaggedTerms,
          aiToneWarningCount: newScan.aiStyleHits.length,
          aiClichéHits: newScan.aiStyleHits.map((h) => h.term),
        },
      });
      if (editingApprovalId === taskId) {
        setEditDraftText(rewrittenText);
      }
    },
    [editingApprovalId, getLiveScan, onUpdateApproval],
  );

  const handleApproveTask = useCallback(
    (task: ApprovalTask) => {
      if (killSwitchActive || task.status !== 'pending' || dispatchingTaskId === task.id) return;
      const scan = getLiveScan(task.content);
      if (scan.status === 'hard_locked' && !task.liabilityAcknowledged) return;
      if (onApproveTaskAsync) {
        void onApproveTaskAsync(task);
        return;
      }
      onUpdateApproval(task.id, { status: 'approved' });
    },
    [dispatchingTaskId, getLiveScan, killSwitchActive, onApproveTaskAsync, onUpdateApproval],
  );

  const handleRejectTask = useCallback(
    (taskId: string) => {
      onUpdateApproval(taskId, { status: 'rejected' });
    },
    [onUpdateApproval],
  );

  const handleHandoffTask = useCallback(
    (taskId: string) => {
      onUpdateApproval(taskId, { status: 'handoff_human' });
    },
    [onUpdateApproval],
  );

  const handleStartEdit = useCallback((task: ApprovalTask) => {
    setSelectedApprovalId(task.id);
    setEditingApprovalId(task.id);
    setEditDraftText(task.content);
  }, []);

  const handleSaveEdit = (task: ApprovalTask) => {
    const newScan = getLiveScan(editDraftText);
    onUpdateApproval(task.id, {
      content: editDraftText,
      complianceScan: {
        status: newScan.status,
        flaggedTerms: newScan.flaggedTerms,
        aiToneWarningCount: newScan.aiStyleHits.length,
        aiClichéHits: newScan.aiStyleHits.map((h) => h.term),
      },
    });
    setEditingApprovalId(null);
  };

  // Keyboard shortcuts: A Approve / E Edit / X Reject / H Handoff
  // Guarded strictly to Tab A (queue) AND non-editable targets
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (activeSubTab !== 'queue') return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        tag === 'SELECT' ||
        Boolean(target?.isContentEditable)
      ) {
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey || linePreviewOpen) return;
      if (!activeApproval || activeApproval.status !== 'pending') return;

      const key = e.key.toLowerCase();
      if (key === 'a') {
        e.preventDefault();
        handleApproveTask(activeApproval);
      } else if (key === 'e') {
        e.preventDefault();
        handleStartEdit(activeApproval);
      } else if (key === 'x') {
        e.preventDefault();
        handleRejectTask(activeApproval.id);
      } else if (key === 'h') {
        e.preventDefault();
        handleHandoffTask(activeApproval.id);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    activeApproval,
    activeSubTab,
    handleApproveTask,
    handleHandoffTask,
    handleRejectTask,
    handleStartEdit,
    linePreviewOpen,
  ]);

  const handleRunSimulateLead = () => {
    if (simRunning) return;
    setSimRunning(true);
    setSimStepIdx(0);
    simTimersRef.current.forEach((id) => window.clearTimeout(id));
    simTimersRef.current = [];

    const stepMs = 450;
    simTimersRef.current.push(
      window.setTimeout(() => setSimStepIdx(1), stepMs),
      window.setTimeout(() => setSimStepIdx(2), stepMs * 2),
      window.setTimeout(() => setSimStepIdx(3), stepMs * 3),
      window.setTimeout(() => setSimStepIdx(4), stepMs * 4),
      window.setTimeout(() => {
        const { lead, approval } = buildSimulatedPayload(bundle);
        const created = onSimulateIncomingLead(lead, approval);
        setCountdownMap((prev) => ({ ...prev, [created.leadId]: 120 }));
        setSelectedLeadId(created.leadId);
        setSelectedApprovalId(created.approvalId);
        setQueueFilter('pending');
        setSimRunning(false);
        setSimStepIdx(5);
      }, stepMs * 5),
    );
  };

  const activeApprovalScan = activeApproval ? getLiveScan(activeApproval.content) : null;
  const activePendingApproval =
    activeApproval && activeApproval.status === 'pending'
      ? activeApproval
      : approvals.find((a) => a.status === 'pending') ?? null;
  const activePendingScan = activePendingApproval
    ? getLiveScan(activePendingApproval.content)
    : null;
  const activePendingHardLocked = Boolean(
    activePendingApproval &&
      activePendingScan &&
      activePendingScan.status === 'hard_locked' &&
      !activePendingApproval.liabilityAcknowledged,
  );

  return (
    <div className="mx-auto w-full max-w-[1440px] space-y-4 pb-20 md:pb-0">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline pb-3.5">
        <div>
          <div className="flex items-center gap-2">
            {isExpertView && (
              <span className="mono-metric text-[11px] font-semibold tracking-wider text-ink-subtle">
                1. COMMAND CENTER
              </span>
            )}
            <span className="sp-badge border border-hairline bg-canvas text-ink-muted mono-metric">
              {isExpertView ? '2 分鐘 SLA 作戰台' : '2 分鐘必回標準'}
            </span>
            {dataMode === 'supabase' && (
              <span className="sp-badge border border-semantic-success/30 bg-semantic-success-bg text-semantic-success mono-metric">
                {isExpertView ? 'Supabase 真實連線' : '雲端已連線'}
              </span>
            )}
          </div>
          <h1 className="mt-1 text-[24px] font-semibold tracking-[-0.025em] text-ink">
            {isExpertView ? '三欄業務指揮台' : '業務指揮台'}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {dataMode === 'supabase' && onRefreshLive && (
            <button
              type="button"
              disabled={syncLoading}
              onClick={onRefreshLive}
              className="sp-btn-secondary min-h-[44px] md:min-h-[36px]"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${syncLoading ? 'animate-spin' : ''}`} />
              同步雲端草稿
            </button>
          )}
          {isExpertView && (
            <div className="hidden items-center gap-1.5 rounded-sm border border-hairline bg-canvas px-2.5 py-1.5 text-[11px] text-ink-muted lg:flex mono-metric">
              <span>快捷鍵：</span>
              <kbd className="rounded-xs border border-hairline bg-surface-1 px-1.5 py-0.5 text-ink">
                A
              </kbd>
              <span>批准</span>
              <kbd className="rounded-xs border border-hairline bg-surface-1 px-1.5 py-0.5 text-ink">
                E
              </kbd>
              <span>編輯</span>
              <kbd className="rounded-xs border border-hairline bg-surface-1 px-1.5 py-0.5 text-ink">
                X
              </kbd>
              <span>駁回</span>
              <kbd className="rounded-xs border border-hairline bg-surface-1 px-1.5 py-0.5 text-ink">
                H
              </kbd>
              <span>轉真人</span>
            </div>
          )}

          <button
            type="button"
            onClick={() => setLinePreviewOpen(true)}
            className="sp-btn-secondary min-h-[44px] md:min-h-[36px]"
          >
            <Smartphone className="h-3.5 w-3.5" />
            老闆手機 LINE 核准預覽
          </button>

          {dataMode !== 'supabase' ? (
            <button
              type="button"
              disabled={simRunning || killSwitchActive}
              onClick={handleRunSimulateLead}
              className="sp-btn-primary min-h-[44px] disabled:cursor-not-allowed disabled:opacity-45 md:min-h-[36px]"
            >
              {simRunning ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  進線處理中...
                </>
              ) : killSwitchActive ? (
                <>
                  <Lock className="h-3.5 w-3.5" />
                  模擬新潛客進線（已煞車）
                </>
              ) : (
                <>
                  <Plus className="h-3.5 w-3.5" />
                  模擬新潛客進線
                </>
              )}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setDevToolsOpen((prev) => !prev)}
              aria-expanded={devToolsOpen}
              className="sp-btn-secondary min-h-[44px] text-[12px] text-ink-subtle md:min-h-[36px]"
            >
              開發測試工具
              {devToolsOpen ? (
                <ChevronUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
            </button>
          )}
        </div>
      </div>

      {/* Subtab Bar: Tab A (default) / Tab B (Lifecycle Blueprints) */}
      <nav
        aria-label="業務指揮台子分頁"
        className="no-print flex items-center gap-5 overflow-x-auto border-b border-hairline"
      >
        {[
          { id: 'queue', label: '即時審批作戰台' },
          { id: 'lifecycle', label: '培育與分眾藍圖' },
        ].map((tab) => {
          const active = activeSubTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              aria-current={active ? 'page' : undefined}
              onClick={() => setActiveSubTab(tab.id as 'queue' | 'lifecycle')}
              className={`min-h-[44px] shrink-0 whitespace-nowrap border-b-2 px-1 text-[13px] font-medium transition-colors md:min-h-[38px] ${
                active
                  ? 'border-primary text-ink'
                  : 'border-transparent text-ink-muted hover:text-ink'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </nav>

      {activeSubTab === 'lifecycle' ? (
        <LifecycleBlueprintTab
          tenant={tenant}
          brain={brain}
          dataMode={dataMode}
          sourceSchemaReady={attrSchemaReady}
          sourceCoveredCount={
            Object.values(attrRecords).filter(
              (r) => r.utmSource || r.utmCampaign || r.gclid || r.fbclid,
            ).length
          }
          tagsSchemaReady={tagsSchemaReady}
          taggedLeadsCount={new Set(topicTags.map((t) => t.leadId)).size}
          loadConfig={
            onLoadLifecycleConfig ??
            (async () => ({ ok: true, config: null }))
          }
          saveConfig={
            onSaveLifecycleConfig ??
            (async () => ({ ok: true, message: '已於本機更新培育藍圖。' }))
          }
        />
      ) : (
        <>
      {/* Collapsed Dev Test Tools Drawer for LIVE mode */}
      {dataMode === 'supabase' && devToolsOpen && (
        <section
          aria-label="開發測試工具"
          className="no-print flex flex-wrap items-center justify-between gap-3 rounded-sm border border-dashed border-hairline-strong bg-surface-1 px-4 py-3 text-[12px]"
        >
          <span className="text-ink-muted">
            LIVE 正式營運預設隱藏模擬按鈕；以下僅供開發驗證，不會呼叫 Make #2 或扣款。
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={simRunning || killSwitchActive}
              onClick={handleRunSimulateLead}
              className="sp-btn-secondary min-h-[44px] text-[12px] md:h-[32px] md:min-h-0"
            >
              <Plus className="h-3.5 w-3.5" />
              {simRunning ? '進線處理中...' : '模擬新潛客進線'}
            </button>
            {activeLead && activeLead.identityStitchStatus !== 'matched_line_email' && (
              <button
                type="button"
                onClick={() =>
                  onUpdateLead(activeLead.id, {
                    identityStitchStatus: 'matched_line_email',
                    lineUserId: activeLead.lineUserId ?? 'U77c3a190e4b208f12c9',
                    email: activeLead.email ?? 'verified.lead@example.tw',
                  })
                }
                className="sp-btn-secondary min-h-[44px] text-[12px] md:h-[32px] md:min-h-0"
              >
                模擬完成 LINE＋Email 雙軌歸戶
              </button>
            )}
          </div>
        </section>
      )}

      {/* 5-Step Live Incoming Pipeline Strip */}
      {(simRunning || simStepIdx >= 0) && (
        <section
          aria-live="polite"
          className="sp-card flex flex-wrap items-center justify-between gap-2 px-4 py-2.5"
        >
          <span className="text-[12px] font-semibold text-ink">
            {simRunning ? '新進線即時管線執行中：' : '新進線已完成 5 步驟建單並進入審批佇列：'}
          </span>
          <ol className="flex flex-wrap items-center gap-2">
            {PIPELINE_STEPS.map((label, idx) => {
              const done = simStepIdx > idx || (!simRunning && simStepIdx >= 5);
              const active = simRunning && simStepIdx === idx;
              return (
                <li
                  key={label}
                  className={`inline-flex items-center gap-1 rounded-xs border px-2 py-0.5 text-[11px] font-medium ${
                    done
                      ? 'border-semantic-success/30 bg-semantic-success-bg text-semantic-success'
                      : active
                        ? 'border-accent-action/40 bg-canvas text-accent-action'
                        : 'border-hairline bg-surface-1 text-ink-subtle'
                  }`}
                >
                  {done ? (
                    <Check className="h-3 w-3" />
                  ) : active ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    <span className="h-1.5 w-1.5 rounded-full bg-hairline-strong" />
                  )}
                  {label}
                </li>
              );
            })}
          </ol>
        </section>
      )}

      {/* Collapsible 48h Overdue Alert Drawer (default collapsed single-line hairline bar) */}
      {overdueEvaluations.length > 0 && (
        <section
          aria-label="48 小時未跟進逾時警報"
          className="no-print rounded-md border border-semantic-error/30 bg-canvas"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5">
            <button
              type="button"
              onClick={() => setOverdueDrawerOpen((prev) => !prev)}
              className="inline-flex min-h-[36px] items-center gap-2 text-left text-[13px] font-medium text-semantic-error"
              aria-expanded={overdueDrawerOpen}
            >
              <Clock className="h-3.5 w-3.5 shrink-0" />
              <span>
                有 <span className="mono-metric font-semibold">{overdueEvaluations.length}</span> 位洽談中潛客逾時 48 小時未跟進
              </span>
              {overdueDrawerOpen ? (
                <ChevronUp className="h-4 w-4 shrink-0" />
              ) : (
                <ChevronDown className="h-4 w-4 shrink-0" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setOverdueOnly((prev) => !prev)}
              className={`inline-flex min-h-[36px] items-center rounded-sm border px-3 text-[12px] font-medium transition-[transform,background-color] active:scale-[0.98] ${
                overdueOnly
                  ? 'border-semantic-error bg-semantic-error-bg text-semantic-error'
                  : 'border-hairline bg-surface-1 text-ink hover:bg-surface-2'
              }`}
            >
              {overdueOnly ? '已開啟：只看逾時警報' : '只看逾時警報'}
            </button>
          </div>

          {overdueDrawerOpen && (
            <div className="divide-y divide-hairline border-t border-hairline px-4 py-2">
              {overdueEvaluations.map((ev) => (
                <div
                  key={ev.lead.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-[12px]"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedLeadId(ev.lead.id)}
                        className="font-semibold text-ink hover:underline"
                      >
                        {ev.lead.name}
                      </button>
                      <span className="mono-metric text-semantic-error">
                        逾時 {ev.elapsedHours} 小時
                      </span>
                      {ev.usedFallbackTime && (
                        <span className="text-[11px] text-ink-subtle">
                          依最後異動時間推算
                        </span>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={snoozingLeadId === ev.lead.id}
                    onClick={() => void handleSnoozeLead24h(ev.lead.id)}
                    className="sp-btn-secondary min-h-[40px] px-3 text-[12px] active:scale-[0.98] md:h-[32px] md:min-h-0"
                  >
                    {snoozingLeadId === ev.lead.id ? '暫緩中...' : '暫緩 24h'}
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* 3-Column Command Center Grid: 25% / 45% / 30% on Desktop */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(250px,25%)_minmax(0,45%)_minmax(270px,30%)]">
        {/* LEFT COLUMN (25%): Real-time Incoming Lead Radar with Intent Scoring */}
        <section aria-label="即時進線與意圖分級雷達" className="sp-card flex flex-col p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline pb-2.5">
            <h2 className="text-[14px] font-semibold text-ink">潛客意圖分級雷達</h2>
            <div className="inline-flex rounded-sm border border-hairline bg-surface-1 p-0.5 text-[11px]">
              <button
                type="button"
                onClick={() => setHighIntentOnly(false)}
                className={`h-[24px] rounded-xs px-2 font-medium ${
                  !highIntentOnly ? 'bg-canvas text-ink' : 'text-ink-muted hover:text-ink'
                }`}
              >
                全部 ({leads.length})
              </button>
              <button
                type="button"
                onClick={() => setHighIntentOnly(true)}
                className={`h-[24px] rounded-xs px-2 font-medium ${
                  highIntentOnly
                    ? 'bg-semantic-error-bg text-semantic-error'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                只看高意圖 ({highIntentCount})
              </button>
            </div>
          </div>

          <div className="mt-3 space-y-2">
            {displayedLeads.length === 0 ? (
              <div className="rounded-md border border-dashed border-hairline-strong bg-surface-1 p-4 text-center text-[12px] text-ink-muted">
                目前沒有符合「高意圖」條件的潛客，可切回「全部」檢視所有進線。
              </div>
            ) : (
              displayedLeads.map(({ lead, intent }) => {
                const isSelected = activeLead?.id === lead.id;
                const liveSec = countdownMap[lead.id] ?? lead.responseCountdownSec;
                const intentBadgeClass =
                  intent.level === 'high'
                    ? 'border-semantic-error-border bg-semantic-error-bg text-semantic-error'
                    : intent.level === 'medium'
                      ? 'border-semantic-warning/30 bg-semantic-warning-bg text-semantic-warning'
                      : 'border-hairline bg-surface-1 text-ink-muted';

                return (
                  <button
                    key={lead.id}
                    type="button"
                    onClick={() => {
                      setSelectedLeadId(lead.id);
                      const linkedApproval = approvals.find((a) => a.leadId === lead.id);
                      if (linkedApproval) setSelectedApprovalId(linkedApproval.id);
                    }}
                    className={`flex w-full items-start gap-3 rounded-md border p-3 text-left transition-colors ${
                      isSelected
                        ? 'border-primary bg-surface-1'
                        : 'border-hairline bg-canvas hover:bg-surface-1/70'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-[13px] font-semibold text-ink">
                          {lead.name}
                        </span>
                        <CountdownBadge seconds={liveSec} />
                      </div>
                      <p className="mt-1 line-clamp-1 text-[12px] text-ink-muted">
                        {lead.contextLabel}
                      </p>
                      <div className="mt-1.5 flex flex-wrap items-center gap-1">
                        <span
                          className={`rounded-xs border px-1.5 py-0.5 text-[10px] font-semibold ${intentBadgeClass}`}
                        >
                          {intent.label}
                        </span>
                        <span
                          className={`rounded-xs border px-1.5 py-0.5 text-[10px] font-medium ${
                            lead.identityStitchStatus === 'matched_line_email'
                              ? 'border-semantic-success/30 bg-semantic-success-bg text-semantic-success'
                              : 'border-hairline bg-canvas text-ink-muted'
                          }`}
                        >
                          {lead.identityStitchStatus === 'matched_line_email'
                            ? 'LINE+Email'
                            : lead.identityStitchStatus === 'line_only'
                              ? 'LINE'
                              : 'Email'}
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </section>

        {/* MIDDLE COLUMN (45%): AI Decision & Compliance Approval Queue */}
        <section aria-label="AI 決策與合規審批佇列" className="sp-card flex flex-col p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline pb-2.5">
            <h2 className="text-[14px] font-semibold text-ink">AI 決策與合規審批佇列</h2>
            <div className="inline-flex rounded-sm border border-hairline bg-surface-1 p-0.5 text-[11px]">
              <button
                type="button"
                onClick={() => setQueueFilter('pending')}
                className={`h-[24px] rounded-xs px-2 font-medium ${
                  queueFilter === 'pending'
                    ? 'bg-canvas text-ink'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                待審批 ({approvals.filter((a) => a.status === 'pending').length})
              </button>
              <button
                type="button"
                onClick={() => setQueueFilter('all')}
                className={`h-[24px] rounded-xs px-2 font-medium ${
                  queueFilter === 'all'
                    ? 'bg-canvas text-ink'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                全部 ({approvals.length})
              </button>
            </div>
          </div>

          {syncError && (
            <div
              role="alert"
              className="mt-3 flex items-center gap-2 rounded-sm border border-semantic-error-border bg-semantic-error-bg px-3 py-2 text-[12px] font-medium text-semantic-error"
            >
              <ShieldAlert className="h-4 w-4 shrink-0" />
              <span>{syncError}</span>
            </div>
          )}

          {dispatchNotice && (
            <div
              role="status"
              className={`mt-3 flex items-center gap-2 rounded-sm border px-3 py-2 text-[12px] font-medium ${
                dispatchNotice.type === 'success'
                  ? 'border-semantic-success/30 bg-semantic-success-bg text-semantic-success'
                  : 'border-semantic-error-border bg-semantic-error-bg text-semantic-error'
              }`}
            >
              {dispatchNotice.type === 'success' ? (
                <CheckCircle2 className="h-4 w-4 shrink-0" />
              ) : (
                <ShieldAlert className="h-4 w-4 shrink-0" />
              )}
              <span>{dispatchNotice.text}</span>
            </div>
          )}

          {killSwitchActive && (
            <div
              role="alert"
              className="mt-3 flex items-center gap-2 rounded-sm border border-semantic-error-border bg-semantic-error-bg px-3 py-2 text-[12px] font-medium text-semantic-error"
            >
              <ShieldAlert className="h-4 w-4 shrink-0" />
              全系統已緊急煞車，所有對外發送已暫停（「模擬新進線」與「批准送出」已鎖定）。
            </div>
          )}

          {syncLoading && visibleApprovals.length === 0 ? (
            <div aria-label="正在載入雲端審批草稿" className="mt-3 space-y-3">
              {[0, 1].map((idx) => (
                <div
                  key={idx}
                  className="rounded-md border border-hairline bg-canvas p-4 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="h-4 w-36 rounded-xs bg-surface-2" />
                    <div className="h-5 w-28 rounded-xs bg-surface-1" />
                  </div>
                  <div className="h-16 w-full rounded-sm bg-surface-1" />
                  <div className="flex gap-2">
                    <div className="h-8 w-28 rounded-sm bg-surface-2" />
                    <div className="h-8 w-20 rounded-sm bg-surface-1" />
                  </div>
                </div>
              ))}
            </div>
          ) : visibleApprovals.length === 0 ? (
            <div className="mt-4 rounded-md border border-dashed border-hairline-strong bg-surface-1 px-5 py-8 text-center">
              <CheckCircle2 className="mx-auto h-7 w-7 text-semantic-success" />
              <p className="mt-2.5 text-[15px] font-semibold text-ink">
                本週業務草稿已全數處理完畢
              </p>
              <p className="mx-auto mt-1.5 max-w-[340px] text-[12px] leading-relaxed text-ink-muted">
                目前無待審批草稿，可切換「全部」查看歷史紀錄。
              </p>
              {dataMode !== 'supabase' && (
                <button
                  type="button"
                  disabled={simRunning || killSwitchActive}
                  onClick={handleRunSimulateLead}
                  className="sp-btn-primary mt-4 min-h-[44px] disabled:cursor-not-allowed disabled:opacity-45 md:min-h-[36px]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  模擬一筆新進線
                </button>
              )}
            </div>
          ) : (
            <div className="mt-3 space-y-3">
              {visibleApprovals.map((task) => {
                const scan = getLiveScan(task.content);
                const creativeAudit = auditHeadlineAndCreative(task.content, task.channel);
                const isSelected = activeApproval?.id === task.id;
                const isEditing = editingApprovalId === task.id;
                const isHardLocked =
                  scan.status === 'hard_locked' && !task.liabilityAcknowledged;
                const isPending = task.status === 'pending';

                return (
                  <article
                    key={task.id}
                    onClick={() => setSelectedApprovalId(task.id)}
                    className={`rounded-md border p-4 transition-colors ${
                      isHardLocked
                        ? 'border-semantic-error-border bg-canvas'
                        : isSelected
                          ? 'border-primary bg-canvas'
                          : 'border-hairline bg-canvas hover:border-hairline-strong'
                    }`}
                  >
                    {/* Card Top Metadata */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="mono-metric rounded-xs bg-surface-2 px-1.5 py-0.5 text-[11px] font-semibold text-ink">
                          {task.agentCode}
                        </span>
                        <span className="text-[13px] font-semibold text-ink">
                          {task.leadName}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="sp-badge border border-hairline bg-surface-1 text-ink-muted mono-metric">
                          {task.channel} · {task.costLabel}
                        </span>
                        {!isPending && (
                          <span
                            className={`sp-badge border mono-metric ${
                              task.status === 'approved'
                                ? 'border-semantic-success/30 bg-semantic-success-bg text-semantic-success'
                                : task.status === 'handoff_human'
                                  ? 'border-accent-action/30 bg-surface-1 text-accent-action'
                                  : 'border-hairline bg-surface-2 text-ink-muted'
                            }`}
                          >
                            {task.status === 'approved'
                              ? '已批准送出'
                              : task.status === 'handoff_human'
                                ? '已轉派真人'
                                : '已駁回'}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Cited Company Brain Points */}
                    <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[11px]">
                      <span className="inline-flex items-center gap-1 font-medium text-ink-subtle">
                        <Brain className="h-3 w-3" />
                        引用企業大腦：
                      </span>
                      {task.citedBrainPoints.map((pt) => (
                        <span
                          key={pt}
                          className="rounded-xs border border-hairline bg-surface-1 px-1.5 py-0.5 text-ink-muted"
                        >
                          {pt}
                        </span>
                      ))}
                    </div>

                    {/* Original Customer LINE Message (when loaded from Supabase approval_tasks) */}
                    {task.customerMessage && (
                      <div className="mt-2.5 rounded-sm border border-hairline bg-canvas px-3 py-2 text-[12px]">
                        <span className="font-semibold text-ink">客戶原始來訊：</span>
                        <span className="text-ink-muted">{task.customerMessage}</span>
                      </div>
                    )}

                    {/* Draft Content or Inline Editor */}
                    <div className="mt-3">
                      {isEditing ? (
                        (() => {
                          const liveEditScan = getLiveScan(editDraftText);
                          return (
                            <div className="space-y-2">
                              <textarea
                                rows={4}
                                value={editDraftText}
                                onChange={(e) => setEditDraftText(e.target.value)}
                                className={`w-full rounded-sm border bg-canvas p-3 text-[13px] leading-relaxed text-ink ${
                                  liveEditScan.flaggedTerms.length > 0
                                    ? 'border-semantic-error'
                                    : 'border-accent-action'
                                }`}
                              />
                              {liveEditScan.flaggedTerms.length > 0 ? (
                                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xs border border-semantic-error-border bg-semantic-error-bg px-2.5 py-1.5 text-[11px] font-medium text-semantic-error">
                                  <span>
                                    編輯即時警告：命中禁語「
                                    {liveEditScan.flaggedTerms.map((h) => h.term).join('、')}」
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => setEditDraftText(liveEditScan.rewrittenFullText)}
                                    className="rounded-xs border border-hairline-strong bg-canvas px-2 py-0.5 text-[11px] font-semibold text-ink hover:bg-surface-1"
                                  >
                                    立即改寫安全詞
                                  </button>
                                </div>
                              ) : (
                                <div className="text-[11px] font-medium text-semantic-success">
                                  即時禁語黑名單掃描通過
                                </div>
                              )}
                              <div className="flex justify-end gap-2">
                                <button
                                  type="button"
                                  onClick={() => setEditingApprovalId(null)}
                                  className="h-[32px] rounded-sm border border-hairline bg-canvas px-3 text-[12px] text-ink-muted"
                                >
                                  取消
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleSaveEdit(task)}
                                  className="h-[32px] rounded-sm bg-primary px-3 text-[12px] font-medium text-on-primary"
                                >
                                  儲存並套用
                                </button>
                              </div>
                            </div>
                          );
                        })()
                      ) : (
                        <p className="whitespace-pre-line rounded-sm border border-hairline bg-surface-1 p-3 text-[13px] leading-relaxed text-ink">
                          {task.content}
                        </p>
                      )}
                    </div>

                    {/* Live Compliance & AI Tone Scan Box */}
                    <div className="mt-3 space-y-2">
                      {scan.status === 'passed' ? (
                        <div className="flex items-center gap-1.5 rounded-sm border border-semantic-success/30 bg-semantic-success-bg px-2.5 py-1.5 text-[12px] font-medium text-semantic-success">
                          <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                          台灣廣告合規與去 AI 味掃描通過（可安全送出）
                        </div>
                      ) : (
                        <div
                          className={`rounded-sm border p-3 text-[12px] ${
                            scan.status === 'hard_locked'
                              ? 'border-semantic-error-border bg-semantic-error-bg text-semantic-error'
                              : 'border-semantic-warning/30 bg-semantic-warning-bg text-semantic-warning'
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1.5 font-semibold">
                              {scan.status === 'hard_locked' ? (
                                <>
                                  <Lock className="h-3.5 w-3.5" />
                                  高風險法規禁語硬鎖：命中 {scan.flaggedTerms.length} 個違規詞
                                </>
                              ) : (
                                <>
                                  <AlertTriangle className="h-3.5 w-3.5" />
                                  偵測到 {scan.flaggedTerms.length} 個提醒詞 / {scan.aiStyleHits.length}{' '}
                                  處 AI 腔調
                                </>
                              )}
                            </span>

                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleApplySafeRewrite(task.id, scan.rewrittenFullText);
                              }}
                              className="inline-flex h-[26px] items-center gap-1 rounded-xs border border-hairline-strong bg-canvas px-2 text-[11px] font-semibold text-ink hover:bg-surface-1"
                            >
                              <Wand2 className="h-3 w-3 text-accent-action" />
                              一鍵套用合規安全詞
                            </button>
                          </div>

                          <ul className="mt-2 space-y-1 text-[11px]">
                            {scan.flaggedTerms.map((hit) => (
                              <li key={hit.term}>
                                • 命中「<strong>{hit.term}</strong>」→ {hit.regulation}（建議改為：
                                {hit.safeReplacement}）
                              </li>
                            ))}
                            {scan.aiStyleHits.map((aiHit) => (
                              <li key={aiHit.term}>
                                • 風格建議「<strong>{aiHit.term}</strong>」→ {aiHit.reason}（建議：
                                {aiHit.plainRewrite}）
                              </li>
                            ))}
                          </ul>

                          {/* High-risk manual liability override checkbox */}
                          {scan.status === 'hard_locked' && isPending && (
                            <label
                              onClick={(e) => e.stopPropagation()}
                              className="mt-2.5 flex cursor-pointer items-start gap-2 rounded-xs border border-semantic-error-border bg-canvas p-2 text-[11px] font-medium text-ink"
                            >
                              <input
                                type="checkbox"
                                checked={Boolean(task.liabilityAcknowledged)}
                                onChange={(e) =>
                                  onUpdateApproval(task.id, {
                                    liabilityAcknowledged: e.target.checked,
                                    liabilityAckAt: e.target.checked
                                      ? new Date().toISOString().slice(0, 19).replace('T', ' ')
                                      : undefined,
                                  })
                                }
                                className="mt-0.5"
                              />
                              <span>
                                企業主自行承擔法規責任並寫入審核日誌（勾選後解除發送硬鎖）
                              </span>
                            </label>
                          )}
                        </div>
                      )}

                      {/* Meta Andromeda Tip for Ad / GEO drafts */}
                      {creativeAudit.metaAndromedaTip && (
                        <div className="flex items-start gap-1.5 rounded-sm border border-hairline bg-surface-1 px-2.5 py-1.5 text-[11px] text-ink-muted">
                          <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent-action" />
                          <span>{creativeAudit.metaAndromedaTip}</span>
                        </div>
                      )}
                    </div>

                    {/* Action Buttons */}
                    {isPending && (
                      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-hairline pt-3">
                        <button
                          type="button"
                          disabled={
                            isHardLocked || killSwitchActive || dispatchingTaskId === task.id
                          }
                          onClick={(e) => {
                            e.stopPropagation();
                            handleApproveTask(task);
                          }}
                          className="sp-btn-primary min-h-[44px] px-3 text-[12px] disabled:cursor-not-allowed disabled:opacity-40 md:h-[32px] md:min-h-0"
                        >
                          {dispatchingTaskId === task.id ? (
                            <>
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              發送 LINE 回覆中...
                            </>
                          ) : killSwitchActive ? (
                            <>
                              <Lock className="h-3.5 w-3.5" />
                              批准送出（緊急煞車中）
                            </>
                          ) : isHardLocked ? (
                            <>
                              <Lock className="h-3.5 w-3.5" />
                              批准送出（法規硬鎖）
                            </>
                          ) : (
                            <>
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              批准送出 (A)
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleStartEdit(task);
                          }}
                          className="sp-btn-secondary min-h-[44px] px-3 text-[12px] md:h-[32px] md:min-h-0 md:px-2.5"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          微調 (E)
                        </button>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleHandoffTask(task.id);
                          }}
                          className="sp-btn-secondary min-h-[44px] px-3 text-[12px] md:h-[32px] md:min-h-0 md:px-2.5"
                        >
                          <UserRoundCheck className="h-3.5 w-3.5" />
                          轉真人 (H)
                        </button>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleRejectTask(task.id);
                          }}
                          className="sp-btn-danger min-h-[44px] px-3 text-[12px] md:h-[32px] md:min-h-0 md:px-2.5"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          駁回 (X)
                        </button>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* RIGHT COLUMN (30%): Lead Identity Stitch & PDPA Profile */}
        <section aria-label="潛客歸戶檔案" className="sp-card flex flex-col p-4">
          <div className="border-b border-hairline pb-2.5">
            <h2 className="text-[14px] font-semibold text-ink">潛客歸戶檔案與合規留痕</h2>
          </div>

          {!activeLead ? (
            <div className="py-8 text-center text-[13px] text-ink-muted">
              請從左欄點選一筆進線名單檢視歸戶詳情。
            </div>
          ) : (
            <div className="mt-3 space-y-3.5 text-[13px]">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-[15px] font-semibold text-ink">{activeLead.name}</h3>
                  {activeLead.estimatedDealNtd > 0 ? (
                    <span className="mono-metric shrink-0 rounded-xs border border-hairline bg-surface-1 px-2 py-0.5 text-[11px] font-semibold text-ink">
                      預估 {formatNtd(activeLead.estimatedDealNtd)}
                    </span>
                  ) : (
                    <span className="shrink-0 rounded-xs border border-hairline bg-surface-1 px-2 py-0.5 text-[11px] font-medium text-ink-subtle">
                      待評估（未設客單價）
                    </span>
                  )}
                </div>
                <p className="mt-1 text-[12px] text-ink-muted">{activeLead.inquirySummary}</p>
              </div>

              {/* Phase 4: Real Deal Closure Loop (writes to leads.deal_*) */}
              <div className="rounded-md border border-hairline bg-surface-1 p-3 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[12px] font-semibold text-ink">
                    {isExpertView ? '真實成交閉環回寫' : '成交狀態紀錄'}
                  </span>
                  {isExpertView && (
                    <span className="sp-watermark">
                      {dataMode === 'supabase' ? 'LEADS.DEAL_*' : 'DEMO_LOCAL'}
                    </span>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="lead-deal-status"
                    className="mb-1 block text-[11px] font-medium text-ink-muted"
                  >
                    銷售狀態
                  </label>
                  <select
                    id="lead-deal-status"
                    value={dealStatusDraft}
                    onChange={(e) => {
                      setDealStatusDraft(e.target.value as DealStatus);
                      setDealFeedback(null);
                    }}
                    className="min-h-[44px] w-full rounded-sm border border-hairline-strong bg-canvas px-2.5 text-[16px] text-ink md:min-h-[34px] md:text-[12px]"
                  >
                    <option value="open">{isExpertView ? '洽談中（open）' : '洽談中'}</option>
                    <option value="won">{isExpertView ? '已成交（won）' : '已成交'}</option>
                    <option value="lost">{isExpertView ? '未成交（lost）' : '未成交'}</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="lead-deal-value"
                    className="mb-1 block text-[11px] font-medium text-ink-muted"
                  >
                    {isExpertView
                      ? `實際成交金額（${tenant.unitEconomics?.currency ?? 'TWD'}，>= 0）`
                      : '實際成交金額'}
                  </label>
                  <input
                    id="lead-deal-value"
                    type="number"
                    min={0}
                    step="any"
                    inputMode="decimal"
                    value={dealValueDraft}
                    onChange={(e) => {
                      setDealValueDraft(e.target.value);
                      setDealFeedback(null);
                    }}
                    className="min-h-[44px] w-full rounded-sm border border-hairline-strong bg-canvas px-2.5 text-[16px] text-ink mono-metric md:min-h-[34px] md:text-[12px]"
                  />
                </div>

                {dealStatusDraft === 'lost' && (
                  <div>
                    <label
                      htmlFor="lead-lost-reason"
                      className="mb-1 block text-[11px] font-medium text-ink-muted"
                    >
                      未成交原因（選填）
                    </label>
                    <input
                      id="lead-lost-reason"
                      type="text"
                      value={lostReasonDraft}
                      onChange={(e) => {
                        setLostReasonDraft(e.target.value);
                        setDealFeedback(null);
                      }}
                      placeholder="例如：預算不足、時程延後"
                      className="min-h-[44px] w-full rounded-sm border border-hairline-strong bg-canvas px-2.5 text-[16px] text-ink md:min-h-[34px] md:text-[12px]"
                    />
                  </div>
                )}

                {dealFeedback && (
                  <p
                    role="status"
                    className={`text-[11px] font-medium ${
                      dealFeedback.ok ? 'text-semantic-success' : 'text-semantic-error'
                    }`}
                  >
                    {dealFeedback.text}
                  </p>
                )}

                <button
                  type="button"
                  disabled={dealSaving}
                  onClick={() => void handleSaveDeal()}
                  className="sp-btn-primary min-h-[44px] w-full text-[12px] md:h-[34px] md:min-h-0"
                >
                  {dealSaving ? '正在寫回成交狀態...' : '儲存成交狀態'}
                </button>
              </div>

              {/* Identity Stitching */}
              <div className="border-t border-hairline pt-4">
              <div className="rounded-md border border-hairline bg-surface-1 p-3 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex min-w-0 items-center gap-1.5 whitespace-nowrap text-[12px] font-semibold text-ink">
                    <Link2 className="h-3.5 w-3.5 shrink-0 text-accent-action" />
                    LINE + Email 雙軌歸戶
                  </span>
                  <span
                    className={`sp-badge shrink-0 border text-[11px] ${
                      activeLead.identityStitchStatus === 'matched_line_email'
                        ? 'border-semantic-success/30 bg-semantic-success-bg text-semantic-success'
                        : 'border-semantic-warning/30 bg-semantic-warning-bg text-semantic-warning'
                    }`}
                  >
                    {activeLead.identityStitchStatus === 'matched_line_email'
                      ? '雙軌已綁定'
                      : '待補齊歸戶'}
                  </span>
                </div>

                <div className="space-y-1.5 text-[12px]">
                  <div className="flex items-center justify-between gap-3 rounded-xs bg-canvas px-2.5 py-1.5">
                    <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-ink-muted">
                      <MessageSquare className="h-3 w-3 shrink-0" />
                      {isExpertView ? 'LINE User ID' : 'LINE 帳號'}
                    </span>
                    <span
                      className="mono-metric min-w-0 truncate text-[11px] text-ink"
                      title={isExpertView ? activeLead.lineUserId ?? undefined : undefined}
                    >
                      {isExpertView
                        ? activeLead.lineUserId ?? '尚未綁定'
                        : activeLead.lineUserId
                          ? '已綁定 LINE'
                          : '尚未綁定'}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-3 rounded-xs bg-canvas px-2.5 py-1.5">
                    <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-ink-muted">
                      <Mail className="h-3 w-3 shrink-0" />
                      Email
                    </span>
                    <span className="mono-metric min-w-0 truncate text-[11px] text-ink" title={activeLead.email ?? undefined}>
                      {isExpertView
                        ? activeLead.email ?? '尚未填寫'
                        : activeLead.email
                          ? '已填寫'
                          : '尚未填寫'}
                    </span>
                  </div>

                  {isExpertView && (() => {
                    const attr = attrRecords[activeLead.id];
                    const hasRealAttr = Boolean(
                      attr &&
                        (attr.utmSource ||
                          attr.utmMedium ||
                          attr.utmCampaign ||
                          attr.utmContent ||
                          attr.gclid ||
                          attr.fbclid),
                    );
                    if (dataMode === 'supabase' && !attrSchemaReady) {
                      return (
                        <div className="rounded-xs border border-dashed border-hairline-strong bg-canvas px-2.5 py-2 text-[11px] text-ink-subtle">
                          <div className="mono-metric font-semibold text-ink-muted">ATTR_SLOTS</div>
                          <div className="mt-0.5">待執行 docs/wave6a-migration.sql 啟用歸因欄位。</div>
                        </div>
                      );
                    }
                    if (!hasRealAttr) {
                      return (
                        <div className="rounded-xs border border-dashed border-hairline-strong bg-canvas px-2.5 py-2 text-[11px] text-ink-subtle">
                          <div className="mono-metric font-semibold text-ink-muted">ATTR_SLOTS</div>
                          <div className="mt-0.5">
                            尚未寫入來源參數（可於 Make #1 選填帶入）
                          </div>
                        </div>
                      );
                    }
                    return (
                      <div className="mono-metric space-y-1 rounded-xs border border-primary bg-canvas px-2.5 py-2 text-[11px] text-ink">
                        <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-ink-subtle">
                          <span>ATTR_SLOTS · VERIFIED</span>
                          {attr.attributionCapturedAt && (
                            <span>{attr.attributionCapturedAt.slice(0, 10)}</span>
                          )}
                        </div>
                        {attr.utmSource && (
                          <div className="flex justify-between gap-2">
                            <span className="text-ink-subtle">utm_source</span>
                            <span className="truncate">{attr.utmSource}</span>
                          </div>
                        )}
                        {attr.utmMedium && (
                          <div className="flex justify-between gap-2">
                            <span className="text-ink-subtle">utm_medium</span>
                            <span className="truncate">{attr.utmMedium}</span>
                          </div>
                        )}
                        {attr.utmCampaign && (
                          <div className="flex justify-between gap-2">
                            <span className="text-ink-subtle">utm_campaign</span>
                            <span className="truncate">{attr.utmCampaign}</span>
                          </div>
                        )}
                        {attr.gclid && (
                          <div className="flex justify-between gap-2">
                            <span className="text-ink-subtle">gclid</span>
                            <span className="truncate">{attr.gclid}</span>
                          </div>
                        )}
                        {attr.fbclid && (
                          <div className="flex justify-between gap-2">
                            <span className="text-ink-subtle">fbclid</span>
                            <span className="truncate">{attr.fbclid}</span>
                          </div>
                        )}
                      </div>
                    );
                  })()}

                  {/* Wave 6A Topic Tags */}
                  <div className="rounded-xs border border-hairline bg-canvas p-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-ink">
                        {isExpertView ? '興趣主題標籤（lead_topic_tags）' : '興趣主題標籤'}
                      </span>
                      <span className="mono-metric text-[10px] text-ink-subtle">
                        {dataMode === 'supabase' && !tagsSchemaReady
                          ? '待建表'
                          : dataMode === 'supabase'
                            ? 'LIVE'
                            : 'DEMO'}
                      </span>
                    </div>

                    {dataMode === 'supabase' && !tagsSchemaReady ? (
                      <p className="mt-1.5 text-[11px] text-ink-subtle">
                        待執行 docs/wave6a-migration.sql 建立資料表後啟用標籤讀寫。
                      </p>
                    ) : (
                      <>
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {topicTags
                            .filter((t) => t.leadId === activeLead.id)
                            .map((tag) => (
                              <span
                                key={tag.id}
                                className="inline-flex items-center gap-1 rounded-xs border border-hairline-strong bg-surface-1 px-2 py-0.5 text-[11px] text-ink"
                              >
                                <span>{tag.topicLabel}</span>
                                <button
                                  type="button"
                                  disabled={tagBusy}
                                  aria-label={`移除標籤 ${tag.topicLabel}`}
                                  onClick={() => void handleDeleteTag(tag.id)}
                                  className="text-ink-subtle hover:text-semantic-error"
                                >
                                  ×
                                </button>
                              </span>
                            ))}
                          {topicTags.filter((t) => t.leadId === activeLead.id).length === 0 && (
                            <span className="text-[11px] text-ink-subtle">尚未加入標籤</span>
                          )}
                        </div>
                        <div className="mt-2 flex gap-1.5">
                          <input
                            type="text"
                            value={newTagInput}
                            onChange={(e) => setNewTagInput(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                void handleAddTag(activeLead.id);
                              }
                            }}
                            placeholder="新增主題，例如：廣告追蹤"
                            className="min-h-[36px] min-w-0 flex-1 rounded-xs border border-hairline-strong bg-canvas px-2 text-[16px] text-ink placeholder:text-ink-subtle md:min-h-[30px] md:text-[11px]"
                          />
                          <button
                            type="button"
                            disabled={tagBusy || !newTagInput.trim()}
                            onClick={() => void handleAddTag(activeLead.id)}
                            className="min-h-[36px] shrink-0 rounded-xs border border-primary bg-primary px-2.5 text-[11px] font-medium text-canvas disabled:opacity-45 md:min-h-[30px]"
                          >
                            加入
                          </button>
                        </div>
                        {tagNotice && (
                          <p
                            role="status"
                            className={`mt-1 text-[11px] ${
                              tagNotice.ok ? 'text-semantic-success' : 'text-semantic-error'
                            }`}
                          >
                            {tagNotice.text}
                          </p>
                        )}
                      </>
                    )}
                  </div>
                </div>

                {dataMode !== 'supabase' &&
                  activeLead.identityStitchStatus !== 'matched_line_email' && (
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateLead(activeLead.id, {
                          identityStitchStatus: 'matched_line_email',
                          lineUserId: activeLead.lineUserId ?? 'U77c3a190e4b208f12c9',
                          email: activeLead.email ?? 'verified.lead@example.tw',
                        })
                      }
                      className="min-h-[44px] w-full rounded-sm border border-hairline bg-canvas text-[12px] font-medium text-accent-action hover:bg-surface-2 md:h-[32px] md:min-h-0"
                    >
                      模擬完成 LINE＋Email 雙軌歸戶
                    </button>
                  )}
              </div>
              </div>

              {/* Behavioral Psychology Strategy */}
              <div className="rounded-md border border-hairline bg-surface-1 p-3">
                <div className="text-[12px] font-semibold text-ink">套用行為心理學策略</div>
                <p className="mt-1.5 text-[12px] leading-relaxed text-ink-muted">
                  {activeLead.behavioralStrategy}
                </p>
              </div>

              {/* PDPA Article 8 Consent Log */}
              <div className="rounded-md border border-hairline bg-surface-1 p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[12px] font-semibold text-ink">
                    《個資法》第 8 條同意留痕
                  </span>
                  <span
                    className={`sp-badge border text-[11px] ${
                      activeLead.pdpaArticle8ConsentAt
                        ? 'border-semantic-success/30 bg-semantic-success-bg text-semantic-success'
                        : 'border-semantic-error-border bg-semantic-error-bg text-semantic-error'
                    }`}
                  >
                    {activeLead.pdpaArticle8ConsentAt ? '已留痕' : '尚未同意'}
                  </span>
                </div>

                {activeLead.pdpaArticle8ConsentAt ? (
                  <div className="mt-2 rounded-xs bg-canvas px-2.5 py-1.5 text-[11px] text-ink-muted mono-metric">
                    同意時間戳：{activeLead.pdpaArticle8ConsentAt}
                  </div>
                ) : (
                  <div className="mt-2 space-y-2">
                    <p className="text-[11px] text-semantic-error">
                      未取得個資法第 8 條告知同意前，不可自動加入 Email 培育序列。
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateLead(activeLead.id, {
                          pdpaArticle8ConsentAt: new Date()
                            .toISOString()
                            .slice(0, 19)
                            .replace('T', ' '),
                        })
                      }
                      className="h-[30px] w-full rounded-sm border border-semantic-error-border bg-canvas text-[12px] font-medium text-semantic-error hover:bg-semantic-error-bg"
                    >
                      補發並記錄個資法第 8 條同意時間戳
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Mobile One-Handed Sticky Approval Bar (< 768px) */}
      {activePendingApproval && (
        <div
          aria-label="手機單手快速審批列"
          className="no-print fixed inset-x-0 bottom-[60px] z-20 border-t border-hairline bg-canvas px-4 py-2.5 md:hidden"
        >
          <div className="mb-1.5 flex items-center justify-between gap-2 text-[11px]">
            <span className="truncate font-medium text-ink">
              目前草稿：{activePendingApproval.leadName}
            </span>
            <span className="mono-metric shrink-0 text-ink-subtle">
              {activePendingHardLocked
                ? '法規硬鎖中'
                : killSwitchActive
                  ? '緊急煞車中'
                  : activePendingApproval.channel}
            </span>
          </div>
          <div className="grid grid-cols-[1fr_auto] gap-2">
            <button
              type="button"
              disabled={
                activePendingHardLocked ||
                killSwitchActive ||
                dispatchingTaskId === activePendingApproval.id
              }
              aria-disabled={
                activePendingHardLocked ||
                killSwitchActive ||
                dispatchingTaskId === activePendingApproval.id
              }
              onClick={() => handleApproveTask(activePendingApproval)}
              className="sp-btn-primary min-h-[44px] w-full text-[13px]"
            >
              {dispatchingTaskId === activePendingApproval.id
                ? '正在發送 LINE...'
                : killSwitchActive
                  ? '緊急煞車已鎖定'
                  : activePendingHardLocked
                    ? '請先解除法規硬鎖'
                    : '批准並發送 LINE'}
            </button>
            <button
              type="button"
              onClick={() => handleStartEdit(activePendingApproval)}
              className="sp-btn-secondary min-h-[44px] px-3 text-[13px]"
            >
              編輯草稿
            </button>
          </div>
        </div>
      )}
        </>
      )}

      <MobileLinePreviewDialog
        open={linePreviewOpen}
        tenant={tenant}
        task={activeApproval}
        scan={activeApprovalScan}
        killSwitchActive={killSwitchActive}
        onApprove={(taskId) => {
          const target = approvals.find((a) => a.id === taskId);
          if (target) handleApproveTask(target);
        }}
        onApplySafeRewrite={handleApplySafeRewrite}
        onReject={handleRejectTask}
        onHandoff={handleHandoffTask}
        onClose={() => setLinePreviewOpen(false)}
      />
    </div>
  );
}
