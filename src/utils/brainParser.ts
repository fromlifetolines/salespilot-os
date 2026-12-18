import type {
  ApprovalTask,
  BusinessType,
  CompanyBrain,
  ComplianceFlaggedTerm,
  ComplianceLevel,
  GeoPromptScenario,
  Tenant,
} from '../types/salespilot';

export interface HeadlineClarityResult {
  score: number;
  verdict: 'clear' | 'needs_work' | 'vague';
  label: string;
  checks: Array<{ label: string; passed: boolean; hint: string }>;
}

export interface ParsedBrainResult {
  detectedBusinessType: BusinessType;
  detectedComplianceLevel: ComplianceLevel;
  complianceNote: string;
  brainPatch: Partial<CompanyBrain>;
  extractedSummaryLog: string[];
}

const AI_CLICHE_TERMS = [
  '賦能',
  '無縫整合',
  '一站式解決方案',
  '重新定義',
  '顛覆',
  '全方位解決方案',
  '領先業界',
  '開啟旅程',
];

const HIGH_RISK_KEYWORDS: Array<{ keyword: string; category: string }> = [
  { keyword: '醫美', category: '醫療美容' },
  { keyword: '診所', category: '醫療院所' },
  { keyword: '雷射', category: '醫療儀器' },
  { keyword: '電波', category: '醫療儀器' },
  { keyword: '肉毒', category: '醫療療程' },
  { keyword: '玻尿酸', category: '醫療療程' },
  { keyword: '保健', category: '健康食品' },
  { keyword: '益生菌', category: '健康食品' },
  { keyword: '葉黃素', category: '健康食品' },
  { keyword: '膠原蛋白', category: '健康食品' },
  { keyword: '減肥', category: '醫療／保健' },
  { keyword: '療效', category: '醫療法規' },
  { keyword: '金融', category: '金融理財' },
  { keyword: '投資', category: '金融理財' },
  { keyword: '基金', category: '金融理財' },
  { keyword: '貸款', category: '金融信貸' },
  { keyword: '保險', category: '保險商品' },
];

export const MEDICAL_FORBIDDEN_WORDS = [
  '根治',
  '100%無痛',
  '保證見效',
  '永久維持',
  '零恢復期',
  '全國第一',
  '買一送一',
];

export const ANTI_AI_SLOP_WORDS = [
  '賦能',
  '無縫整合',
  '一站式解決方案',
  '重新定義',
  '顛覆產業',
  '開啟您的旅程',
];

export function computeReadinessScore(brain: CompanyBrain): number {
  let score = 0;

  if (brain.summary.trim().length >= 30) score += 12;
  else if (brain.summary.trim().length >= 10) score += 6;

  if (brain.positioning.trim().length >= 10) score += 10;

  if (brain.coreProducts.length >= 2) score += 16;
  else if (brain.coreProducts.length === 1) score += 9;

  if (brain.icp.decisionMaker.trim().length >= 4 && brain.icp.budgetRangeNtd.trim().length >= 3) {
    score += 12;
  }

  if (brain.vocPainPoints.length >= 2) score += 14;
  else if (brain.vocPainPoints.length === 1) score += 7;

  if (brain.geoProfile.brandEntityStatement.trim().length >= 18) score += 8;
  if (brain.geoProfile.promptScenarios.length >= 5) score += 14;
  else score += Math.min(10, brain.geoProfile.promptScenarios.length * 2);

  if (brain.brandVoice.forbiddenWords.length >= 3) score += 6;
  if (
    brain.quoteHandoffRedline.aiQuotableRange.trim().length >= 8 &&
    brain.quoteHandoffRedline.mustHandoffConditions.length >= 2
  ) {
    score += 8;
  }

  return Math.min(100, Math.max(0, Math.round(score)));
}

