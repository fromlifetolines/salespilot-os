import type { LeadIntentLevel, LeadItem } from '../types/salespilot';

export interface LeadIntentEvaluation {
  level: LeadIntentLevel;
  score: number; // 0 - 100
  label: string;
  matchedSignals: string[];
}

const HIGH_INTENT_PATTERNS: ReadonlyArray<{ regex: RegExp; signal: string; weight: number }> = [
  { regex: /(報價|收費|費用|預算|多少錢|價格|方案)/, signal: '詢問報價／費用', weight: 38 },
  { regex: /(預約|初診|丈量|看診|試車|洽談|會議|時段|下週|明天|這週)/, signal: '明確預約／時程', weight: 35 },
  { regex: /(客訴|退費|不舒服|紅腫|投訴|生氣|延誤)/, signal: '高風險／客訴需人工', weight: 40 },
  { regex: /(合作|導入|簽約|採購|工廠|3\s*台|坪)/, signal: '明確規模與導入條件', weight: 28 },
];

const MEDIUM_INTENT_PATTERNS: ReadonlyArray<{ regex: RegExp; signal: string; weight: number }> = [
  { regex: /(比較|差別|差異|推薦|適合|效果|修復期|換線|多久|回本)/, signal: '評估比較中', weight: 24 },
  { regex: /(案例|範例|作品|報告|驗真|原廠|試測)/, signal: '索取實績驗證', weight: 20 },
  { regex: /(擔心|怕|安全|哺乳|懷孕|追加)/, signal: '提出決策顧慮', weight: 22 },
];

export function evaluateLeadIntent(params: {
  text: string;
  icpGrade?: LeadItem['icpGrade'];
  stage?: LeadItem['stage'];
  hasStitchedIdentity?: boolean;
}): LeadIntentEvaluation {
  const { text, icpGrade, stage, hasStitchedIdentity } = params;
  const content = text.trim();

  let score = 20;
  const matchedSignals: string[] = [];

  for (const rule of HIGH_INTENT_PATTERNS) {
    if (rule.regex.test(content)) {
      score += rule.weight;
      matchedSignals.push(rule.signal);
    }
  }

  for (const rule of MEDIUM_INTENT_PATTERNS) {
    if (rule.regex.test(content)) {
      score += rule.weight;
      matchedSignals.push(rule.signal);
    }
  }

  if (icpGrade === 'A') score += 12;
  if (stage === 'meeting_booked' || stage === 'handoff_human') score += 18;
  if (hasStitchedIdentity) score += 6;

  const clamped = Math.min(99, Math.max(15, score));

  if (clamped >= 70) {
    return {
      level: 'high',
      score: clamped,
      label: '高意圖（優先處理）',
      matchedSignals: matchedSignals.slice(0, 3),
    };
  }

  if (clamped >= 45) {
    return {
      level: 'medium',
      score: clamped,
      label: '中意圖',
      matchedSignals: matchedSignals.slice(0, 3),
    };
  }

  return {
    level: 'general',
    score: clamped,
    label: '一般詢問',
    matchedSignals: matchedSignals.length > 0 ? matchedSignals.slice(0, 2) : ['一般資訊瀏覽'],
  };
}
