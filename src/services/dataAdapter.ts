import { createInitialMockState } from '../data/mockTenants';
import { computeReadinessScore } from '../utils/brainParser';
import {
  loadDemoLifecycleConfig,
  saveDemoLifecycleConfig,
} from './lifecycle';
import {
  loadDemoTrackingConfig,
  saveDemoTrackingConfig,
} from './trackingHealth';
import { DEFAULT_ROUTING_CONFIG } from './supabaseAdapter';
import type {
  AdCampaignItem,
  AdPerformanceSnapshot,
  AgentMode,
  ApprovalTask,
  AuditChecksMap,
  AuditSnapshot,
  BrandKit,
  BrandLogoAsset,
  CompanyBrain,
  ComplianceLevel,
  GrowthPhase,
  IndustryKey,
  IntegrationPreview,
  LeadItem,
  LifecycleConfig,
  RoutingConfig,
  SalesPilotStoreState,
  SeoProfile,
  Tenant,
  TenantWorkspaceBundle,
  TrackingConfig,
  UnitEconomics,
} from '../types/salespilot';

export type DataAdapterMode = 'mock' | 'supabase';

export interface SalesPilotDataAdapter {
  readonly mode: DataAdapterMode;
  getState(): SalesPilotStoreState;
  listTenants(): Tenant[];
  getActiveTenantBundle(): TenantWorkspaceBundle;
  setActiveTenant(tenantId: string): SalesPilotStoreState;
  setGlobalKillSwitch(active: boolean): SalesPilotStoreState;
  setTenantPhase(tenantId: string, phase: GrowthPhase): SalesPilotStoreState;
  updateTenantMeta(
    tenantId: string,
    patch: Partial<
      Pick<Tenant, 'businessType' | 'complianceLevel' | 'complianceNote' | 'website' | 'industry'>
    >,
  ): SalesPilotStoreState;
  updateCompanyBrain(
    tenantId: string,
    patch: Partial<CompanyBrain>,
  ): SalesPilotStoreState;
  applyBrainIngestion(
    tenantId: string,
    tenantPatch: Partial<
      Pick<Tenant, 'businessType' | 'complianceLevel' | 'complianceNote' | 'website'>
    >,
    brainPatch: Partial<CompanyBrain>,
  ): SalesPilotStoreState;
  addApprovalTask(
    tenantId: string,
    task: Omit<ApprovalTask, 'id' | 'tenantId' | 'createdAt'>,
  ): { state: SalesPilotStoreState; createdTask: ApprovalTask };
  addSimulatedLeadAndApproval(
    tenantId: string,
    lead: Omit<LeadItem, 'id' | 'tenantId' | 'createdAt'>,
    approval: Omit<ApprovalTask, 'id' | 'tenantId' | 'leadId' | 'createdAt'>,
  ): { state: SalesPilotStoreState; leadId: string; approvalId: string };
  updateLead(
    tenantId: string,
    leadId: string,
    patch: Partial<LeadItem>,
  ): SalesPilotStoreState;
  updateApprovalTask(
    tenantId: string,
    approvalId: string,
    patch: Partial<ApprovalTask>,
  ): SalesPilotStoreState;
  updateLineQuotaPushUsed(tenantId: string, pushUsed: number): SalesPilotStoreState;
  updateTenantIntegrations(
    tenantId: string,
    patch: Partial<IntegrationPreview>,
  ): SalesPilotStoreState;
  updateTenantRouting(
    tenantId: string,
    routingConfig: RoutingConfig,
    killSwitch?: boolean,
  ): SalesPilotStoreState;
  updateTenantUnitEconomics(
    tenantId: string,
    unitEconomics: UnitEconomics,
  ): SalesPilotStoreState;
  addAdSnapshot(
    tenantId: string,
    snapshot: Omit<AdPerformanceSnapshot, 'id' | 'tenantKey' | 'createdAt'>,
  ): { ok: boolean; error?: string; state: SalesPilotStoreState };
  saveAuditChecks(
    tenantId: string,
    auditChecks: AuditChecksMap,
  ): SalesPilotStoreState;
  addAuditSnapshot(
    tenantId: string,
    snapshot: Omit<AuditSnapshot, 'id' | 'tenantKey' | 'createdAt'>,
  ): SalesPilotStoreState;
  applyIndustryTemplate(
    tenantId: string,
    payload: {
      industryKey: IndustryKey;
      industry: string;
      complianceLevel: ComplianceLevel;
      forbiddenWords: string[];
      suggestedGrossMarginPct: number;
      suggestedSalesCycleDays: number;
    },
  ): SalesPilotStoreState;
  saveBrandKit(tenantId: string, brandKit: BrandKit): SalesPilotStoreState;
  saveSeoProfile(tenantId: string, seoProfile: SeoProfile): SalesPilotStoreState;
  saveBrandLogo(tenantId: string, asset: BrandLogoAsset | null): SalesPilotStoreState;
  fetchLifecycleConfig(tenantKey: string): LifecycleConfig;
  saveLifecycleConfig(config: LifecycleConfig): LifecycleConfig;
  fetchTrackingConfig(tenantKey: string): TrackingConfig;
  saveTrackingConfig(config: TrackingConfig): TrackingConfig;
  addAdCampaign(
    tenantId: string,
    item: Omit<AdCampaignItem, 'id' | 'tenantKey' | 'createdAt'>,
  ): SalesPilotStoreState;
  deleteAdCampaign(tenantId: string, campaignId: string): SalesPilotStoreState;
  createDemoTenant(payload: {
    name: string;
    tenantKey: string;
    industry: string;
    complianceLevel: ComplianceLevel;
    forbiddenWords: string[];
  }): SalesPilotStoreState;
  toggleAgent(tenantId: string, agentId: string, enabled: boolean): SalesPilotStoreState;
  setAgentMode(tenantId: string, agentId: string, mode: AgentMode): SalesPilotStoreState;
  updateApprovalStatus(
    tenantId: string,
    approvalId: string,
    status: ApprovalTask['status'],
    updatedContent?: string,
  ): SalesPilotStoreState;
  resetDemoData(): SalesPilotStoreState;
}

