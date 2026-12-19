import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertOctagon } from 'lucide-react';
import { AgencyAdminView } from './components/admin/AgencyAdminView';
import { AdArsenalView } from './components/ads/AdArsenalView';
import { AuthLoginDialog } from './components/AuthLoginDialog';
import { CompanyBrainView } from './components/brain/CompanyBrainView';
import { CommandCenterView } from './components/command/CommandCenterView';
import { ManualDrawer } from './components/ManualDrawer';
import { MobileBottomNav } from './components/MobileBottomNav';
import { OnboardingGuideBar } from './components/OnboardingGuideBar';
import { RealReportView } from './components/reports/RealReportView';
import { SidebarNav } from './components/SidebarNav';
import { TopStatusBar } from './components/TopStatusBar';
import { useHashRoute } from './hooks/useHashRoute';
import { useViewMode } from './contexts/ViewModeContext';
import type { IndustryTemplate } from './data/industryTemplates';
import { isAdminEmail } from './services/adminAuth';
import { dataAdapter } from './services/dataAdapter';
import {
  getSupabaseRuntimeConfig,
  SupabaseLiveClient,
  type CreateTenantWizardPayload,
  type LiveDispatchResult,
  type LiveLeadDealPatch,
  type LiveTenantBrainPayload,
} from './services/supabaseAdapter';
import {
  ensureFreshAuthSession,
  loadStoredAuthSession,
  signOutSupabase,
  type SupabaseAuthSession,
} from './services/supabaseAuth';
import type {
  AdCampaignItem,
  AdPerformanceSnapshot,
  ApprovalTask,
  AuditChecksMap,
  AuditSnapshot,
  BrandKit,
  BrandLogoAsset,
  BusinessType,
  CompanyBrain,
  ComplianceLevel,
  GeoPromptScenario,
  GrowthPhase,
  LeadItem,
  LifecycleConfig,
  RouteTabId,
  RoutingConfig,
  SalesPilotStoreState,
  TrackingConfig,
  UnitEconomics,
} from './types/salespilot';
import { buildGeoDraftApprovalTask, type ParsedBrainResult } from './utils/brainParser';

const GUIDE_COLLAPSED_KEY = 'salespilot_os_guide_collapsed_v1';

