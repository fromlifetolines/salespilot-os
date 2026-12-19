import rawBlueprints from '../data/lifecycleBlueprints.json';
import type { BrandKit, ComplianceLevel, LifecycleConfig } from '../types/salespilot';
import { buildCopyableVoicePrompt, normalizeBrandKit } from './brandKit';

export interface LifecycleSequenceStep {
  dayLabel: string;
  bossStep: string;
  goal: string;
  contentFocus: string;
  exitHint: string;
}

export interface LifecycleSequenceBlueprint {
  id: string;
  name: string;
  bossSummary: string;
  triggerRule: string;
  exitCondition: string;
  channelPlan: string;
  steps: LifecycleSequenceStep[];
}

export interface SegmentationDimensionBlueprint {
  id: string;
  label: string;
  bossDefinition: string;
  exampleSegments: string[];
  fieldMapping: string;
  status: 'live' | 'planned';
  statusLabel: string;
}

export interface HandoffSlaBlueprint {
  id: string;
  bossLabel: string;
  expertLabel: string;
  targetText: string;
}

export interface ListHygieneBlueprint {
  id: string;
  bossLabel: string;
  expertLabel: string;
  cadence: string;
}

export interface LifecycleBlueprintsCatalog {
  version: string;
  honestStatusBanner: string;
  sequences: LifecycleSequenceBlueprint[];
  segmentationDimensions: SegmentationDimensionBlueprint[];
  handoffSlaChecklist: HandoffSlaBlueprint[];
  listHygieneChecklist: ListHygieneBlueprint[];
}

export const LIFECYCLE_BLUEPRINTS: LifecycleBlueprintsCatalog =
  rawBlueprints as LifecycleBlueprintsCatalog;

export const DEMO_LIFECYCLE_STORAGE_PREFIX = 'salespilot_lifecycle_demo_v1:';

export function getDemoLifecycleStorageKey(tenantKey: string): string {
  return `${DEMO_LIFECYCLE_STORAGE_PREFIX}${tenantKey.trim() || 'default'}`;
}

export function createEmptyLifecycleConfig(tenantKey: string): LifecycleConfig {
  return {
    tenantKey,
    enabledSequences: {},
    handoffSla: {},
    segmentNotes: {},
    hygieneChecks: {},
  };
}

export function loadDemoLifecycleConfig(tenantKey: string): LifecycleConfig {
  if (typeof window === 'undefined') {
    return createEmptyLifecycleConfig(tenantKey);
  }
  try {
    const raw = window.localStorage.getItem(getDemoLifecycleStorageKey(tenantKey));
    if (!raw) return createEmptyLifecycleConfig(tenantKey);
    const parsed = JSON.parse(raw) as Partial<LifecycleConfig>;
    return {
      tenantKey,
      enabledSequences:
        parsed.enabledSequences && typeof parsed.enabledSequences === 'object'
          ? parsed.enabledSequences
          : {},
      handoffSla:
        parsed.handoffSla && typeof parsed.handoffSla === 'object'
          ? parsed.handoffSla
          : {},
      segmentNotes:
        parsed.segmentNotes && typeof parsed.segmentNotes === 'object'
          ? parsed.segmentNotes
          : {},
      hygieneChecks:
        parsed.hygieneChecks && typeof parsed.hygieneChecks === 'object'
          ? parsed.hygieneChecks
          : {},
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : undefined,
    };
  } catch {
    return createEmptyLifecycleConfig(tenantKey);
  }
}

export function saveDemoLifecycleConfig(config: LifecycleConfig): LifecycleConfig {
  const next: LifecycleConfig = {
    ...config,
    updatedAt: new Date().toISOString(),
  };
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(
        getDemoLifecycleStorageKey(config.tenantKey),
        JSON.stringify(next),
      );
    } catch {
      // Ignore quota errors
    }
  }
  return next;
}

export interface BuildLifecyclePromptInput {
  companyName: string;
  positioning?: string;
  complianceLevel: ComplianceLevel;
  forbiddenWords: string[];
  brandKit?: BrandKit | null;
  sequence: LifecycleSequenceBlueprint;
}

/**
 * Generates a copyable prompt combining company identity, brand_kit voice prompt,
 * compliance forbiddenWords, AND brand_kit avoidedTerms.
 * Explicitly instructs the LLM not to claim automatic sending or fabricate metrics.
 */
export function buildLifecycleSequencePrompt(input: BuildLifecyclePromptInput): string {
  const kit = normalizeBrandKit(input.brandKit);
  const voiceBlock = buildCopyableVoicePrompt(input.companyName, kit);
  const cleanForbidden = Array.from(
    new Set(input.forbiddenWords.map((w) => w.trim()).filter(Boolean)),
  );
  const cleanAvoided = Array.from(
    new Set(kit.avoidedTerms.map((w) => w.trim()).filter(Boolean)),
  );

  const lines: string[] = [
    `【任務】請協助撰寫「${input.companyName}」的「${input.sequence.name}」草稿（共 ${input.sequence.steps.length} 封）。`,
    `【狀態提醒】本序列僅作劇本規劃與人工核准使用，請勿宣稱系統會自動扣款或未經同意自動寄送。`,
  ];

  if (input.positioning?.trim()) {
    lines.push(`【品牌定位】${input.positioning.trim()}`);
  }

  lines.push(
    '',
    '【品牌語氣設定】',
    voiceBlock,
    '',
    `【合規等級】${
      input.complianceLevel === 'high-risk'
        ? '高風險產業（醫療／保健／金融嚴格把關，禁止任何療效或保證承諾）'
        : '一般商業合規（禁止誇大不實或無依據數字）'
    }`,
    `【禁用詞黑名單（forbiddenWords）】${
      cleanForbidden.length > 0 ? cleanForbidden.join('、') : '目前未自訂（仍須遵守台灣廣告法規）'
    }`,
    `【品牌避免詞（avoidedTerms）】${
      cleanAvoided.length > 0 ? cleanAvoided.join('、') : '無額外設定'
    }`,
    '',
    '【序列節奏與內容重點】',
    `觸發條件：${input.sequence.triggerRule}`,
    `退出條件：${input.sequence.exitCondition}`,
    `建議通路：${input.sequence.channelPlan}`,
  );

  input.sequence.steps.forEach((step, idx) => {
    lines.push(
      `${idx + 1}. ${step.dayLabel}｜${step.bossStep} — 目的：${step.goal}；重點：${step.contentFocus}；退出提示：${step.exitHint}`,
    );
  });

  lines.push(
    '',
    '【輸出要求】',
    '- 每封提供：主旨（18–26 字）、簡短內文（繁體中文、段落清楚、零 AI 翻譯腔）與 1 個具體 CTA。',
    '- 若提及價格、合約、客訴或複雜客製需求，必須引導轉交真人業務。',
    '- 禁止編造假案例、假見證、假折扣與未驗證之轉換率數字。',
  );

  return lines.join('\n');
}