const STORAGE_KEY = 'salespilot_os_mock_store_v2';

function deepClone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function formatNowTimestamp(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(
    now.getHours(),
  )}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
}

/**
 * Phase 1 本機沙盒 Adapter（NT$0 成本，支援 localStorage 自動存檔與一鍵重置）。
 * 所有頁面皆透過此介面讀寫，不得直接操作寫死陣列，以確保 Phase 2 切換至 Supabase 零重寫。
 */
export class MockAdapter implements SalesPilotDataAdapter {
  readonly mode: DataAdapterMode = 'mock';
  private state: SalesPilotStoreState;

  constructor() {
    this.state = this.loadFromStorage();
  }

  private loadFromStorage(): SalesPilotStoreState {
    if (typeof window === 'undefined') {
      return createInitialMockState();
    }

    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        const fresh = createInitialMockState();
        this.persist(fresh);
        return fresh;
      }

      const parsed = JSON.parse(raw) as Partial<SalesPilotStoreState>;
      if (
        !parsed ||
        typeof parsed !== 'object' ||
        !parsed.tenants ||
        typeof parsed.activeTenantId !== 'string' ||
        !parsed.tenants[parsed.activeTenantId]
      ) {
        const fresh = createInitialMockState();
        this.persist(fresh);
        return fresh;
      }