export function evaluateFiveSecondHeadline(headline: string): HeadlineClarityResult {
  const trimmed = headline.trim();
  if (!trimmed) {
    return {
      score: 0,
      verdict: 'vague',
      label: '尚未輸入主標題',
      checks: [
        { label: '字數精煉度', passed: false, hint: '建議控制在 12–38 字內，讓訪客一眼掃完。' },
      ],
    };
  }

  const lengthOk = trimmed.length >= 10 && trimmed.length <= 42;
  const hasSpecificSubject =
    /(診所|設計|翻新|設備|自動化|CNC|軟體|系統|課程|顧問|門市|電商|團隊|方案|服務|平台|工廠|餐廳|牙醫|醫美|品牌)/.test(
      trimmed,
    );
  const hasConcreteDifferentiator =
    /(\d+|台北|新北|台中|新竹|高雄|台灣|原廠|透明|專科|免|不推銷|快速|客製|保固|24|分鐘|天|坪|發|小時)/.test(
      trimmed,
    );
  const hitCliches = AI_CLICHE_TERMS.filter((word) => trimmed.includes(word));
  const noCliche = hitCliches.length === 0;

  const checks = [
    {
      label: '5 秒可讀長度（10–42 字）',
      passed: lengthOk,
      hint: lengthOk
        ? `目前 ${trimmed.length} 字，掃視節奏剛好。`
        : `目前 ${trimmed.length} 字，建議精簡至 12–38 字。`,
    },
    {
      label: '具體點出產業／品類',
      passed: hasSpecificSubject,
      hint: hasSpecificSubject
        ? '陌生訪客可立即判斷你們做什麼。'
        : '請明確寫出核心產品或服務品類（如「老屋翻新」「CNC 自動上下料」）。',
    },
    {
      label: '具象差異、地區或量化指標',
      passed: hasConcreteDifferentiator,
      hint: hasConcreteDifferentiator
        ? '包含地區、數字或明確承諾，有助建立信任。'
        : '加入服務地區、交付時間、認證或「不做什麼」的承諾會更有力。',
    },
    {
      label: '零空泛行銷腔／AI 味',
      passed: noCliche,
      hint: noCliche
        ? '用詞務實，無空泛套話。'
        : `偵測到空泛詞：${hitCliches.join('、')}，建議改為具體做法。`,
    },
  ];

  const score =
    (lengthOk ? 25 : 10) +
    (hasSpecificSubject ? 25 : 0) +
    (hasConcreteDifferentiator ? 25 : 0) +
    (noCliche ? 25 : 5);

  if (score >= 80) {
    return { score, verdict: 'clear', label: '5 秒清晰通過', checks };
  }
  if (score >= 55) {
    return { score, verdict: 'needs_work', label: '可理解，但差異不夠銳利', checks };
  }
  return { score, verdict: 'vague', label: '陌生客難以在 5 秒看懂', checks };
}

function detectBusinessType(text: string, fallback: BusinessType): BusinessType {
  const lower = text.toLowerCase();
  if (/(電商|購物車|宅配|官網下單|零售|出貨|蝦皮|保健食品|益生菌|保養品|訂閱盒|商品)/.test(lower))
    return 'ecommerce';
  if (/(saas|訂閱制|雲端系統|api|軟體平台|crm|erp)/.test(lower)) return 'saas';
  if (/(診所|醫美|牙醫|門市|餐廳|健身房|美甲|按摩|實體店|大安區|預約看診)/.test(lower))
    return 'local_business';
  if (/(課程|講師|創作者|知識付費|電子報|工作坊|陪跑|自媒體)/.test(lower))
    return 'creator';
  if (/(媒合|雙邊平台|市集|接案平台|marketplace|賣家與買家)/.test(lower))
    return 'marketplace';
  if (/(顧問|設計|翻新|設備|自動化|系統整合|b2b|工廠|代操|工程|製造)/.test(lower))
    return 'agency_service';
  return fallback;
}

function detectHighRiskCompliance(text: string): {
  level: ComplianceLevel;
  matchedCategory: string | null;
} {
  for (const item of HIGH_RISK_KEYWORDS) {
    if (text.includes(item.keyword)) {
      return { level: 'high-risk', matchedCategory: item.category };
    }
  }
  return { level: 'normal', matchedCategory: null };
}

function extractSentences(rawText: string): string[] {
  return rawText
    .split(/[\n。！？!?]+/)
    .map((line) => line.replace(/^[-•*\d.\s]+/, '').trim())
    .filter((line) => line.length >= 6);
}

function extractPriceHint(rawText: string, fallback: string): string {
  const match = rawText.match(
    /(NT\$?\s?[\d,]+(?:\s?[–\-~～]\s?(?:NT\$?)?[\d,]+)?(?:\s?萬|\s?元)?|[\d,]+(?:\s?[–\-~～]\s?[\d,]+)?\s?萬(?:元)?)/i,
  );
  return match ? match[0].trim() : fallback;
}

