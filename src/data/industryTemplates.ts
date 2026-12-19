import type { ComplianceLevel, IndustryKey } from '../types/salespilot';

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

export const INDUSTRY_TEMPLATES: readonly IndustryTemplate[] = [
  {
    key: 'saas',
    label: 'SaaS 軟體',
    complianceMode: 'standard',
    complianceLevel: 'normal',
    forbiddenWords: ['絕對', '保證', '100%', '省超多', '全台第一', '永久免費', '零風險'],
    suggestedGrossMarginPct: 75,
    suggestedSalesCycleDays: 21,
    avgOrderValue: 0,
    primaryConversionGoal: '免費試用註冊 ／ 預約產品 Demo',
    adOfferPlaceholder: '例如：14 天免費試用團隊協作版，含 30 分鐘導入諮詢',
    handoffSlaNote: '詢問企業版報價、SSO 或 API 整合者，2 小時內轉真人顧問。',
    angleFocusHint: '切角重點：省下人工工時對比、上手時間門檻、團隊實測情境。',
  },
  {
    key: 'ecommerce',
    label: '電商零售',
    complianceMode: 'standard',
    complianceLevel: 'normal',
    forbiddenWords: ['絕對', '保證', '100%', '省超多', '全台第一', '全網最低價', '最後倒數'],
    suggestedGrossMarginPct: 45,
    suggestedSalesCycleDays: 7,
    avgOrderValue: 0,
    primaryConversionGoal: '官網下單購買 ／ 加購組合轉換',
    adOfferPlaceholder: '例如：首購免運體驗組，提供 7 天鑑賞期與尺寸退換保障',
    handoffSlaNote: '大量團購、客製禮盒或出貨異常客訴一律轉真人客服。',
    angleFocusHint: '切角重點：日常使用痛點、材質與產地比較、買家真實開箱情境。',
  },
  {
    key: 'local_service',
    label: '在地實體服務',
    complianceMode: 'standard',
    complianceLevel: 'normal',
    forbiddenWords: ['絕對', '保證', '100%', '省超多', '全台第一', '保證最低價'],
    suggestedGrossMarginPct: 55,
    suggestedSalesCycleDays: 10,
    avgOrderValue: 0,
    primaryConversionGoal: 'LINE 預約時段 ／ 到店諮詢',
    adOfferPlaceholder: '例如：本月開放平日晚間預約體驗，先確認空檔與透明價目',
    handoffSlaNote: '指定技師／人員、臨時改期或客訴處理轉門市主管。',
    angleFocusHint: '切角重點：交通距離與預約便利度、價格透明公開、服務流程實景。',
  },
  {
    key: 'b2b',
    label: 'B2B 顧問／專業服務',
    complianceMode: 'standard',
    complianceLevel: 'normal',
    forbiddenWords: ['絕對', '保證', '100%', '省超多', '全台第一', '保證回本', '零風險'],
    suggestedGrossMarginPct: 60,
    suggestedSalesCycleDays: 30,
    avgOrderValue: 0,
    primaryConversionGoal: '預約需求評估會議 ／ 索取方案簡報',
    adOfferPlaceholder: '例如：預約 30 分鐘架構盤點，取得客製導入範圍與工期初估',
    handoffSlaNote: '凡涉及客製報價、合約條款、保密協議或招標規格一律轉業務總監。',
    angleFocusHint: '切角重點：決策風險控管、導入工期與停機影響、具體專案邊界。',
  },
  {
    key: 'education',
    label: '線上課程',
    complianceMode: 'standard',
    complianceLevel: 'normal',
    forbiddenWords: ['絕對', '保證', '100%', '省超多', '全台第一', '保證高薪', '躺著賺'],
    suggestedGrossMarginPct: 80,
    suggestedSalesCycleDays: 14,
    avgOrderValue: 0,
    primaryConversionGoal: '免費試聽報名 ／ 課程結帳轉換',
    adOfferPlaceholder: '例如：免費觀看 20 分鐘試聽單元，了解課程大綱與作業批改方式',
    handoffSlaNote: '企業內訓採購、分期付款或退費申請轉課程顧問。',
    angleFocusHint: '切角重點：學完能解決的具體任務、適合／不適合對象、課後練習機制。',
  },
  {
    key: 'app',
    label: '行動 App',
    complianceMode: 'standard',
    complianceLevel: 'normal',
    forbiddenWords: ['絕對', '保證', '100%', '省超多', '全台第一', '最神工具'],
    suggestedGrossMarginPct: 70,
    suggestedSalesCycleDays: 7,
    avgOrderValue: 0,
    primaryConversionGoal: '商店下載安裝 ／ 首週關鍵事件完成',
    adOfferPlaceholder: '例如：下載免費使用基礎功能，3 步驟完成個人設定',
    handoffSlaNote: '帳號遺失、訂閱扣款爭議或漏洞回報轉產品客服。',
    angleFocusHint: '切角重點：單手 3 秒操作畫面、解決的日常麻煩、與內建工具差異。',
  },
  {
    key: 'real_estate',
    label: '房地產仲介',
    complianceMode: 'standard',
    complianceLevel: 'normal',
    forbiddenWords: ['絕對', '保證', '100%', '省超多', '全台第一', '穩賺不賠', '必漲'],
    suggestedGrossMarginPct: 50,
    suggestedSalesCycleDays: 45,
    avgOrderValue: 0,
    primaryConversionGoal: '預約看屋 ／ 屋主免費估價諮詢',
    adOfferPlaceholder: '例如：預約週末賞屋，提供周邊實價登錄行情與公設比對照',
    handoffSlaNote: '議價斡旋、貸款成數試算或專任委託合約轉持證經紀人。',
    angleFocusHint: '切角重點：通勤與學區生活圈、實價行情客觀對比、看屋檢核清單。',
  },
  {
    key: 'medical',
    label: '醫美醫療（高風險硬鎖）',
    complianceMode: 'strict',
    complianceLevel: 'high-risk',
    forbiddenWords: [
      '絕對',
      '保證',
      '100%',
      '省超多',
      '全台第一',
      '根治',
      '治癒',
      '療效',
      '無痛',
      '零恢復期',
      '永久',
      '買一送一',
    ],
    suggestedGrossMarginPct: 60,
    suggestedSalesCycleDays: 14,
    avgOrderValue: 0,
    primaryConversionGoal: '預約專科醫師門診評估',
    adOfferPlaceholder: '例如：預約醫師現場評估，確認個人條件與衛教注意事項',
    handoffSlaNote: '醫療法規硬鎖：任何術後副作用、費用明細與療程比較一律交由診所專責人員回覆。',
    angleFocusHint: '切角重點：儀器正貨驗證流程、醫師評估透明度、術前術後衛教重點（禁用效果保證）。',
  },
  {
    key: 'finance',
    label: '金融保險（高風險硬鎖）',
    complianceMode: 'strict',
    complianceLevel: 'high-risk',
    forbiddenWords: [
      '絕對',
      '保證',
      '100%',
      '省超多',
      '全台第一',
      '穩賺不賠',
      '保本',
      '保證獲利',
      '無風險',
      '飆股',
    ],
    suggestedGrossMarginPct: 50,
    suggestedSalesCycleDays: 30,
    avgOrderValue: 0,
    primaryConversionGoal: '預約合法顧問需求健檢',
    adOfferPlaceholder: '例如：預約 30 分鐘保障缺口盤點，附風險揭露與條款摘要說明',
    handoffSlaNote: '金融法規硬鎖：所有費率試算、理賠認定與商品推薦須交由合格持照業務人員說明。',
    angleFocusHint: '切角重點：保障缺口檢查清單、條款閱讀重點、風險揭露與家庭階段規劃。',
  },
  {
    key: 'agency',
    label: '行銷代理商',
    complianceMode: 'standard',
    complianceLevel: 'normal',
    forbiddenWords: ['絕對', '保證', '100%', '省超多', '全台第一', '保證爆單', '十倍回報'],
    suggestedGrossMarginPct: 55,
    suggestedSalesCycleDays: 21,
    avgOrderValue: 0,
    primaryConversionGoal: '預約帳戶健檢 ／ 索取提案範本',
    adOfferPlaceholder: '例如：預約 20 分鐘廣告帳戶與追蹤體檢，提供優先改善清單',
    handoffSlaNote: '月費報價、成效對賭條款與保密協議轉專案總監。',
    angleFocusHint: '切角重點：帳號常見浪費點、報表透明口徑、追蹤歸因健檢方法。',
  },
  {
    key: 'general',
    label: '通用中小企業',
    complianceMode: 'standard',
    complianceLevel: 'normal',
    forbiddenWords: ['絕對', '保證', '100%', '省超多', '全台第一'],
    suggestedGrossMarginPct: 50,
    suggestedSalesCycleDays: 14,
    avgOrderValue: 0,
    primaryConversionGoal: 'LINE 詢價 ／ 預約初步洽談',
    adOfferPlaceholder: '例如：月底前預約免費諮詢，提供專屬方案評估',
    handoffSlaNote: '涉及客製報價、特殊折扣或客訴問題一律轉交真人負責。',
    angleFocusHint: '切角重點：客戶最常問的痛點、透明交付流程、真實服務案例。',
  },
] as const;

export function getIndustryTemplate(key?: string | null): IndustryTemplate {
  return (
    INDUSTRY_TEMPLATES.find((t) => t.key === key) ??
    INDUSTRY_TEMPLATES.find((t) => t.key === 'general')!
  );
}