      return {
        activeTenantId: parsed.activeTenantId,
        globalKillSwitch: Boolean(parsed.globalKillSwitch),
        killSwitchTriggeredAt: parsed.killSwitchTriggeredAt ?? null,
        tenants: parsed.tenants,
      };
    } catch {
      const fresh = createInitialMockState();
      this.persist(fresh);
      return fresh;
    }
  }

  private persist(nextState: SalesPilotStoreState): void {
    this.state = nextState;
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(nextState));
      } catch {
        // Quota exceeded or restricted storage mode: keep in-memory state active
      }
    }
  }

  getState(): SalesPilotStoreState {
    return deepClone(this.state);
  }

  listTenants(): Tenant[] {
    return Object.values(this.state.tenants).map((bundle) => deepClone(bundle.tenant));
  }

  getActiveTenantBundle(): TenantWorkspaceBundle {
    const bundle =
      this.state.tenants[this.state.activeTenantId] ??
      Object.values(this.state.tenants)[0];
    return deepClone(bundle);
  }

  setActiveTenant(tenantId: string): SalesPilotStoreState {
    if (!this.state.tenants[tenantId]) {
      return this.getState();
    }
    const next: SalesPilotStoreState = {
      ...this.state,
      activeTenantId: tenantId,
    };
    this.persist(next);
    return deepClone(next);
  }

  setGlobalKillSwitch(active: boolean): SalesPilotStoreState {
    const next: SalesPilotStoreState = {
      ...this.state,
      globalKillSwitch: active,
      killSwitchTriggeredAt: active ? formatNowTimestamp() : null,
    };
    this.persist(next);
    return deepClone(next);
  }

  setTenantPhase(tenantId: string, phase: GrowthPhase): SalesPilotStoreState {
    const target = this.state.tenants[tenantId];
    if (!target) {
      return this.getState();
    }
    const next: SalesPilotStoreState = {
      ...this.state,
      tenants: {
        ...this.state.tenants,
        [tenantId]: {
          ...target,
          tenant: {
            ...target.tenant,
            phase,
          },
        },
      },
    };
    this.persist(next);
    return deepClone(next);
  }

  updateTenantMeta(
    tenantId: string,
    patch: Partial<
      Pick<Tenant, 'businessType' | 'complianceLevel' | 'complianceNote' | 'website' | 'industry'>
    >,
  ): SalesPilotStoreState {
    const target = this.state.tenants[tenantId];
    if (!target) {
      return this.getState();
    }
    const next: SalesPilotStoreState = {
      ...this.state,
      tenants: {
        ...this.state.tenants,
        [tenantId]: {
          ...target,
          tenant: {
            ...target.tenant,
            ...patch,
          },
        },
      },
    };
    this.persist(next);
    return deepClone(next);
  }

  updateCompanyBrain(
    tenantId: string,
    patch: Partial<CompanyBrain>,
  ): SalesPilotStoreState {
    const target = this.state.tenants[tenantId];
    if (!target) {
      return this.getState();
    }
    const mergedBrain: CompanyBrain = {
      ...target.brain,
      ...patch,
      lastUpdatedAt: formatNowTimestamp().slice(0, 16),
    };
    const nextReadiness =
      typeof patch.readinessScore === 'number'
        ? patch.readinessScore
        : computeReadinessScore(mergedBrain);

    const next: SalesPilotStoreState = {
      ...this.state,
      tenants: {
        ...this.state.tenants,
        [tenantId]: {
          ...target,
          brain: {
            ...mergedBrain,
            readinessScore: nextReadiness,
          },
        },
      },
    };
    this.persist(next);
    return deepClone(next);
  }

  applyBrainIngestion(
    tenantId: string,
    tenantPatch: Partial<
      Pick<Tenant, 'businessType' | 'complianceLevel' | 'complianceNote' | 'website'>
    >,
    brainPatch: Partial<CompanyBrain>,
  ): SalesPilotStoreState {
    const target = this.state.tenants[tenantId];
    if (!target) {
      return this.getState();
    }
    const mergedBrain: CompanyBrain = {
      ...target.brain,
      ...brainPatch,
      lastUpdatedAt: formatNowTimestamp().slice(0, 16),
    };
    const nextReadiness =
      typeof brainPatch.readinessScore === 'number'
        ? brainPatch.readinessScore
        : computeReadinessScore(mergedBrain);

    const next: SalesPilotStoreState = {
      ...this.state,
      tenants: {
        ...this.state.tenants,
        [tenantId]: {
          ...target,
          tenant: {
            ...target.tenant,
            ...tenantPatch,
          },
          brain: {
            ...mergedBrain,
            readinessScore: nextReadiness,
          },
        },
      },
    };
    this.persist(next);
    return deepClone(next);
  }

  addApprovalTask(
    tenantId: string,
    task: Omit<ApprovalTask, 'id' | 'tenantId' | 'createdAt'>,
  ): { state: SalesPilotStoreState; createdTask: ApprovalTask } {
    const target = this.state.tenants[tenantId];
    const createdTask: ApprovalTask = {
      ...task,
      id: `appr-geo-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      tenantId,
      createdAt: formatNowTimestamp().slice(0, 16),
    };

    if (!target) {
      return { state: this.getState(), createdTask };
    }

    const next: SalesPilotStoreState = {
      ...this.state,
      tenants: {
        ...this.state.tenants,
        [tenantId]: {
          ...target,
          approvals: [createdTask, ...target.approvals],
        },
      },
    };
    this.persist(next);
    return { state: deepClone(next), createdTask };
  }

  addSimulatedLeadAndApproval(
    tenantId: string,
    lead: Omit<LeadItem, 'id' | 'tenantId' | 'createdAt'>,
    approval: Omit<ApprovalTask, 'id' | 'tenantId' | 'leadId' | 'createdAt'>,
  ): { state: SalesPilotStoreState; leadId: string; approvalId: string } {
    const target = this.state.tenants[tenantId];
    const nowTs = formatNowTimestamp().slice(0, 16);
    const leadId = `lead-sim-${Date.now()}`;
    const approvalId = `appr-sim-${Date.now()}`;

    if (!target) {
      return { state: this.getState(), leadId, approvalId };
    }

    const createdLead: LeadItem = {
      ...lead,
      id: leadId,
      tenantId,
      createdAt: nowTs,
    };

    const createdApproval: ApprovalTask = {
      ...approval,
      id: approvalId,
      tenantId,
      leadId,
      createdAt: nowTs,
    };

    const next: SalesPilotStoreState = {
      ...this.state,
      tenants: {
        ...this.state.tenants,
        [tenantId]: {
          ...target,
          leads: [createdLead, ...target.leads],
          approvals: [createdApproval, ...target.approvals],
          report: {
            ...target.report,
            monthlyLeads: target.report.monthlyLeads + 1,
          },
        },
      },
    };
    this.persist(next);
    return { state: deepClone(next), leadId, approvalId };
  }

  updateLead(
    tenantId: string,
    leadId: string,
    patch: Partial<LeadItem>,
  ): SalesPilotStoreState {
    const target = this.state.tenants[tenantId];
    if (!target) {
      return this.getState();
    }
    const next: SalesPilotStoreState = {
      ...this.state,
      tenants: {
        ...this.state.tenants,
        [tenantId]: {
          ...target,
          leads: target.leads.map((item) =>
            item.id === leadId ? { ...item, ...patch } : item,
          ),
        },
      },
    };
    this.persist(next);
    return deepClone(next);
  }

  updateApprovalTask(
    tenantId: string,
    approvalId: string,
    patch: Partial<ApprovalTask>,
  ): SalesPilotStoreState {
    const target = this.state.tenants[tenantId];
    if (!target) {
      return this.getState();
    }
    const next: SalesPilotStoreState = {
      ...this.state,
      tenants: {
        ...this.state.tenants,
        [tenantId]: {
          ...target,
          approvals: target.approvals.map((item) =>
            item.id === approvalId ? { ...item, ...patch } : item,
          ),
        },
      },
    };
    this.persist(next);
    return deepClone(next);
  }

  updateLineQuotaPushUsed(tenantId: string, pushUsed: number): SalesPilotStoreState {
    const target = this.state.tenants[tenantId];
    if (!target) {
      return this.getState();
    }
    const clamped = Math.max(0, Math.min(250, Math.round(pushUsed)));
    const next: SalesPilotStoreState = {
      ...this.state,
      tenants: {
        ...this.state.tenants,
        [tenantId]: {
          ...target,
          tenant: {
            ...target.tenant,
            lineQuota: {
              ...target.tenant.lineQuota,
              pushUsed: clamped,
            },
          },
        },
      },
    };
    this.persist(next);
    return deepClone(next);
  }

  updateTenantIntegrations(
    tenantId: string,
    patch: Partial<IntegrationPreview>,
  ): SalesPilotStoreState {
    const target = this.state.tenants[tenantId];
    if (!target) {
      return this.getState();
    }
    const next: SalesPilotStoreState = {
      ...this.state,
      tenants: {
        ...this.state.tenants,
        [tenantId]: {
          ...target,
          tenant: {
            ...target.tenant,
            integrations: {
              ...target.tenant.integrations,
              ...patch,
            },
          },
        },
      },
    };
    this.persist(next);
    return deepClone(next);
  }

  updateTenantRouting(
    tenantId: string,
    routingConfig: RoutingConfig,
    killSwitch?: boolean,
  ): SalesPilotStoreState {
    const target = this.state.tenants[tenantId];
    if (!target) return this.getState();
    const next: SalesPilotStoreState = {
      ...this.state,
      globalKillSwitch:
        typeof killSwitch === 'boolean' ? killSwitch : this.state.globalKillSwitch,
      killSwitchTriggeredAt:
        typeof killSwitch === 'boolean'
          ? killSwitch
            ? formatNowTimestamp()
            : null
          : this.state.killSwitchTriggeredAt,
      tenants: {
        ...this.state.tenants,
        [tenantId]: {
          ...target,
          tenant: {
            ...target.tenant,
            routingConfig,
            killSwitch:
              typeof killSwitch === 'boolean' ? killSwitch : target.tenant.killSwitch,
          },
        },
      },
    };
    this.persist(next);
    return deepClone(next);
  }

  fetchLifecycleConfig(tenantKey: string): LifecycleConfig {
    return loadDemoLifecycleConfig(tenantKey);
  }

  saveLifecycleConfig(config: LifecycleConfig): LifecycleConfig {
    return saveDemoLifecycleConfig(config);
  }

  fetchTrackingConfig(tenantKey: string): TrackingConfig {
    return loadDemoTrackingConfig(tenantKey);
  }

  saveTrackingConfig(config: TrackingConfig): TrackingConfig {
    return saveDemoTrackingConfig(config);
  }

  addAdCampaign(
    tenantId: string,
    item: Omit<AdCampaignItem, 'id' | 'tenantKey' | 'createdAt'>,
  ): SalesPilotStoreState {
    const target = this.state.tenants[tenantId];
    if (!target) return this.getState();
    const created: AdCampaignItem = {
      ...item,
      id: `ad-demo-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      tenantKey: target.tenant.tenantKey ?? tenantId,
      createdAt: formatNowTimestamp().slice(0, 16),
    };
    const next: SalesPilotStoreState = {
      ...this.state,
      tenants: {
        ...this.state.tenants,
        [tenantId]: {
          ...target,
          adCampaigns: [created, ...(target.adCampaigns ?? [])],
        },
      },
    };
    this.persist(next);
    return deepClone(next);
  }

  deleteAdCampaign(tenantId: string, campaignId: string): SalesPilotStoreState {
    const target = this.state.tenants[tenantId];
    if (!target) return this.getState();
    const next: SalesPilotStoreState = {
      ...this.state,
      tenants: {
        ...this.state.tenants,
        [tenantId]: {
          ...target,
          adCampaigns: (target.adCampaigns ?? []).filter((c) => c.id !== campaignId),
        },
      },
    };
    this.persist(next);
    return deepClone(next);
  }

  updateTenantUnitEconomics(
    tenantId: string,
    unitEconomics: UnitEconomics,
  ): SalesPilotStoreState {
    const target = this.state.tenants[tenantId];
    if (!target) return this.getState();
    const next: SalesPilotStoreState = {
      ...this.state,
      tenants: {
        ...this.state.tenants,
        [tenantId]: {
          ...target,
          tenant: {
            ...target.tenant,
            unitEconomics: {
              avgOrderValue: Math.max(0, unitEconomics.avgOrderValue),
              grossMarginPct: Math.max(0, Math.min(100, unitEconomics.grossMarginPct)),
              salesCycleDays: Math.max(0, Math.round(unitEconomics.salesCycleDays)),
              currency: (unitEconomics.currency || 'TWD').toUpperCase(),
            },
            avgOrderValueNtd: Math.max(0, unitEconomics.avgOrderValue),
          },
        },
      },
    };
    this.persist(next);
    return deepClone(next);
  }

  addAdSnapshot(
    tenantId: string,
    snapshot: Omit<AdPerformanceSnapshot, 'id' | 'tenantKey' | 'createdAt'>,
  ): { ok: boolean; error?: string; state: SalesPilotStoreState } {
    const target = this.state.tenants[tenantId];
    if (!target) {
      return { ok: false, error: '找不到對應租戶，請重新選擇後再試。', state: this.getState() };
    }
    const existing = target.adSnapshots ?? [];
    if (existing.some((s) => s.fileHash === snapshot.fileHash)) {
      return {
        ok: false,
        error: '上傳已阻擋，本機已存在相同 SHA-256 雜湊的 CSV 快照，請勿重複匯入。',
        state: this.getState(),
      };
    }
    const created: AdPerformanceSnapshot = {
      ...deepClone(snapshot),
      id: `snap-${Date.now()}`,
      tenantKey: target.tenant.tenantKey ?? tenantId,
      createdAt: new Date().toISOString(),
    };
    const next: SalesPilotStoreState = {
      ...this.state,
      tenants: {
        ...this.state.tenants,
        [tenantId]: {
          ...target,
          adSnapshots: [created, ...existing],
        },
      },
    };
    this.persist(next);
    return { ok: true, state: deepClone(next) };
  }

  saveAuditChecks(
    tenantId: string,
    auditChecks: AuditChecksMap,
  ): SalesPilotStoreState {
    const target = this.state.tenants[tenantId];
    if (!target) return this.getState();
    const next: SalesPilotStoreState = {
      ...this.state,
      tenants: {
        ...this.state.tenants,
        [tenantId]: {
          ...target,
          tenant: {
            ...target.tenant,
            auditChecks: deepClone(auditChecks),
          },
        },
      },
    };
    this.persist(next);
    return deepClone(next);
  }

  addAuditSnapshot(
    tenantId: string,
    snapshot: Omit<AuditSnapshot, 'id' | 'tenantKey' | 'createdAt'>,
  ): SalesPilotStoreState {
    const target = this.state.tenants[tenantId];
    if (!target) return this.getState();
    const created: AuditSnapshot = {
      ...deepClone(snapshot),
      id: `audit-snap-${Date.now()}`,
      tenantKey: target.tenant.tenantKey ?? tenantId,
      createdAt: new Date().toISOString(),
    };
    const next: SalesPilotStoreState = {
      ...this.state,
      tenants: {
        ...this.state.tenants,
        [tenantId]: {
          ...target,
          auditSnapshots: [created, ...(target.auditSnapshots ?? [])],
        },
      },
    };
    this.persist(next);
    return deepClone(next);
  }

  applyIndustryTemplate(
    tenantId: string,
    payload: {
      industryKey: IndustryKey;
      industry: string;
      complianceLevel: ComplianceLevel;
      forbiddenWords: string[];
      suggestedGrossMarginPct: number;
      suggestedSalesCycleDays: number;
    },
  ): SalesPilotStoreState {
    const target = this.state.tenants[tenantId];
    if (!target) return this.getState();
    const existingUe = target.tenant.unitEconomics ?? {
      avgOrderValue: 0,
      grossMarginPct: payload.suggestedGrossMarginPct,
      salesCycleDays: payload.suggestedSalesCycleDays,
      currency: 'TWD',
    };
    const mergedForbidden = Array.from(
      new Set([
        ...target.brain.brandVoice.forbiddenWords,
        ...payload.forbiddenWords,
      ]),
    );
    const next: SalesPilotStoreState = {
      ...this.state,
      tenants: {
        ...this.state.tenants,
        [tenantId]: {
          ...target,
          tenant: {
            ...target.tenant,
            industryKey: payload.industryKey,
            industry: payload.industry,
            complianceLevel: payload.complianceLevel,
            unitEconomics: {
              ...existingUe,
              // Constitution: NEVER overwrite existing avgOrderValue
              grossMarginPct:
                existingUe.avgOrderValue > 0
                  ? existingUe.grossMarginPct
                  : payload.suggestedGrossMarginPct,
              salesCycleDays:
                existingUe.avgOrderValue > 0
                  ? existingUe.salesCycleDays
                  : payload.suggestedSalesCycleDays,
            },
          },
          brain: {
            ...target.brain,
            brandVoice: {
              ...target.brain.brandVoice,
              forbiddenWords: mergedForbidden,
            },
          },
        },
      },
    };
    this.persist(next);
    return deepClone(next);
  }

  saveBrandKit(tenantId: string, brandKit: BrandKit): SalesPilotStoreState {
    const target = this.state.tenants[tenantId];
    if (!target) return this.getState();
    const next: SalesPilotStoreState = {
      ...this.state,
      tenants: {
        ...this.state.tenants,
        [tenantId]: {
          ...target,
          tenant: {
            ...target.tenant,
            brandKit: deepClone(brandKit),
          },
        },
      },
    };
    this.persist(next);
    return deepClone(next);
  }

  saveSeoProfile(tenantId: string, seoProfile: SeoProfile): SalesPilotStoreState {
    const target = this.state.tenants[tenantId];
    if (!target) return this.getState();
    const next: SalesPilotStoreState = {
      ...this.state,
      tenants: {
        ...this.state.tenants,
        [tenantId]: {
          ...target,
          tenant: {
            ...target.tenant,
            seoProfile: deepClone(seoProfile),
          },
        },
      },
    };
    this.persist(next);
    return deepClone(next);
  }

  saveBrandLogo(tenantId: string, asset: BrandLogoAsset | null): SalesPilotStoreState {
    const target = this.state.tenants[tenantId];
    if (!target) return this.getState();
    const next: SalesPilotStoreState = {
      ...this.state,
      tenants: {
        ...this.state.tenants,
        [tenantId]: {
          ...target,
          tenant: {
            ...target.tenant,
            brandLogo: asset ? deepClone(asset) : null,
          },
        },
      },
    };
    this.persist(next);
    return deepClone(next);
  }

  createDemoTenant(payload: {
    name: string;
    tenantKey: string;
    industry: string;
    complianceLevel: ComplianceLevel;
    forbiddenWords: string[];
  }): SalesPilotStoreState {
    const cleanKey = payload.tenantKey.trim().toLowerCase();
    const template = Object.values(this.state.tenants)[0];
    const createdBundle: TenantWorkspaceBundle = {
      ...deepClone(template),
      tenant: {
        ...deepClone(template.tenant),
        id: cleanKey,
        tenantKey: cleanKey,
        name: payload.name.trim(),
        shortName: payload.name.trim().slice(0, 8),
        industry: payload.industry,
        complianceLevel: payload.complianceLevel,
        routingConfig: { ...DEFAULT_ROUTING_CONFIG },
        killSwitch: false,
        lineChannelStatus: 'pending_setup',
      },
      brain: {
        ...deepClone(template.brain),
        tenantId: cleanKey,
        positioning: `${payload.name.trim()}｜${payload.industry}專業服務`,
        summary: `${payload.name.trim()}（${payload.industry}），剛透過代理商管理中心開通。`,
        brandVoice: {
          ...deepClone(template.brain.brandVoice),
          forbiddenWords: payload.forbiddenWords,
        },
        lastUpdatedAt: formatNowTimestamp().slice(0, 16),
      },
      leads: [],
      approvals: [],
      adCampaigns: [],
    };
    const next: SalesPilotStoreState = {
      ...this.state,
      activeTenantId: cleanKey,
      tenants: {
        ...this.state.tenants,
        [cleanKey]: createdBundle,
      },
    };
    this.persist(next);
    return deepClone(next);
  }

  toggleAgent(
    tenantId: string,
    agentId: string,
    enabled: boolean,
  ): SalesPilotStoreState {
    const target = this.state.tenants[tenantId];
    if (!target) {
      return this.getState();
    }
    const next: SalesPilotStoreState = {
      ...this.state,
      tenants: {
        ...this.state.tenants,
        [tenantId]: {
          ...target,
          agents: target.agents.map((agent) =>
            agent.id === agentId ? { ...agent, enabled } : agent,
          ),
        },
      },
    };
    this.persist(next);
    return deepClone(next);
  }

  setAgentMode(
    tenantId: string,
    agentId: string,
    mode: AgentMode,
  ): SalesPilotStoreState {
    const target = this.state.tenants[tenantId];
    if (!target) {
      return this.getState();
    }
    const next: SalesPilotStoreState = {
      ...this.state,
      tenants: {
        ...this.state.tenants,
        [tenantId]: {
          ...target,
          agents: target.agents.map((agent) =>
            agent.id === agentId ? { ...agent, mode } : agent,
          ),
        },
      },
    };
    this.persist(next);
    return deepClone(next);
  }

  updateApprovalStatus(
    tenantId: string,
    approvalId: string,
    status: ApprovalTask['status'],
    updatedContent?: string,
  ): SalesPilotStoreState {
    const target = this.state.tenants[tenantId];
    if (!target) {
      return this.getState();
    }
    const next: SalesPilotStoreState = {
      ...this.state,
      tenants: {
        ...this.state.tenants,
        [tenantId]: {
          ...target,
          approvals: target.approvals.map((item) =>
            item.id === approvalId
              ? {
                  ...item,
                  status,
                  content: updatedContent ?? item.content,
                }
              : item,
          ),
        },
      },
    };
    this.persist(next);
    return deepClone(next);
  }

  resetDemoData(): SalesPilotStoreState {
    const fresh = createInitialMockState();
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.removeItem(STORAGE_KEY);
      } catch {
        // Ignore storage errors
      }
    }
    this.persist(fresh);
    return deepClone(fresh);
  }
}