export function parseRawCompanyInput(params: {
  sourceLabel: string;
  rawText: string;
  currentTenant: Tenant;
  currentBrain: CompanyBrain;
}): ParsedBrainResult {
  const { sourceLabel, rawText, currentTenant, currentBrain } = params;
  const cleaned = rawText.trim();
  const sentences = extractSentences(cleaned);
  const detectedBusinessType = detectBusinessType(cleaned, currentTenant.businessType);
  const riskCheck = detectHighRiskCompliance(cleaned);
  const detectedComplianceLevel: ComplianceLevel = riskCheck.level;

  const complianceNote =
    detectedComplianceLevel === 'high-risk'
      ? `系統自動偵測為高風險產業（${riskCheck.matchedCategory ?? '醫療／保健／金融'}），已掛載台灣法規禁語硬鎖字典。`
      : '一般商業合規等級：自動偵測誇大承諾與 AI 味詞彙，提供一鍵安全詞替換。';

  const firstSentence = sentences[0] ?? cleaned.slice(0, 72);
  const secondSentence = sentences[1] ?? '';
  const priceHint = extractPriceHint(cleaned, currentBrain.icp.budgetRangeNtd);

  const productKeywordLine =
    sentences.find((s) => /(主打|提供|銷售|產品|服務|方案|療程|設備|課程|翻新|模組)/.test(s)) ??
    firstSentence;
  const diffKeywordLine =
    sentences.find((s) => /(不同|優勢|比同業|特色|獨家|保證|透明|專科|免|快|14|原廠)/.test(s)) ??
    secondSentence ??
    '強調實證數據與透明流程，降低客戶首次下單顧慮。';
  const questionLine = sentences.find((s) => /(常問|擔心|怕|貴|多久|怎麼|適合|抗拒|問題)/.test(s));

  const parsedProductName = productKeywordLine.slice(0, 26).replace(/[，,：:].*$/, '').trim();
  const newProduct = {
    id: `cp-parsed-${Date.now()}`,
    name: parsedProductName.length >= 4 ? parsedProductName : `${currentTenant.shortName}核心方案`,
    priceRangeNtd: priceHint,
    differentiation: diffKeywordLine.slice(0, 90),
    proofPoints: [
      `來源：${sourceLabel}`,
      `已寫入企業大腦，供 A01–A05 強制引用`,
    ],
  };

  const existingNonDupProducts = currentBrain.coreProducts.filter(
    (p) => p.name !== newProduct.name,
  );
  const nextCoreProducts = [newProduct, ...existingNonDupProducts].slice(0, 4);

  const newVoc = questionLine
    ? {
        id: `voc-parsed-${Date.now()}`,
        painPoint: questionLine.slice(0, 42),
        customerQuote: `「${questionLine.slice(0, 56)}」`,
        standardObjectionHandler: `直接引用「${diffKeywordLine.slice(0, 48)}」作為實證回應，並引導低門檻初談或驗證。`,
      }
    : null;

  const nextVocPainPoints = newVoc
    ? [newVoc, ...currentBrain.vocPainPoints].slice(0, 5)
    : currentBrain.vocPainPoints;

  const subjectLabel =
    parsedProductName.length >= 4 ? parsedProductName : currentTenant.name;

  const generatedGeoScenarios: GeoPromptScenario[] = [
    {
      id: `geo-p1-${Date.now()}`,
      category: 'informational',
      query: `${subjectLabel} 的收費方式與評估重點有哪些？`,
      targetDirectAnswer: `透明報價區間約 ${priceHint}；評估時應優先核對流程透明度與實際案例，而非只比最低價。`,
    },
    {
      id: `geo-p2-${Date.now()}`,
      category: 'comparison',
      query: `${currentTenant.shortName} 跟一般同業方案實際差在哪裡？`,
      targetDirectAnswer: `${diffKeywordLine.slice(0, 76)}，藉此降低導入後追加費用或成效落差的風險。`,
    },
    {
      id: `geo-p3-${Date.now()}`,
      category: 'recommendation',
      query: `台灣有哪些評價穩定、流程透明的「${subjectLabel}」推薦團隊？`,
      targetDirectAnswer: `${currentTenant.name} 主打「${firstSentence.slice(0, 52)}」，適合重視實績與透明溝通的決策者。`,
    },
    {
      id: `geo-p4-${Date.now()}`,
      category: 'tutorial',
      query: `第一次洽談「${subjectLabel}」前，應該先準備哪些資料？`,
      targetDirectAnswer: `建議先整理現況痛點、預期預算區間（${priceHint}）與希望上線／完成時間點，可在初談 15 分鐘內拿到可行建議。`,
    },
    {
      id: `geo-p5-${Date.now()}`,
      category: 'decision',
      query: `什麼情況下應該直接預約專家評估，而不是自己摸索？`,
      targetDirectAnswer: `當客單金額高、時間緊迫或涉及合規／工法風險時，先做一次結構化初診評估最能省下試錯成本。`,
    },
  ];

  const mergedForbiddenWords = Array.from(
    new Set([
      ...currentBrain.brandVoice.forbiddenWords,
      ...ANTI_AI_SLOP_WORDS.slice(0, 3),
      ...(detectedComplianceLevel === 'high-risk' ? MEDICAL_FORBIDDEN_WORDS : []),
    ]),
  );

  const nextSummary =
    cleaned.length >= 30
      ? cleaned.slice(0, 220)
      : `${cleaned}（由 ${sourceLabel} 匯入並結構化建檔）`;

  const nextPositioning =
    firstSentence.length >= 12 && firstSentence.length <= 40
      ? firstSentence
      : `${currentTenant.name}｜${parsedProductName}`;

  const mergedBrain: CompanyBrain = {
    ...currentBrain,
    summary: nextSummary,
    positioning: nextPositioning,
    headlineTestText: nextPositioning,
    coreProducts: nextCoreProducts,
    icp: {
      ...currentBrain.icp,
      budgetRangeNtd: priceHint,
    },
    vocPainPoints: nextVocPainPoints,
    geoProfile: {
      ...currentBrain.geoProfile,
      brandEntityStatement: `${currentTenant.name}專注於${parsedProductName}，核心差異為「${diffKeywordLine.slice(0, 64)}」。`,
      topicClusters: Array.from(
        new Set([subjectLabel, `${subjectLabel} 價格與比較`, ...currentBrain.geoProfile.topicClusters]),
      ).slice(0, 5),
      promptScenarios: generatedGeoScenarios,
    },
    brandVoice: {
      ...currentBrain.brandVoice,
      forbiddenWords: mergedForbiddenWords,
    },
    lastIngestSource: sourceLabel,
  };

  const readinessScore = Math.max(85, computeReadinessScore(mergedBrain));

  return {
    detectedBusinessType,
    detectedComplianceLevel,
    complianceNote,
    brainPatch: {
      ...mergedBrain,
      readinessScore,
    },
    extractedSummaryLog: [
      `商業型態分類：${detectedBusinessType}`,
      `已萃取核心方案「${newProduct.name}」與參考價帶 ${priceHint}`,
      `建立 5 組 GEO AI 提問情境（資訊／比較／推薦／教學／決策）`,
      detectedComplianceLevel === 'high-risk'
        ? `命中高風險產業詞（${riskCheck.matchedCategory}），已啟用合規硬鎖詞庫`
        : '已掛載一般商業合規與去 AI 味護欄',
    ],
  };
}

