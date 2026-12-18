import { useEffect, useState } from 'react';
import type {
  BusinessType,
  CompanyBrain,
  ComplianceLevel,
  GeoPromptScenario,
  GrowthPhase,
  RouteTabId,
  TenantWorkspaceBundle,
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

interface CompanyBrainViewProps {
  bundle: TenantWorkspaceBundle;
  killSwitchActive: boolean;
  onChangePhase: (phase: GrowthPhase) => void;
  onUpdateBusinessType: (businessType: BusinessType) => void;
  onUpdateComplianceLevel: (level: ComplianceLevel) => void;
  onUpdateBrain: (patch: Partial<CompanyBrain>) => void;
  onApplyParsedResult: (result: ParsedBrainResult, websiteOverride?: string) => void;
  onSendGeoToApproval: (scenario: GeoPromptScenario) => void;
  onNavigate: (tab: RouteTabId) => void;
}

export function CompanyBrainView({
  bundle,
  killSwitchActive,
  onChangePhase,
  onUpdateBusinessType,
  onUpdateComplianceLevel,
  onUpdateBrain,
  onApplyParsedResult,
  onSendGeoToApproval,
  onNavigate,
}: CompanyBrainViewProps) {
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
  );
}