/**
 * Phase 2 雲端正式版預留介面（SupabaseAdapter）。
 * 預計串接資料表（RLS 以 tenant_id 隔離）：
 * - tenants (id, name, business_type, compliance_level, phase, kill_switch_active)
 * - company_brains (tenant_id, payload_jsonb, readiness_score, updated_at)
 * - ai_agents (id, tenant_id, code, mode, enabled, metrics_jsonb)
 * - leads (id, tenant_id, source, icp_grade, pdpa_consent_at, stage)
 * - approval_tasks (id, tenant_id, channel, content, compliance_scan_jsonb, status)
 * - monthly_reports (tenant_id, period_label, metrics_jsonb, geo_queries_jsonb)
 *
 * 切換方式：於 .env 設定 VITE_DATA_MODE=supabase 並填入 VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY。
 */
export function resolveDataMode(): DataAdapterMode {
  const configured = import.meta.env.VITE_DATA_MODE;
  return configured === 'supabase' ? 'supabase' : 'mock';
}

export function createDataAdapter(): SalesPilotDataAdapter {
  const mode = resolveDataMode();
  if (mode === 'supabase') {
    // Phase 2: 回傳 new SupabaseAdapter(url, anonKey)；目前尚未啟用時安全降級至 MockAdapter
    console.info(
      '[SalesPilot OS] VITE_DATA_MODE=supabase 尚未接入雲端憑證，已暫時使用 MockAdapter 沙盒模式。',
    );
  }
  return new MockAdapter();
}

export const dataAdapter: SalesPilotDataAdapter = createDataAdapter();
