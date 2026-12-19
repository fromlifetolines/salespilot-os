import type { ComplianceLevel, IndustryKey } from '../types/salespilot';
import rawTemplates from './industryTemplates.json';

export interface IndustryTemplate {
  key: IndustryKey;
  label: string;
  complianceMode: 'strict' | 'standard';
  complianceLevel: ComplianceLevel;
  forbiddenWords: string[];
  /** Suggested starting margin (%) only; avg_order_value is ALWAYS 0 (never faked) */
  suggestedGrossMarginPct: number;
  /** Suggested sales cycle days only */
  suggestedSalesCycleDays: number;
  /** Always 0 by constitution: never inject fake revenue or order value */
  avgOrderValue: 0;
  primaryConversionGoal: string;
  adOfferPlaceholder: string;
  handoffSlaNote: string;
  angleFocusHint: string;
}

export const INDUSTRY_TEMPLATES: readonly IndustryTemplate[] =
  rawTemplates as IndustryTemplate[];

export function getIndustryTemplate(key?: string | null): IndustryTemplate {
  return (
    INDUSTRY_TEMPLATES.find((t) => t.key === key) ??
    INDUSTRY_TEMPLATES.find((t) => t.key === 'general')!
  );
}
