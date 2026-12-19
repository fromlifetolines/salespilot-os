import { useEffect, useState } from 'react';
import type { IndustryTemplate } from '../../data/industryTemplates';
import type {
  LiveDispatchResult,
  LiveTenantBrainPayload,
} from '../../services/supabaseAdapter';
import type {
  BrandKit,
  BrandLogoAsset,
  BusinessType,
  CompanyBrain,
  ComplianceLevel,
  GeoPromptScenario,
  GrowthPhase,
  RouteTabId,
  RoutingConfig,
  TenantWorkspaceBundle,
  UnitEconomics,
} from '../../types/salespilot';
import type { ParsedBrainResult } from '../../utils/brainParser';
import { BrainExportCard } from './BrainExportCard';
import { BrainGeoCard } from './BrainGeoCard';
import { BrainIcpVocCard } from './BrainIcpVocCard';
import { BrainIngestPanel } from './BrainIngestPanel';
import { BrainPositioningCard } from './BrainPositioningCard';
import { BrainRedlineCard } from './BrainRedlineCard';
import { BrainStrategyHeader } from './BrainStrategyHeader';
import { BrainVoiceComplianceCard } from './BrainVoiceComplianceCard';
import { BrandKitCard } from './BrandKitCard';
import { IndustryTemplateCard } from './IndustryTemplateCard';
import { LiveBrainEditorCard } from './LiveBrainEditorCard';
import { RoutingRulesCard } from './RoutingRulesCard';
import { SeoCheckerCard } from './SeoCheckerCard';
import { UnitEconomicsCard } from './UnitEconomicsCard';

interface CompanyBrainViewProps {
  bundle: TenantWorkspaceBundle;
  isLiveMode?: boolean;
  savingLiveBrain?: boolean;
  liveBrainSaveResult?: LiveDispatchResult | null;
  savingRouting?: boolean;
  routingSaveResult?: LiveDispatchResult | null;
  savingUnitEconomics?: boolean;
  unitEconomicsSaveResult?: LiveDispatchResult | null;
  savingTemplate?: boolean;
  templateSaveResult?: LiveDispatchResult | null;
  savingBrandKit?: boolean;
  killSwitchActive: boolean;
  onChangePhase: (phase: GrowthPhase) => void;
  onUpdateBusinessType: (businessType: BusinessType) => void;
  onUpdateComplianceLevel: (level: ComplianceLevel) => void;
  onUpdateBrain: (patch: Partial<CompanyBrain>) => void;
  onSaveLiveBrain?: (payload: LiveTenantBrainPayload) => Promise<void>;
  onSaveRouting?: (routingConfig: RoutingConfig, killSwitch: boolean) => Promise<void> | void;
  onSaveUnitEconomics?: (ue: UnitEconomics) => Promise<void> | void;
  onApplyIndustryTemplate?: (template: IndustryTemplate) => Promise<void> | void;
  onSaveBrandKit?: (kit: BrandKit) => Promise<LiveDispatchResult>;
  onSaveBrandLogo?: (asset: BrandLogoAsset) => Promise<LiveDispatchResult>;
  onDeleteBrandLogo?: () => Promise<LiveDispatchResult>;
  onApplyParsedResult: (result: ParsedBrainResult, websiteOverride?: string) => void;
  onSendGeoToApproval: (scenario: GeoPromptScenario) => void;
  onNavigate: (tab: RouteTabId) => void;
}

