import type { BusinessType, ComplianceLevel, GrowthPhase } from '../types/salespilot';

const numberFormatter = new Intl.NumberFormat('zh-TW');

export function formatNumber(value: number): string {
  return numberFormatter.format(value);
}

export function formatNtd(value: number): string {
  return `NT$${numberFormatter.format(value)}`;
}

export const BUSINESS_TYPE_LABELS: Record<BusinessType, string> = {
  saas: 'SaaS 軟體訂閱',
  ecommerce: '品牌電商零售',
  agency_service: '高客單顧問／B2B 服務',
  local_business: '在地實體預約制門市',
  creator: '知識內容創作者',
  marketplace: '雙邊媒合平台',
};

export const COMPLIANCE_LEVEL_LABELS: Record<ComplianceLevel, string> = {
  normal: '一般合規',
  'high-risk': '高風險合規（硬鎖）',
};

export const PHASE_LABELS: Record<GrowthPhase, string> = {
  1: 'Phase 1｜生存收單',
  2: 'Phase 2｜品牌內容',
  3: 'Phase 3｜LTV 復購',
};
