import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertOctagon } from 'lucide-react';
import { AgentsRosterView } from './components/agents/AgentsRosterView';
import { CompanyBrainView } from './components/brain/CompanyBrainView';
import { CommandCenterView } from './components/command/CommandCenterView';
import { IntegrationsView } from './components/integrations/IntegrationsView';
import { KillSwitchDialog } from './components/KillSwitchDialog';
import { ManualDrawer } from './components/ManualDrawer';
import { MobileBottomNav, MobileRouteStrip } from './components/MobileBottomNav';
import { OnboardingGuideBar } from './components/OnboardingGuideBar';
import { CeoReportView } from './components/reports/CeoReportView';
import { SidebarNav } from './components/SidebarNav';
import { ComplianceToolsView } from './components/tools/ComplianceToolsView';
import { TopStatusBar } from './components/TopStatusBar';
import { useHashRoute } from './hooks/useHashRoute';
import { dataAdapter } from './services/dataAdapter';
import {
  getSupabaseRuntimeConfig,
  SupabaseLiveClient,
} from './services/supabaseAdapter';
import type {
  AgentMode,
  ApprovalTask,
  BusinessType,
  CompanyBrain,
  ComplianceLevel,
  GeoOpportunityQuery,
  GeoPromptScenario,
  GrowthPhase,
  IntegrationPreview,
  LeadItem,
  RouteTabId,
  SalesPilotStoreState,
  ViewPerspective,
} from './types/salespilot';
import { buildGeoDraftApprovalTask, type ParsedBrainResult } from './utils/brainParser';
import { formatNtd, formatNumber } from './utils/format';

const VIEW_MODE_KEY = 'salespilot_os_view_mode_v1';
const GUIDE_COLLAPSED_KEY = 'salespilot_os_guide_collapsed_v1';
const BOSS_ALLOWED_TABS: readonly RouteTabId[] = ['brain', 'command', 'reports'] as const;

