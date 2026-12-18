export interface LineCostInput {
  friendsCount: number;
  monthlyInteractions: number; // 每月進線與客服互動總次數
  broadcastsPerMonth: number; // 每月全體群發次數
}

export interface LinePlanCalculation {
  planName: string;
  baseFeeNtd: number;
  includedPush: number;
  overagePush: number;
  overageFeeNtd: number;
  totalMonthlyCostNtd: number;
}

export interface LineCostComparisonResult {
  traditionalMonthlyPush: number;
  traditionalPlan: LinePlanCalculation;
  salesPilotMonthlyPush: number;
  salesPilotFreeReplyCount: number;
  salesPilotPlan: LinePlanCalculation;
  monthlySavingsNtd: number;
  annualSavingsNtd: number;
  savingsPct: number;
  recommendation: string;
}

const OVERAGE_UNIT_NTD = 0.18;

/**
 * 2026/11 台灣 LINE 官方帳號新制費率試算：
 * - 輕用量：NT$0 / 200 則免費
 * - 中用量：NT$1,000 / 3,000 則（超額 NT$0.18 / 則）
 * - 高用量：NT$1,400 / 6,000 則（超額 NT$0.18 / 則）
 */
function calculateBestLinePlan(monthlyPushMessages: number): LinePlanCalculation {
  const push = Math.max(0, Math.round(monthlyPushMessages));

  if (push <= 200) {
    return {
      planName: '輕用量（免費 200 則）',
      baseFeeNtd: 0,
      includedPush: 200,
      overagePush: 0,
      overageFeeNtd: 0,
      totalMonthlyCostNtd: 0,
    };
  }

  const mediumOverage = Math.max(0, push - 3000);
  const mediumCost = 1000 + Math.round(mediumOverage * OVERAGE_UNIT_NTD);

  const highOverage = Math.max(0, push - 6000);
  const highCost = 1400 + Math.round(highOverage * OVERAGE_UNIT_NTD);

  if (mediumCost <= highCost) {
    return {
      planName: '中用量（NT$1,000 / 3,000 則）',
      baseFeeNtd: 1000,
      includedPush: 3000,
      overagePush: mediumOverage,
      overageFeeNtd: Math.round(mediumOverage * OVERAGE_UNIT_NTD),
      totalMonthlyCostNtd: mediumCost,
    };
  }

  return {
    planName: '高用量（NT$1,400 / 6,000 則）',
    baseFeeNtd: 1400,
    includedPush: 6000,
    overagePush: highOverage,
    overageFeeNtd: Math.round(highOverage * OVERAGE_UNIT_NTD),
    totalMonthlyCostNtd: highCost,
  };
}

export function calculateLine2026Savings(
  input: LineCostInput,
): LineCostComparisonResult {
  const friends = Math.max(0, Math.round(input.friendsCount));
  const interactions = Math.max(0, Math.round(input.monthlyInteractions));
  const broadcasts = Math.max(0, Math.round(input.broadcastsPerMonth));

  // 傳統外包全 Push 架構：每次互動平均拆分 2.4 則 Push 訊息 + 全體無差別群發
  const traditionalMonthlyPush = Math.round(interactions * 2.4 + friends * broadcasts);
  const traditionalPlan = calculateBestLinePlan(traditionalMonthlyPush);

  // SalesPilot 架構：
  // 1) 92% 進線互動使用 Loading Animation + 0 元 Reply Token 5 氣泡合併（NT$0）
  // 2) 僅 8% 關鍵預約前提醒走 Push，且群發改由 Rich Menu + Email 培育 + A 級分眾（縮減至 18% 高意願受眾）
  const salesPilotFreeReplyCount = Math.round(interactions * 0.92);
  const reminderPush = Math.round(interactions * 0.08);
  const segmentedBroadcastPush = Math.round(friends * broadcasts * 0.18);
  const salesPilotMonthlyPush = reminderPush + segmentedBroadcastPush;

  const salesPilotPlan = calculateBestLinePlan(salesPilotMonthlyPush);

  const monthlySavingsNtd = Math.max(
    0,
    traditionalPlan.totalMonthlyCostNtd - salesPilotPlan.totalMonthlyCostNtd,
  );
  const annualSavingsNtd = monthlySavingsNtd * 12;
  const savingsPct =
    traditionalPlan.totalMonthlyCostNtd > 0
      ? Math.round((monthlySavingsNtd / traditionalPlan.totalMonthlyCostNtd) * 100)
      : 0;

  let recommendation =
    '建議維持輕用量（NT$0）搭配 0 元 Reply 5 氣泡合併；達 160 則（80%）自動降級改寄 Email＋內部群組通知。';
  if (salesPilotMonthlyPush > 200 && salesPilotMonthlyPush <= 3000) {
    recommendation =
      '互動量已具規模，建議使用中用量（NT$1,000）並只對 A 級高意願名單發送 Push，其餘培育交給 A03 Email 專員（NT$0）。';
  } else if (salesPilotMonthlyPush > 3000) {
    recommendation =
      '建議採高用量（NT$1,400）搭配 Rich Menu 導流與分眾標籤，避免全體無差別群發產生每則 NT$0.18 超額費。';
  }

  return {
    traditionalMonthlyPush,
    traditionalPlan,
    salesPilotMonthlyPush,
    salesPilotFreeReplyCount,
    salesPilotPlan,
    monthlySavingsNtd,
    annualSavingsNtd,
    savingsPct,
    recommendation,
  };
}
