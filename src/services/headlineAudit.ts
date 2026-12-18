export interface HeadlineAuditCheck {
  label: string;
  passed: boolean;
  detail: string;
}

export interface HeadlineAuditReport {
  score: number;
  grade: 'strong' | 'moderate' | 'weak';
  checks: HeadlineAuditCheck[];
  metaAndromedaTip: string | null;
}

export function auditHeadlineAndCreative(
  headline: string,
  channel?: string,
): HeadlineAuditReport {
  const text = headline.trim();
  const hasNumber = /\d+/.test(text);
  const hasAudience =
    /(屋主|廠長|主管|老闆|企業|女性|工程師|家長|診所|加工廠|自住|中小企業|台北|新竹|台中)/.test(
      text,
    );
  const hasResult =
    /(省|回本|透明|不推銷|驗真|換線|停機|預約|追蹤|改善|評估|報價|免費|NT\$)/.test(text);

  const checks: HeadlineAuditCheck[] = [
    {
      label: '具體數字支撐',
      passed: hasNumber,
      detail: hasNumber
        ? '包含具體數據或時程，降低抽象感。'
        : '建議補上具體數字（如坪數、天數、分鐘數或參考區間）。',
    },
    {
      label: '明確目標受眾',
      passed: hasAudience,
      detail: hasAudience
        ? '清楚點名對象或地區，有助演算法找準受眾。'
        : '建議直接點名對象（如「竹科屋主」「CNC 廠長」「台北上班族」）。',
    },
    {
      label: '具體結果或差異承諾',
      passed: hasResult,
      detail: hasResult
        ? '已說明明確交付價值與差異點。'
        : '建議寫出客戶可立即驗證的結果或透明承諾。',
    },
  ];

  const passedCount = checks.filter((c) => c.passed).length;
  const score = Math.round((passedCount / checks.length) * 100);
  const grade: HeadlineAuditReport['grade'] =
    score >= 80 ? 'strong' : score >= 50 ? 'moderate' : 'weak';

  const isAdOrContentChannel =
    channel === '廣告草稿 (PAUSED)' || channel === 'GEO 內容草稿';

  const metaAndromedaTip = isAdOrContentChannel
    ? 'Meta Andromeda 素材多樣性提示：避免與既有廣告素材相似度 > 60% 導致檢索限流；建議切換不同痛點切角、視覺鉤子或實績證明形式。'
    : null;

  return {
    score,
    grade,
    checks,
    metaAndromedaTip,
  };
}