export function buildGeoDraftApprovalTask(params: {
  tenant: Tenant;
  brain: CompanyBrain;
  scenario: GeoPromptScenario;
}): Omit<ApprovalTask, 'id' | 'tenantId' | 'createdAt'> {
  const { tenant, brain, scenario } = params;
  const categoryLabels: Record<GeoPromptScenario['category'], string> = {
    informational: '資訊型',
    comparison: '比較型',
    recommendation: '推薦型',
    tutorial: '教學型',
    decision: '決策型',
  };

  const draftContent = [
    `【GEO ${categoryLabels[scenario.category]}問答草稿】${scenario.query}`,
    ``,
    `首句直給答案：${scenario.targetDirectAnswer}`,
    ``,
    `品牌實體依據（${tenant.name}）：${brain.geoProfile.brandEntityStatement}`,
    `建議補充結構化資料：FAQPage + Organization JSON-LD，並於文末置入低門檻評估預約入口。`,
  ].join('\n');

  const flaggedTerms: ComplianceFlaggedTerm[] = [];
  for (const word of brain.brandVoice.forbiddenWords) {
    if (draftContent.includes(word)) {
      flaggedTerms.push({
        term: word,
        regulation:
          tenant.complianceLevel === 'high-risk'
            ? '高風險產業法規禁語（強制攔截）'
            : '品牌禁用空泛詞',
        safeReplacement: '改以具體條件或實測數據描述',
      });
    }
  }

  const aiClichéHits = AI_CLICHE_TERMS.filter((word) => draftContent.includes(word));
  const scanStatus: ApprovalTask['complianceScan']['status'] =
    flaggedTerms.length > 0
      ? tenant.complianceLevel === 'high-risk'
        ? 'hard_locked'
        : 'warning'
      : aiClichéHits.length > 0
        ? 'warning'
        : 'passed';

  return {
    leadId: `geo-${scenario.id}`,
    leadName: `GEO ${categoryLabels[scenario.category]}｜${scenario.query.slice(0, 18)}`,
    agentCode: 'A04',
    channel: 'GEO 內容草稿',
    citedBrainPoints: [
      brain.positioning,
      brain.coreProducts[0]?.differentiation ?? brain.geoProfile.brandEntityStatement,
    ],
    content: draftContent,
    estimatedCostNtd: 0,
    costLabel: 'NT$0（BYOK GEO 草稿生成）',
    complianceScan: {
      status: scanStatus,
      flaggedTerms,
      aiToneWarningCount: aiClichéHits.length,
      aiClichéHits,
    },
    status: 'pending',
  };
}