export function CompanyBrainView({
  bundle,
  isLiveMode = false,
  savingLiveBrain = false,
  liveBrainSaveResult = null,
  savingRouting = false,
  routingSaveResult = null,
  savingUnitEconomics = false,
  unitEconomicsSaveResult = null,
  savingTemplate = false,
  templateSaveResult = null,
  savingBrandKit = false,
  killSwitchActive,
  onChangePhase,
  onUpdateBusinessType,
  onUpdateComplianceLevel,
  onUpdateBrain,
  onSaveLiveBrain,
  onSaveRouting,
  onSaveUnitEconomics,
  onApplyIndustryTemplate,
  onSaveBrandKit,
  onSaveBrandLogo,
  onDeleteBrandLogo,
  onApplyParsedResult,
  onSendGeoToApproval,
  onNavigate,
}: CompanyBrainViewProps) {
  const [activeSubTab, setActiveSubTab] = useState<'core' | 'brand' | 'seo'>('core');
  const [sentScenarioIds, setSentScenarioIds] = useState<Record<string, boolean>>({});

  // Sync sent state from existing approvals in DataAdapter when tenant switches
  useEffect(() => {
    const existingSent: Record<string, boolean> = {};
    for (const approval of bundle.approvals) {
      if (approval.leadId.startsWith('geo-')) {
        existingSent[approval.leadId.replace(/^geo-/, '')] = true;
      }
    }
    setSentScenarioIds(existingSent);
  }, [bundle.tenant.id, bundle.approvals]);

  const handleSendGeo = (scenario: GeoPromptScenario) => {
    onSendGeoToApproval(scenario);
    setSentScenarioIds((prev) => ({ ...prev, [scenario.id]: true }));
  };

  return (
    <div className="mx-auto w-full max-w-[1440px] space-y-5">
      {/* 1. Top Strategy Status Bar (Readiness 0-100% + 3-Phase Unlock) */}
      <BrainStrategyHeader
        tenant={bundle.tenant}
        brain={bundle.brain}
        killSwitchActive={killSwitchActive}
        onChangePhase={onChangePhase}
      />

      {/* Wave 2: 3 Clean Subtabs matching 3. 真實戰報 */}
      <nav
        aria-label="企業大腦子分頁"
        className="flex items-center gap-4 overflow-x-auto border-b border-hairline"
      >
        {[
          { id: 'core', label: '核心設定與分流' },
          { id: 'brand', label: '品牌視覺與語氣' },
          { id: 'seo', label: '內容與搜尋安檢' },
        ].map((tab) => {
          const active = activeSubTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              aria-current={active ? 'page' : undefined}
              onClick={() => setActiveSubTab(tab.id as 'core' | 'brand' | 'seo')}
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

      {activeSubTab === 'brand' && (
        <BrandKitCard
          tenant={bundle.tenant}
          isLiveMode={isLiveMode}
          saving={savingBrandKit}
          onSaveBrandKit={
            onSaveBrandKit ??
            (async () => ({ ok: true, message: '已於本機更新品牌設定。' }))
          }
          onSaveLogo={
            onSaveBrandLogo ??
            (async () => ({ ok: true, message: '已於本機更新 Logo。' }))
          }
          onDeleteLogo={
            onDeleteBrandLogo ??
            (async () => ({ ok: true, message: '已於本機移除 Logo。' }))
          }
        />
      )}

      {activeSubTab === 'seo' && <SeoCheckerCard />}

      {activeSubTab === 'core' && (
        <div className="space-y-5">
      {/* LIVE Mode Cloud Company Brain Direct Editor (Supabase tenants) */}
      {isLiveMode && onSaveLiveBrain && (
        <LiveBrainEditorCard
          tenant={bundle.tenant}
          brain={bundle.brain}
          saving={savingLiveBrain}
          saveResult={liveBrainSaveResult}
          onSaveToCloud={onSaveLiveBrain}
        />
      )}

      {/* Pillar 2: Zero-Cost Smart Routing & Safety Kill Switch Rules */}
      {onSaveRouting && (
        <RoutingRulesCard
          tenant={bundle.tenant}
          isLiveMode={isLiveMode}
          killSwitchActive={killSwitchActive}
          saving={savingRouting}
          saveResult={routingSaveResult}
          onSaveRouting={onSaveRouting}
        />
      )}

      {/* Phase 4: Single-source Unit Economics Card */}
      {onSaveUnitEconomics && (
        <UnitEconomicsCard
          tenant={bundle.tenant}
          isLiveMode={isLiveMode}
          saving={savingUnitEconomics}
          saveResult={unitEconomicsSaveResult}
          onSaveUnitEconomics={onSaveUnitEconomics}
        />
      )}

      {/* Wave 1: 11 Industry Reference Templates (explicit confirm, never silent overwrite) */}
      {onApplyIndustryTemplate && (
        <IndustryTemplateCard
          tenant={bundle.tenant}
          isLiveMode={isLiveMode}
          saving={savingTemplate}
          saveResult={templateSaveResult}
          onApplyTemplate={onApplyIndustryTemplate}
        />
      )}

      {/* 2. Multi-Source Ingest Panel (URL / FileReader / Narrative + 3s 4-step parser) */}
      <BrainIngestPanel
        tenant={bundle.tenant}
        brain={bundle.brain}
        onApplyParsedResult={onApplyParsedResult}
      />

      {/* 3. 6 Editable Company Brain Cards */}
      <section aria-label="6 大可編輯企業大腦卡片" className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <BrainPositioningCard
          tenant={bundle.tenant}
          brain={bundle.brain}
          onUpdateBusinessType={onUpdateBusinessType}
          onUpdateBrain={onUpdateBrain}
        />

        <BrainIcpVocCard brain={bundle.brain} onUpdateBrain={onUpdateBrain} />

        <BrainGeoCard
          brain={bundle.brain}
          sentScenarioIds={sentScenarioIds}
          onUpdateBrain={onUpdateBrain}
          onSendGeoToApproval={handleSendGeo}
          onNavigate={onNavigate}
        />

        <BrainVoiceComplianceCard
          tenant={bundle.tenant}
          brain={bundle.brain}
          onUpdateBrain={onUpdateBrain}
          onUpdateComplianceLevel={onUpdateComplianceLevel}
        />

        <BrainRedlineCard brain={bundle.brain} onUpdateBrain={onUpdateBrain} />

        <BrainExportCard tenant={bundle.tenant} brain={bundle.brain} />
      </section>
        </div>
      )}
    </div>
  );
}