export function App() {
  const { activeTab, navigate } = useHashRoute();
  const supabaseConfig = useMemo(() => getSupabaseRuntimeConfig(), []);
  const supabaseClient = useMemo(
    () => (supabaseConfig.enabled ? new SupabaseLiveClient(supabaseConfig) : null),
    [supabaseConfig],
  );
  const activeDataMode: 'mock' | 'supabase' = supabaseClient ? 'supabase' : 'mock';

  const [store, setStore] = useState<SalesPilotStoreState>(() => dataAdapter.getState());
  const [viewMode, setViewMode] = useState<ViewPerspective>(() => {
    if (typeof window === 'undefined') return 'boss';
    const saved = window.localStorage.getItem(VIEW_MODE_KEY);
    return saved === 'agency' ? 'agency' : 'boss';
  });
  const [guideCollapsed, setGuideCollapsed] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.localStorage.getItem(GUIDE_COLLAPSED_KEY) === 'true';
  });
  const [manualOpen, setManualOpen] = useState(false);

  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.innerWidth >= 768 && window.innerWidth < 1280;
  });
  const [killDialogOpen, setKillDialogOpen] = useState(false);
  const [resetFeedback, setResetFeedback] = useState<string | null>(null);

  // Phase 2A Supabase live state
  const [syncLoading, setSyncLoading] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(supabaseConfig.configError);
  const [dispatchingTaskId, setDispatchingTaskId] = useState<string | null>(null);
  const [dispatchNotice, setDispatchNotice] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const syncFromSupabase = useCallback(async () => {
    if (!supabaseClient) return;
    setSyncLoading(true);
    setSyncError(null);
    try {
      const liveState = await supabaseClient.loadWorkspaceState();
      setStore((prev) => ({
        ...liveState,
        globalKillSwitch: prev.globalKillSwitch,
        killSwitchTriggeredAt: prev.killSwitchTriggeredAt,
      }));
    } catch (err) {
      setSyncError(
        err instanceof Error
          ? err.message
          : '讀取 Supabase 雲端資料失敗，目前顯示本機安全退路資料。',
      );
    } finally {
      setSyncLoading(false);
    }
  }, [supabaseClient]);

  useEffect(() => {
    if (supabaseClient) {
      void syncFromSupabase();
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

  const handleChangeViewMode = (mode: ViewPerspective) => {
    setViewMode(mode);
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(VIEW_MODE_KEY, mode);
    }
    if (mode === 'boss' && !BOSS_ALLOWED_TABS.includes(activeTab)) {
      navigate('command');
    }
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

  const handleSelectTenant = (tenantId: string) => {
    setDispatchNotice(null);
    if (supabaseClient) {
      setStore((prev) => ({ ...prev, activeTenantId: tenantId }));
      return;
    }
    setStore(dataAdapter.setActiveTenant(tenantId));
  };

  const handleConfirmKillSwitch = () => {
    if (supabaseClient) {
      setStore((prev) => ({
        ...prev,
        globalKillSwitch: !prev.globalKillSwitch,
        killSwitchTriggeredAt: !prev.globalKillSwitch
          ? new Date().toISOString().slice(0, 19).replace('T', ' ')
          : null,
      }));
      setKillDialogOpen(false);
      return;
    }
    setStore(dataAdapter.setGlobalKillSwitch(!store.globalKillSwitch));
    setKillDialogOpen(false);
  };

  const handleResetDemoData = () => {
    if (supabaseClient) {
      void syncFromSupabase();
      setResetFeedback('已重新向 Supabase 同步最新資料');
      return;
    }
    setStore(dataAdapter.resetDemoData());
    setResetFeedback('已還原 3 家台灣企業預設範例資料');
  };

  // Layer 0: Company Brain handlers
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
    setStore(dataAdapter.updateCompanyBrain(activeBundle.tenant.id, patch));
  };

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

  // Tab 1: Command Center handlers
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

  // Tab 2: AI Agents handlers
  const handleToggleAgent = (agentId: string, enabled: boolean) => {
    setStore(dataAdapter.toggleAgent(activeBundle.tenant.id, agentId, enabled));
  };

  const handleSetAgentMode = (agentId: string, mode: AgentMode) => {
    setStore(dataAdapter.setAgentMode(activeBundle.tenant.id, agentId, mode));
  };

  const handleUpdateLinePushUsed = (pushUsed: number) => {
    setStore(dataAdapter.updateLineQuotaPushUsed(activeBundle.tenant.id, pushUsed));
  };

  // Tab 4: CEO Report GEO Query -> Approval Queue
  const handleSendGeoQueryToApproval = (item: GeoOpportunityQuery) => {
    const scenario: GeoPromptScenario = {
      id: `gsc-${item.id}`,
      category: item.track === 'official_site' ? 'informational' : 'recommendation',
      query: item.query,
      targetDirectAnswer: item.recommendedAction,
    };
    handleSendGeoToApproval(scenario);
  };

  // Tab 5: Integrations BYOK handler
  const handleUpdateIntegrations = (patch: Partial<IntegrationPreview>) => {
    setStore(dataAdapter.updateTenantIntegrations(activeBundle.tenant.id, patch));
  };

  const renderActiveView = () => {
    switch (activeTab) {
      case 'brain':
        return (
          <CompanyBrainView
            bundle={activeBundle}
            killSwitchActive={store.globalKillSwitch}
            onChangePhase={handleChangePhase}
            onUpdateBusinessType={handleUpdateBusinessType}
            onUpdateComplianceLevel={handleUpdateComplianceLevel}
            onUpdateBrain={handleUpdateBrain}
            onApplyParsedResult={handleApplyParsedResult}
            onSendGeoToApproval={handleSendGeoToApproval}
            onNavigate={navigate}
          />
        );
      case 'command':
        return (
          <CommandCenterView
            bundle={activeBundle}
            dataMode={activeDataMode}
            killSwitchActive={store.globalKillSwitch}
            syncLoading={syncLoading}
            syncError={syncError}
            dispatchingTaskId={dispatchingTaskId}
            dispatchNotice={dispatchNotice}
            onRefreshLive={() => void syncFromSupabase()}
            onSimulateIncomingLead={handleSimulateIncomingLead}
            onUpdateLead={handleUpdateLead}
            onUpdateApproval={handleUpdateApproval}
            onApproveTaskAsync={handleApproveTaskAsync}
          />
        );
      case 'agents':
        return (
          <AgentsRosterView
            bundle={activeBundle}
            killSwitchActive={store.globalKillSwitch}
            onToggleAgent={handleToggleAgent}
            onSetAgentMode={handleSetAgentMode}
            onUpdateLinePushUsed={handleUpdateLinePushUsed}
          />
        );
      case 'tools':
        return <ComplianceToolsView bundle={activeBundle} />;
      case 'reports':
        return (
          <CeoReportView
            bundle={activeBundle}
            onSendGeoQueryToApproval={handleSendGeoQueryToApproval}
          />
        );
      case 'architecture':
        return (
          <IntegrationsView
            bundle={activeBundle}
            dataMode={activeDataMode}
            onUpdateIntegrations={handleUpdateIntegrations}
          />
        );
    }
  };

  return (
    <div
      className={`flex min-h-screen flex-col bg-surface-1 text-ink ${
        store.globalKillSwitch ? 'ring-4 ring-inset ring-semantic-error' : ''
      }`}
    >
      <TopStatusBar
        tenants={tenants}
        activeTenant={activeBundle.tenant}
        report={activeBundle.report}
        killSwitchActive={store.globalKillSwitch}
        viewMode={viewMode}
        onSelectTenant={handleSelectTenant}
        onChangeViewMode={handleChangeViewMode}
        onOpenManual={() => setManualOpen(true)}
        onRequestToggleKillSwitch={() => setKillDialogOpen(true)}
      />

      {/* Phase 1.5: Collapsible 3-Step Quick-Start Guide Bar */}
      <OnboardingGuideBar
        activeTab={activeTab}
        collapsed={guideCollapsed}
        onToggleCollapse={handleToggleGuideCollapsed}
        onNavigate={navigate}
      />

      {/* Global Kill Switch Alert Banner */}
      {store.globalKillSwitch && (
        <div
          role="alert"
          className="no-print flex flex-wrap items-center justify-between gap-2.5 border-b border-semantic-error-border bg-semantic-error-bg px-3 py-2.5 text-[13px] text-semantic-error sm:px-4"
        >
          <div className="flex min-w-0 items-start gap-2 font-medium sm:items-center">
            <AlertOctagon className="mt-0.5 h-4 w-4 shrink-0 sm:mt-0" />
            <span>
              全系統已緊急煞車，所有對外發送已暫停（A01–A05 LINE 回覆、Email 培育與新進線模擬均已鎖定）。
            </span>
            {store.killSwitchTriggeredAt && (
              <span className="mono-metric hidden text-[12px] lg:inline">
                （觸發時間：{store.killSwitchTriggeredAt}）
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() => setKillDialogOpen(true)}
            className="min-h-[44px] shrink-0 rounded-sm border border-semantic-error-border bg-canvas px-3 text-[12px] font-semibold text-semantic-error transition-colors hover:bg-semantic-error hover:text-canvas md:h-[30px] md:min-h-0"
          >
            確認解除煞車
          </button>
        </div>
      )}

      {/* Compact Financial Ticker on Tablet / Mobile (< xl) */}
      <div
        aria-label="行動版即時財務對帳條"
        className="no-print grid grid-cols-2 gap-px border-b border-hairline bg-hairline text-[12px] sm:grid-cols-4 xl:hidden"
      >
        <div className="flex items-center justify-between bg-canvas px-3 py-1.5">
          <span className="text-ink-muted">本月進線</span>
          <span className="mono-metric font-semibold text-ink">
            {formatNumber(activeBundle.report.monthlyLeads)}
          </span>
        </div>
        <div className="flex items-center justify-between bg-canvas px-3 py-1.5">
          <span className="text-ink-muted">約定會議</span>
          <span className="mono-metric font-semibold text-ink">
            {formatNumber(activeBundle.report.bookedMeetings)}
          </span>
        </div>
        <div className="flex items-center justify-between bg-canvas px-3 py-1.5">
          <span className="text-ink-muted">替代薪資</span>
          <span className="mono-metric font-semibold text-semantic-success">
            {formatNtd(activeBundle.report.replacedSalesSalaryNtd)}
          </span>
        </div>
        <div className="flex items-center justify-between bg-canvas px-3 py-1.5">
          <span className="text-ink-muted">LINE 省費</span>
          <span className="mono-metric font-semibold text-accent-action">
            {formatNtd(activeBundle.report.lineCostSavedNtd)}
          </span>
        </div>
      </div>

      {/* Mobile horizontal route strip */}
      <MobileRouteStrip
        activeTab={activeTab}
        viewMode={viewMode}
        onNavigate={navigate}
        onChangeViewMode={handleChangeViewMode}
      />

      {/* Main Shell: Collapsible Left Sidebar + Workspace */}
      <div className="flex min-h-0 flex-1">
        <SidebarNav
          activeTab={activeTab}
          viewMode={viewMode}
          collapsed={sidebarCollapsed}
          dataMode={activeDataMode}
          pendingApprovalsCount={pendingApprovalsCount}
          resetFeedback={resetFeedback}
          onNavigate={navigate}
          onChangeViewMode={handleChangeViewMode}
          onToggleCollapse={() => setSidebarCollapsed((prev) => !prev)}
          onResetDemoData={handleResetDemoData}
        />

        <main className="min-w-0 flex-1 overflow-y-auto px-4 py-5 pb-20 sm:px-6 md:pb-6">
          {renderActiveView()}
        </main>
      </div>

      <MobileBottomNav
        activeTab={activeTab}
        viewMode={viewMode}
        pendingApprovalsCount={pendingApprovalsCount}
        onNavigate={navigate}
        onOpenManual={() => setManualOpen(true)}
      />

      <ManualDrawer
        open={manualOpen}
        onClose={() => setManualOpen(false)}
        onNavigate={navigate}
      />

      <KillSwitchDialog
        open={killDialogOpen}
        isCurrentlyActive={store.globalKillSwitch}
        tenantName={activeBundle.tenant.name}
        onConfirm={handleConfirmKillSwitch}
        onCancel={() => setKillDialogOpen(false)}
      />
    </div>
  );
}

export default App;