export function App() {
  const { activeTab, navigate } = useHashRoute();
  const { viewMode, setViewMode } = useViewMode();
  const supabaseConfig = useMemo(() => getSupabaseRuntimeConfig(), []);

  // Dual-Mode Gate: unauthenticated = DEMO (MockAdapter); authenticated = LIVE (Supabase)
  const [authSession, setAuthSession] = useState<SupabaseAuthSession | null>(() =>
    supabaseConfig.canAuthenticate ? loadStoredAuthSession() : null,
  );
  const [loginDialogOpen, setLoginDialogOpen] = useState(false);

  const supabaseClient = useMemo(
    () =>
      supabaseConfig.canAuthenticate && authSession
        ? new SupabaseLiveClient(supabaseConfig, authSession.accessToken)
        : null,
    [supabaseConfig, authSession],
  );
  const isLiveMode = Boolean(supabaseClient);
  const isAdmin = isLiveMode && isAdminEmail(authSession?.email);

  const [store, setStore] = useState<SalesPilotStoreState>(() => dataAdapter.getState());
  const [guideCollapsed, setGuideCollapsed] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.localStorage.getItem(GUIDE_COLLAPSED_KEY) === 'true';
  });
  const [manualOpen, setManualOpen] = useState(false);

  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.innerWidth >= 768 && window.innerWidth < 1280;
  });
  const [resetFeedback, setResetFeedback] = useState<string | null>(null);

  // LIVE mode sync & action feedback
  const [syncLoading, setSyncLoading] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [dispatchingTaskId, setDispatchingTaskId] = useState<string | null>(null);
  const [dispatchNotice, setDispatchNotice] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [savingLiveBrain, setSavingLiveBrain] = useState(false);
  const [liveBrainSaveResult, setLiveBrainSaveResult] =
    useState<LiveDispatchResult | null>(null);
  const [savingRouting, setSavingRouting] = useState(false);
  const [routingSaveResult, setRoutingSaveResult] =
    useState<LiveDispatchResult | null>(null);
  const [savingUnitEconomics, setSavingUnitEconomics] = useState(false);
  const [unitEconomicsSaveResult, setUnitEconomicsSaveResult] =
    useState<LiveDispatchResult | null>(null);
  const [savingTemplate, setSavingTemplate] = useState(false);
  const [templateSaveResult, setTemplateSaveResult] =
    useState<LiveDispatchResult | null>(null);
  const [savingAudit, setSavingAudit] = useState(false);
  const [savingBrandKit, setSavingBrandKit] = useState(false);

  // Guard admin-only route
  useEffect(() => {
    if (activeTab === 'admin' && !isAdmin) {
      navigate('command');
    }
  }, [activeTab, isAdmin, navigate]);

  // Refresh stored auth session if needed
  useEffect(() => {
    if (!authSession || !supabaseConfig.canAuthenticate) return;
    let cancelled = false;
    void ensureFreshAuthSession(authSession).then((fresh) => {
      if (cancelled) return;
      if (!fresh) {
        setAuthSession(null);
        setStore(dataAdapter.getState());
      } else if (fresh.accessToken !== authSession.accessToken) {
        setAuthSession(fresh);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [authSession, supabaseConfig.canAuthenticate]);

  const syncFromSupabase = useCallback(async () => {
    if (!supabaseClient) return;
    setSyncLoading(true);
    setSyncError(null);
    try {
      const liveState = await supabaseClient.loadWorkspaceState();
      setStore((prev) => {
        const preservedTenantId = liveState.tenants[prev.activeTenantId]
          ? prev.activeTenantId
          : liveState.activeTenantId;
        const activeTenantKillSwitch = Boolean(
          liveState.tenants[preservedTenantId]?.tenant.killSwitch,
        );
        return {
          ...liveState,
          activeTenantId: preservedTenantId,
          globalKillSwitch: activeTenantKillSwitch,
        };
      });
    } catch (err) {
      setSyncError(
        err instanceof Error
          ? err.message
          : '讀取雲端資料失敗，伺服器暫時無法回應，請稍後點擊同步雲端草稿重試。',
      );
    } finally {
      setSyncLoading(false);
    }
  }, [supabaseClient]);

  useEffect(() => {
    if (supabaseClient) {
      void syncFromSupabase();
    } else {
      setSyncError(null);
      setDispatchNotice(null);
      setLiveBrainSaveResult(null);
      setRoutingSaveResult(null);
      setStore(dataAdapter.getState());
    }
  }, [supabaseClient, syncFromSupabase]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleResize = () => {
      if (window.innerWidth >= 768 && window.innerWidth < 1280) {
        setSidebarCollapsed(true);
      } else if (window.innerWidth >= 1280) {
        setSidebarCollapsed(false);
      }
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => {
    if (!resetFeedback) return;
    const timer = window.setTimeout(() => setResetFeedback(null), 3000);
    return () => window.clearTimeout(timer);
  }, [resetFeedback]);

  const handleLoginSuccess = (session: SupabaseAuthSession) => {
    setAuthSession(session);
    setLoginDialogOpen(false);
    setDispatchNotice(null);
    setLiveBrainSaveResult(null);
    setRoutingSaveResult(null);
  };

  const handleSignOut = async () => {
    const previous = authSession;
    setAuthSession(null);
    setSyncError(null);
    setDispatchNotice(null);
    setLiveBrainSaveResult(null);
    setRoutingSaveResult(null);
    setStore(dataAdapter.getState());
    if (activeTab === 'admin') {
      navigate('brain');
    }
    await signOutSupabase(previous);
  };

  const handleToggleGuideCollapsed = () => {
    setGuideCollapsed((prev) => {
      const next = !prev;
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(GUIDE_COLLAPSED_KEY, String(next));
      }
      return next;
    });
  };

  const tenants = Object.values(store.tenants).map((bundle) => bundle.tenant);
  const activeBundle =
    store.tenants[store.activeTenantId] ?? Object.values(store.tenants)[0];
  const pendingApprovalsCount = activeBundle.approvals.filter(
    (item) => item.status === 'pending',
  ).length;
  const effectiveKillSwitch = Boolean(
    activeBundle.tenant.killSwitch ?? store.globalKillSwitch,
  );

  const handleSelectTenant = (tenantId: string, targetTab?: RouteTabId) => {
    setDispatchNotice(null);
    setLiveBrainSaveResult(null);
    setRoutingSaveResult(null);
    setUnitEconomicsSaveResult(null);
    setTemplateSaveResult(null);
    if (supabaseClient) {
      setStore((prev) => ({
        ...prev,
        activeTenantId: tenantId,
        globalKillSwitch: Boolean(prev.tenants[tenantId]?.tenant.killSwitch),
      }));
    } else {
      setStore(dataAdapter.setActiveTenant(tenantId));
    }
    if (targetTab) {
      navigate(targetTab);
    }
  };

  const handleResetOrSync = () => {
    if (supabaseClient) {
      void syncFromSupabase();
      setResetFeedback('已重新向 Supabase 同步最新資料');
      return;
    }
    setStore(dataAdapter.resetDemoData());
    setResetFeedback('已還原 DEMO 範例資料');
  };

  // Pillar 0: Company Brain & Routing handlers
  const handleChangePhase = (phase: GrowthPhase) => {
    setStore(dataAdapter.setTenantPhase(activeBundle.tenant.id, phase));
  };

  const handleUpdateBusinessType = (businessType: BusinessType) => {
    setStore(dataAdapter.updateTenantMeta(activeBundle.tenant.id, { businessType }));
  };

  const handleUpdateComplianceLevel = (complianceLevel: ComplianceLevel) => {
    const complianceNote =
      complianceLevel === 'high-risk'
        ? '高風險產業合規硬鎖已啟用：命中醫療／保健／金融法規禁語將強制鎖定發送按鈕。'
        : '一般商業服務合規等級：自動偵測誇大承諾詞與 AI 味文案，提供一鍵安全詞替換。';
    setStore(
      dataAdapter.updateTenantMeta(activeBundle.tenant.id, {
        complianceLevel,
        complianceNote,
      }),
    );
  };

  const handleUpdateBrain = (patch: Partial<CompanyBrain>) => {
    if (supabaseClient) {
      setStore((prev) => {
        const current = prev.tenants[activeBundle.tenant.id];
        if (!current) return prev;
        return {
          ...prev,
          tenants: {
            ...prev.tenants,
            [activeBundle.tenant.id]: {
              ...current,
              brain: { ...current.brain, ...patch },
            },
          },
        };
      });
      return;
    }
    setStore(dataAdapter.updateCompanyBrain(activeBundle.tenant.id, patch));
  };

  const handleSaveLiveBrain = async (payload: LiveTenantBrainPayload) => {
    if (!supabaseClient) return;
    setSavingLiveBrain(true);
    setLiveBrainSaveResult(null);
    const tenantKey = activeBundle.tenant.tenantKey ?? activeBundle.tenant.id;
    const result = await supabaseClient.saveTenantBrainToCloud(tenantKey, {
      ...payload,
      routingConfig: activeBundle.tenant.routingConfig,
      killSwitch: effectiveKillSwitch,
    });
    setSavingLiveBrain(false);
    setLiveBrainSaveResult(result);
    if (result.ok) {
      await syncFromSupabase();
    }
  };

  const handleSaveRouting = async (routingConfig: RoutingConfig, killSwitch: boolean) => {
    setSavingRouting(true);
    setRoutingSaveResult(null);

    if (!supabaseClient) {
      setStore(
        dataAdapter.updateTenantRouting(activeBundle.tenant.id, routingConfig, killSwitch),
      );
      setSavingRouting(false);
      setRoutingSaveResult({
        ok: true,
        message: '已更新本機 DEMO 分流與安全暫停設定。',
      });
      return;
    }

    const tenantKey = activeBundle.tenant.tenantKey ?? activeBundle.tenant.id;
    const result = await supabaseClient.saveTenantBrainToCloud(tenantKey, {
      name: activeBundle.tenant.name,
      positioning: activeBundle.brain.positioning,
      summary: activeBundle.brain.summary,
      pricingRules: activeBundle.brain.quoteHandoffRedline.aiQuotableRange,
      tone: activeBundle.brain.brandVoice.tone,
      forbiddenWords: activeBundle.brain.brandVoice.forbiddenWords,
      complianceLevel: activeBundle.tenant.complianceLevel,
      routingConfig,
      killSwitch,
    });
    setSavingRouting(false);
    setRoutingSaveResult(
      result.ok
        ? { ok: true, message: '分流規則與安全暫停狀態已寫入 Supabase 雲端。' }
        : result,
    );
    if (result.ok) {
      await syncFromSupabase();
    }
  };

  const handleSaveUnitEconomics = async (ue: UnitEconomics) => {
    setSavingUnitEconomics(true);
    setUnitEconomicsSaveResult(null);

    if (!supabaseClient) {
      setStore(dataAdapter.updateTenantUnitEconomics(activeBundle.tenant.id, ue));
      setSavingUnitEconomics(false);
      setUnitEconomicsSaveResult({
        ok: true,
        message: '已更新本機 DEMO 單位經濟參數，戰報保本門檻已同步。',
      });
      return;
    }

    const tenantKey = activeBundle.tenant.tenantKey ?? activeBundle.tenant.id;
    const result = await supabaseClient.saveTenantUnitEconomics(tenantKey, ue);
    setSavingUnitEconomics(false);
    setUnitEconomicsSaveResult(result);
    if (result.ok) {
      await syncFromSupabase();
    }
  };

  const handleSaveAdSnapshot = async (
    snapshot: Omit<AdPerformanceSnapshot, 'id' | 'tenantKey' | 'createdAt'>,
  ): Promise<LiveDispatchResult> => {
    if (!supabaseClient) {
      const res = dataAdapter.addAdSnapshot(activeBundle.tenant.id, snapshot);
      if (!res.ok) {
        return { ok: false, message: res.error ?? '快照儲存失敗，請確認檔案未重複。' };
      }
      setStore(res.state);
      return {
        ok: true,
        message: '已將清洗後的 CSV 指標快照存入本機 DEMO（僅存彙總與活動指標）。',
      };
    }

    const tenantKey = activeBundle.tenant.tenantKey ?? activeBundle.tenant.id;
    const result = await supabaseClient.insertAdPerformanceSnapshot(
      tenantKey,
      snapshot,
      authSession?.userId ?? null,
    );
    if (result.ok) {
      await syncFromSupabase();
    }
    return result;
  };

  const handleUpdateLeadDeal = async (
    leadId: string,
    patch: LiveLeadDealPatch,
  ): Promise<LiveDispatchResult> => {
    if (!supabaseClient) {
      setStore(dataAdapter.updateLead(activeBundle.tenant.id, leadId, patch));
      return { ok: true, message: '已更新本機 DEMO 成交狀態與金額。' };
    }
    const result = await supabaseClient.updateLeadDeal(leadId, patch);
    if (result.ok) {
      await syncFromSupabase();
    }
    return result;
  };

  const handleApplyIndustryTemplate = async (template: IndustryTemplate) => {
    setSavingTemplate(true);
    setTemplateSaveResult(null);
    if (!supabaseClient) {
      setStore(
        dataAdapter.applyIndustryTemplate(activeBundle.tenant.id, {
          industryKey: template.key,
          industry: template.label,
          complianceLevel: template.complianceLevel,
          forbiddenWords: [...template.forbiddenWords],
          suggestedGrossMarginPct: template.suggestedGrossMarginPct,
          suggestedSalesCycleDays: template.suggestedSalesCycleDays,
        }),
      );
      setSavingTemplate(false);
      setTemplateSaveResult({
        ok: true,
        message: `已套用「${template.label}」參考模板至本機 DEMO（未改動既有客單價）。`,
      });
      return;
    }

    const tenantKey = activeBundle.tenant.tenantKey ?? activeBundle.tenant.id;
    const existingUe = activeBundle.tenant.unitEconomics;
    const res = await supabaseClient.saveTenantIndustryKey(tenantKey, template.key, {
      industry: template.label,
      complianceLevel: template.complianceLevel,
      unitEconomics:
        existingUe && existingUe.avgOrderValue > 0
          ? undefined
          : {
              avgOrderValue: existingUe?.avgOrderValue ?? 0,
              grossMarginPct: template.suggestedGrossMarginPct,
              salesCycleDays: template.suggestedSalesCycleDays,
              currency: existingUe?.currency ?? 'TWD',
            },
    });
    setSavingTemplate(false);
    setTemplateSaveResult(res);
    if (res.ok) {
      await syncFromSupabase();
    }
  };

  const handleSaveAuditChecks = async (
    nextChecks: AuditChecksMap,
  ): Promise<LiveDispatchResult> => {
    setSavingAudit(true);
    if (!supabaseClient) {
      setStore(dataAdapter.saveAuditChecks(activeBundle.tenant.id, nextChecks));
      setSavingAudit(false);
      return {
        ok: true,
        message: '已於本機 DEMO 儲存最新體檢草稿與查核依據。',
      };
    }
    const tenantKey = activeBundle.tenant.tenantKey ?? activeBundle.tenant.id;
    const res = await supabaseClient.saveAuditChecks(tenantKey, nextChecks);
    setSavingAudit(false);
    if (res.ok) {
      await syncFromSupabase();
    }
    return res;
  };

  const handleCreateAuditSnapshot = async (
    snapshot: Omit<AuditSnapshot, 'id' | 'tenantKey' | 'createdAt'>,
  ): Promise<LiveDispatchResult> => {
    if (!supabaseClient) {
      setStore(dataAdapter.addAuditSnapshot(activeBundle.tenant.id, snapshot));
      return {
        ok: true,
        message: '已建立本機 DEMO 體檢快照（可於下方歷史列表比對）。',
      };
    }
    const tenantKey = activeBundle.tenant.tenantKey ?? activeBundle.tenant.id;
    const res = await supabaseClient.createAuditSnapshot(
      tenantKey,
      snapshot,
      authSession?.userId ?? null,
    );
    if (res.ok) {
      await syncFromSupabase();
    }
    return res;
  };

  const handleSaveBrandKit = async (
    kit: BrandKit,
  ): Promise<LiveDispatchResult> => {
    setSavingBrandKit(true);
    if (!supabaseClient) {
      setStore(dataAdapter.saveBrandKit(activeBundle.tenant.id, kit));
      setSavingBrandKit(false);
      return {
        ok: true,
        message: '已儲存品牌視覺與語氣設定至本機 DEMO（僅套用於對外交付物）。',
      };
    }
    const tenantKey = activeBundle.tenant.tenantKey ?? activeBundle.tenant.id;
    const res = await supabaseClient.saveBrandKit(tenantKey, kit);
    setSavingBrandKit(false);
    if (res.ok) {
      await syncFromSupabase();
    }
    return res;
  };

  const handleSaveBrandLogo = async (
    asset: BrandLogoAsset,
  ): Promise<LiveDispatchResult> => {
    if (!supabaseClient) {
      setStore(dataAdapter.saveBrandLogo(activeBundle.tenant.id, asset));
      return {
        ok: true,
        message: '已將壓縮後 Logo 儲存於本機 DEMO。',
      };
    }
    const tenantKey = activeBundle.tenant.tenantKey ?? activeBundle.tenant.id;
    const res = await supabaseClient.saveBrandLogo(tenantKey, asset);
    if (res.ok) {
      setStore((prev) => {
        const cur = prev.tenants[activeBundle.tenant.id];
        if (!cur) return prev;
        return {
          ...prev,
          tenants: {
            ...prev.tenants,
            [activeBundle.tenant.id]: {
              ...cur,
              tenant: { ...cur.tenant, brandLogo: asset },
            },
          },
        };
      });
    }
    return res;
  };

  const handleDeleteBrandLogo = async (): Promise<LiveDispatchResult> => {
    if (!supabaseClient) {
      setStore(dataAdapter.saveBrandLogo(activeBundle.tenant.id, null));
      return { ok: true, message: '已移除本機 DEMO 品牌 Logo。' };
    }
    const tenantKey = activeBundle.tenant.tenantKey ?? activeBundle.tenant.id;
    const res = await supabaseClient.deleteBrandLogo(tenantKey);
    if (res.ok) {
      setStore((prev) => {
        const cur = prev.tenants[activeBundle.tenant.id];
        if (!cur) return prev;
        return {
          ...prev,
          tenants: {
            ...prev.tenants,
            [activeBundle.tenant.id]: {
              ...cur,
              tenant: { ...cur.tenant, brandLogo: null },
            },
          },
        };
      });
    }
    return res;
  };

  // Lazy load active tenant logo from isolated tenant_brand_assets table in LIVE mode
  useEffect(() => {
    if (!supabaseClient) return;
    const tenantId = activeBundle.tenant.id;
    const tenantKey = activeBundle.tenant.tenantKey ?? tenantId;
    if (activeBundle.tenant.brandLogo !== undefined) return;
    let cancelled = false;
    void supabaseClient.fetchBrandLogo(tenantKey).then((logo) => {
      if (cancelled) return;
      setStore((prev) => {
        const cur = prev.tenants[tenantId];
        if (!cur) return prev;
        return {
          ...prev,
          tenants: {
            ...prev.tenants,
            [tenantId]: { ...cur, tenant: { ...cur.tenant, brandLogo: logo } },
          },
        };
      });
    });
    return () => {
      cancelled = true;
    };
  }, [supabaseClient, activeBundle.tenant.id, activeBundle.tenant.tenantKey, activeBundle.tenant.brandLogo]);

  const handleApplyParsedResult = (
    result: ParsedBrainResult,
    websiteOverride?: string,
  ) => {
    setStore(
      dataAdapter.applyBrainIngestion(
        activeBundle.tenant.id,
        {
          businessType: result.detectedBusinessType,
          complianceLevel: result.detectedComplianceLevel,
          complianceNote: result.complianceNote,
          ...(websiteOverride ? { website: websiteOverride } : {}),
        },
        result.brainPatch,
      ),
    );
  };

  const handleSendGeoToApproval = (scenario: GeoPromptScenario) => {
    const taskPayload = buildGeoDraftApprovalTask({
      tenant: activeBundle.tenant,
      brain: activeBundle.brain,
      scenario,
    });
    const { state } = dataAdapter.addApprovalTask(activeBundle.tenant.id, taskPayload);
    setStore(state);
  };

  // Pillar 1: Command Center handlers
  const handleSimulateIncomingLead = (
    lead: Omit<LeadItem, 'id' | 'tenantId' | 'createdAt'>,
    approval: Omit<ApprovalTask, 'id' | 'tenantId' | 'leadId' | 'createdAt'>,
  ) => {
    const result = dataAdapter.addSimulatedLeadAndApproval(
      activeBundle.tenant.id,
      lead,
      approval,
    );
    setStore(result.state);
    return { leadId: result.leadId, approvalId: result.approvalId };
  };

  const handleUpdateLead = (leadId: string, patch: Partial<LeadItem>) => {
    setStore(dataAdapter.updateLead(activeBundle.tenant.id, leadId, patch));
  };

  const handleUpdateApproval = (approvalId: string, patch: Partial<ApprovalTask>) => {
    if (supabaseClient) {
      setStore((prev) => {
        const current = prev.tenants[activeBundle.tenant.id];
        if (!current) return prev;
        return {
          ...prev,
          tenants: {
            ...prev.tenants,
            [activeBundle.tenant.id]: {
              ...current,
              approvals: current.approvals.map((item) =>
                item.id === approvalId ? { ...item, ...patch } : item,
              ),
            },
          },
        };
      });
      if (patch.status && patch.status !== 'approved') {
        void supabaseClient
          .patchApprovalRow(approvalId, { status: patch.status })
          .then((res) => {
            setDispatchNotice({
              type: res.ok ? 'success' : 'error',
              text: res.message,
            });
          });
      }
      return;
    }
    setStore(dataAdapter.updateApprovalTask(activeBundle.tenant.id, approvalId, patch));
  };

  const handleApproveTaskAsync = async (task: ApprovalTask) => {
    setDispatchNotice(null);
    if (!supabaseClient) {
      setStore(
        dataAdapter.updateApprovalTask(activeBundle.tenant.id, task.id, {
          status: 'approved',
          sentAt: new Date().toISOString(),
        }),
      );
      return;
    }

    setDispatchingTaskId(task.id);
    const result = await supabaseClient.approveAndDispatchViaMake({
      tenantKey: activeBundle.tenant.tenantKey ?? activeBundle.tenant.id,
      task,
      approvedText: task.content,
    });
    setDispatchingTaskId(null);

    setDispatchNotice({
      type: result.ok ? 'success' : 'error',
      text: result.message,
    });

    if (result.ok) {
      await syncFromSupabase();
    }
  };

  // Pillar 2: Ad Arsenal handlers
  const handleSaveAdCampaign = async (
    item: Omit<AdCampaignItem, 'id' | 'tenantKey' | 'createdAt'>,
  ): Promise<LiveDispatchResult> => {
    if (!supabaseClient) {
      setStore(dataAdapter.addAdCampaign(activeBundle.tenant.id, item));
      return { ok: true, message: '已收藏至本機 DEMO 彈藥庫。' };
    }
    const tenantKey = activeBundle.tenant.tenantKey ?? activeBundle.tenant.id;
    const res = await supabaseClient.saveAdCampaignToCloud(tenantKey, item);
    if (res.ok) {
      await syncFromSupabase();
    }
    return res;
  };

  const handleDeleteAdCampaign = async (
    campaignId: string,
  ): Promise<LiveDispatchResult> => {
    if (!supabaseClient) {
      setStore(dataAdapter.deleteAdCampaign(activeBundle.tenant.id, campaignId));
      return { ok: true, message: '已從本機 DEMO 彈藥庫移除。' };
    }
    const res = await supabaseClient.deleteAdCampaignFromCloud(campaignId);
    if (res.ok) {
      await syncFromSupabase();
    }
    return res;
  };

  const handleLoadLifecycleConfig = useCallback(
    async (
      tenantKey: string,
    ): Promise<{ ok: boolean; config: LifecycleConfig | null; error?: string }> => {
      if (!supabaseClient) {
        return {
          ok: true,
          config: dataAdapter.fetchLifecycleConfig(tenantKey),
        };
      }
      return supabaseClient.fetchLifecycleConfig(tenantKey);
    },
    [supabaseClient],
  );

  const handleSaveLifecycleConfig = useCallback(
    async (config: LifecycleConfig): Promise<LiveDispatchResult> => {
      if (!supabaseClient) {
        dataAdapter.saveLifecycleConfig(config);
        return {
          ok: true,
          message: `已於本機 DEMO 保存「${config.tenantKey}」的培育與分眾藍圖。`,
        };
      }
      return supabaseClient.saveLifecycleConfig(config);
    },
    [supabaseClient],
  );

  const handleLoadTrackingConfig = useCallback(
    async (
      tenantKey: string,
    ): Promise<{ ok: boolean; config: TrackingConfig | null; error?: string }> => {
      if (!supabaseClient) {
        return {
          ok: true,
          config: dataAdapter.fetchTrackingConfig(tenantKey),
        };
      }
      return supabaseClient.fetchTrackingConfig(tenantKey);
    },
    [supabaseClient],
  );

  const handleSaveTrackingConfig = useCallback(
    async (config: TrackingConfig): Promise<LiveDispatchResult> => {
      if (!supabaseClient) {
        dataAdapter.saveTrackingConfig(config);
        return {
          ok: true,
          message: `已於本機 DEMO 保存「${config.tenantKey}」的公開代碼與追蹤健檢進度。`,
        };
      }
      return supabaseClient.saveTrackingConfig(config);
    },
    [supabaseClient],
  );

  const handleLoadWave6aStatus = useCallback(
    async (tenantKey: string) => {
      if (!supabaseClient) {
        return {
          attrSchemaReady: true,
          attrRecords: {},
          tagsSchemaReady: true,
          tags: [],
        };
      }
      const [attrRes, tagsRes] = await Promise.all([
        supabaseClient.fetchLeadAttributionSafe(tenantKey),
        supabaseClient.fetchLeadTopicTagsSafe(tenantKey),
      ]);
      return {
        attrSchemaReady: attrRes.schemaReady,
        attrRecords: attrRes.records,
        tagsSchemaReady: tagsRes.schemaReady,
        tags: tagsRes.tags,
      };
    },
    [supabaseClient],
  );

  const handleAddTopicTag = useCallback(
    async (input: {
      tenantKey: string;
      leadId: string;
      topicSlug: string;
      topicLabel: string;
    }): Promise<LiveDispatchResult> => {
      if (!supabaseClient) {
        return { ok: false, message: '目前為 DEMO 模式。' };
      }
      return supabaseClient.addLeadTopicTagSafe(input);
    },
    [supabaseClient],
  );

  const handleDeleteTopicTag = useCallback(
    async (tagId: string): Promise<LiveDispatchResult> => {
      if (!supabaseClient) {
        return { ok: false, message: '目前為 DEMO 模式。' };
      }
      return supabaseClient.deleteLeadTopicTagSafe(tagId);
    },
    [supabaseClient],
  );

  // Pillar 4: Agency Admin Wizard handler
  const handleCreateTenant = async (
    payload: CreateTenantWizardPayload,
  ): Promise<LiveDispatchResult> => {
    if (!supabaseClient) {
      setStore(dataAdapter.createDemoTenant(payload));
      return {
        ok: true,
        message: `已於 DEMO 模式建立「${payload.name}」（${payload.tenantKey}）。`,
      };
    }
    const res = await supabaseClient.createNewTenantInCloud(payload);
    if (res.ok) {
      await syncFromSupabase();
    }
    return res;
  };

  const renderActiveView = () => {
    switch (activeTab) {
      case 'brain':
        return (
          <CompanyBrainView
            bundle={activeBundle}
            isLiveMode={isLiveMode}
            savingLiveBrain={savingLiveBrain}
            liveBrainSaveResult={liveBrainSaveResult}
            savingRouting={savingRouting}
            routingSaveResult={routingSaveResult}
            savingUnitEconomics={savingUnitEconomics}
            unitEconomicsSaveResult={unitEconomicsSaveResult}
            savingTemplate={savingTemplate}
            templateSaveResult={templateSaveResult}
            savingBrandKit={savingBrandKit}
            killSwitchActive={effectiveKillSwitch}
            onChangePhase={handleChangePhase}
            onUpdateBusinessType={handleUpdateBusinessType}
            onUpdateComplianceLevel={handleUpdateComplianceLevel}
            onUpdateBrain={handleUpdateBrain}
            onSaveLiveBrain={handleSaveLiveBrain}
            onSaveRouting={handleSaveRouting}
            onSaveUnitEconomics={handleSaveUnitEconomics}
            onApplyIndustryTemplate={handleApplyIndustryTemplate}
            onSaveBrandKit={handleSaveBrandKit}
            onSaveBrandLogo={handleSaveBrandLogo}
            onDeleteBrandLogo={handleDeleteBrandLogo}
            onApplyParsedResult={handleApplyParsedResult}
            onSendGeoToApproval={handleSendGeoToApproval}
            onNavigate={navigate}
          />
        );
      case 'command':
        return (
          <CommandCenterView
            bundle={activeBundle}
            dataMode={isLiveMode ? 'supabase' : 'mock'}
            killSwitchActive={effectiveKillSwitch}
            syncLoading={syncLoading}
            syncError={syncError}
            dispatchingTaskId={dispatchingTaskId}
            dispatchNotice={dispatchNotice}
            onRefreshLive={() => void syncFromSupabase()}
            onSimulateIncomingLead={handleSimulateIncomingLead}
            onUpdateLead={handleUpdateLead}
            onUpdateLeadDeal={handleUpdateLeadDeal}
            onUpdateApproval={handleUpdateApproval}
            onApproveTaskAsync={handleApproveTaskAsync}
            onLoadLifecycleConfig={handleLoadLifecycleConfig}
            onSaveLifecycleConfig={handleSaveLifecycleConfig}
            onLoadWave6aStatus={handleLoadWave6aStatus}
            onAddTopicTag={handleAddTopicTag}
            onDeleteTopicTag={handleDeleteTopicTag}
          />
        );
      case 'ads':
        return (
          <AdArsenalView
            bundle={activeBundle}
            isLiveMode={isLiveMode}
            onInvokeEdgeFunction={
              supabaseClient
                ? (fn, body) => supabaseClient.invokeFunction(fn, body)
                : undefined
            }
            onSaveCampaign={handleSaveAdCampaign}
            onDeleteCampaign={handleDeleteAdCampaign}
          />
        );
      case 'reports':
        return (
          <RealReportView
            bundle={activeBundle}
            isLiveMode={isLiveMode}
            syncLoading={syncLoading}
            savingAudit={savingAudit}
            onRefreshLive={() => void syncFromSupabase()}
            onSaveAdSnapshot={handleSaveAdSnapshot}
            onSaveAuditChecks={handleSaveAuditChecks}
            onCreateAuditSnapshot={handleCreateAuditSnapshot}
            onLoadTrackingConfig={handleLoadTrackingConfig}
            onSaveTrackingConfig={handleSaveTrackingConfig}
          />
        );
      case 'admin':
        return isAdmin ? (
          <AgencyAdminView
            tenants={tenants}
            activeTenantId={activeBundle.tenant.id}
            adminEmail={authSession?.email ?? ''}
            isLiveMode={isLiveMode}
            onSelectTenantAndOpen={handleSelectTenant}
            onNavigate={navigate}
            onCreateTenant={handleCreateTenant}
          />
        ) : null;
    }
  };

  return (
    <div
      className={`flex min-h-[100dvh] flex-col bg-surface-1 text-ink ${
        effectiveKillSwitch ? 'border border-semantic-error' : ''
      }`}
    >
      <TopStatusBar
        tenants={tenants}
        activeTenant={activeBundle.tenant}
        isLiveMode={isLiveMode}
        isAdmin={isAdmin}
        activeTab={activeTab}
        userEmail={authSession?.email ?? null}
        killSwitchActive={effectiveKillSwitch}
        onSelectTenant={(id) => handleSelectTenant(id)}
        onNavigate={navigate}
        onOpenManual={() => setManualOpen(true)}
        onOpenLogin={() => setLoginDialogOpen(true)}
        onSignOut={() => void handleSignOut()}
      />

      {/* Mobile Compact Mode Strip (< md) with Dual View Switch */}
      <div className="no-print flex items-center justify-between gap-2 border-b border-hairline bg-surface-1 px-3 py-1.5 text-[11px] md:hidden">
        <span
          className={`inline-flex min-w-0 items-center gap-1.5 truncate font-medium mono-metric ${
            isLiveMode ? 'text-semantic-success' : 'text-ink-muted'
          }`}
        >
          <span
            className={`h-1.5 w-1.5 shrink-0 rounded-full ${
              isLiveMode ? 'bg-semantic-success' : 'bg-ink-subtle'
            }`}
          />
          <span className="truncate">
            {isLiveMode ? 'LIVE 真實營運' : 'DEMO 展示模式'}
          </span>
        </span>
        <div
          role="group"
          aria-label="行動版檢視模式切換"
          className="relative inline-grid h-[30px] w-[144px] shrink-0 grid-cols-2 items-center rounded-sm border border-hairline bg-surface-2 p-0.5"
        >
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute bottom-0.5 left-0.5 top-0.5 w-[calc(50%-2px)] rounded-xs bg-[#171717] transition-transform duration-150 ease-out motion-reduce:transition-opacity ${
              viewMode === 'expert' ? 'translate-x-full' : 'translate-x-0'
            }`}
          />
          <button
            type="button"
            aria-pressed={viewMode === 'boss'}
            aria-label="老闆極簡：只看白話結論與關鍵動作"
            onClick={() => setViewMode('boss')}
            className={`relative z-10 h-full whitespace-nowrap rounded-xs px-2 text-[11px] font-medium active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-1 ${
              viewMode === 'boss' ? 'text-canvas' : 'text-[#52525B]'
            }`}
          >
            老闆極簡
          </button>
          <button
            type="button"
            aria-pressed={viewMode === 'expert'}
            aria-label="專家稽核：展開技術代碼、來源浮水印與查核明細"
            onClick={() => setViewMode('expert')}
            className={`relative z-10 h-full whitespace-nowrap rounded-xs px-2 text-[11px] font-medium active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-1 ${
              viewMode === 'expert' ? 'text-canvas' : 'text-[#52525B]'
            }`}
          >
            專家稽核
          </button>
        </div>
      </div>

      {/* Expert Audit Active Mode Indicator Bar */}
      {viewMode === 'expert' && (
        <div
          role="status"
          className="no-print flex flex-wrap items-center justify-between gap-2 border-b border-hairline-strong bg-[#171717] px-3 py-1.5 text-[11px] text-canvas sm:px-4"
        >
          <span className="mono-metric min-w-0 truncate">
            專家稽核模式已啟用｜已展開技術代碼、資料來源浮水印、原始 ID 與查核明細
          </span>
          <button
            type="button"
            onClick={() => setViewMode('boss')}
            className="shrink-0 whitespace-nowrap rounded-xs border border-canvas/30 bg-transparent px-2 py-0.5 text-[11px] font-medium text-canvas transition-colors hover:bg-canvas hover:text-[#171717] active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-canvas"
          >
            切回老闆極簡
          </button>
        </div>
      )}

      {/* Collapsible 4-Step Guide Bar */}
      <OnboardingGuideBar
        activeTab={activeTab}
        collapsed={guideCollapsed}
        onToggleCollapse={handleToggleGuideCollapsed}
        onNavigate={navigate}
      />

      {/* Explicit Kill Switch Banner (controlled via 0. 企業大腦 安全開關) */}
      {effectiveKillSwitch && (
        <div
          role="alert"
          className="no-print flex flex-wrap items-center justify-between gap-3 border-b border-semantic-error-border bg-semantic-error-bg px-4 py-3 text-[13px] text-semantic-error"
        >
          <div className="flex min-w-0 items-center gap-2 font-medium">
            <AlertOctagon className="h-4 w-4 shrink-0" />
            <span>
              全系統已緊急煞車，所有對外發送已暫停（請至「0. 企業大腦」關閉緊急暫停開關即可恢復）。
            </span>
          </div>
          <button
            type="button"
            onClick={() => navigate('brain')}
            className="min-h-[34px] shrink-0 rounded-sm border border-semantic-error-border bg-canvas px-3 text-[12px] font-semibold text-semantic-error hover:bg-semantic-error hover:text-canvas"
          >
            前往企業大腦解除
          </button>
        </div>
      )}

      {/* Main Shell: Collapsible Left Sidebar + Active Pillar View */}
      <div className="flex min-h-0 flex-1">
        <SidebarNav
          activeTab={activeTab}
          isLiveMode={isLiveMode}
          isAdmin={isAdmin}
          collapsed={sidebarCollapsed}
          pendingApprovalsCount={pendingApprovalsCount}
          resetFeedback={resetFeedback}
          onNavigate={navigate}
          onToggleCollapse={() => setSidebarCollapsed((prev) => !prev)}
          onResetDemoData={handleResetOrSync}
        />

        <main className="min-w-0 flex-1 overflow-y-auto px-4 py-5 pb-24 sm:px-6 md:pb-6">
          {renderActiveView()}
        </main>
      </div>

      <MobileBottomNav
        activeTab={activeTab}
        pendingApprovalsCount={pendingApprovalsCount}
        onNavigate={navigate}
      />

      <AuthLoginDialog
        open={loginDialogOpen}
        canAuthenticate={supabaseConfig.canAuthenticate}
        configError={supabaseConfig.configError}
        onSuccess={handleLoginSuccess}
        onClose={() => setLoginDialogOpen(false)}
      />

      <ManualDrawer
        open={manualOpen}
        isAdmin={isAdmin}
        onClose={() => setManualOpen(false)}
        onNavigate={navigate}
      />
    </div>
  );
}

export default App;
