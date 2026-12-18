import type { ComplianceFlaggedTerm, ComplianceLevel } from '../types/salespilot';

export interface ComplianceRuleEntry {
  term: string;
  lawCategory: '醫療法' | '食安法' | '藥事法' | '金融法' | '公平交易法';
  regulation: string;
  safeReplacement: string;
}

export interface AiStyleRuleEntry {
  term: string;
  reason: string;
  plainRewrite: string;
}

export interface ComplianceScanOutput {
  status: 'passed' | 'warning' | 'hard_locked';
  flaggedTerms: ComplianceFlaggedTerm[];
  aiStyleHits: AiStyleRuleEntry[];
  complianceScore: number;
  rewrittenSafeText: string;
  rewrittenFullText: string;
}

/**
 * 台灣高危廣告禁語字典（40 組：涵蓋醫療法、食安法、藥事法、金融法、公平交易法）
 */
export const TAIWAN_COMPLIANCE_DICTIONARY: readonly ComplianceRuleEntry[] = [
  // 醫療法 / 衛福部醫療廣告規範
  {
    term: '根治',
    lawCategory: '醫療法',
    regulation: '醫療法第 86 條（禁止誇大或保證治癒療效）',
    safeReplacement: '依專科醫師評估規劃改善方向',
  },
  {
    term: '治癒',
    lawCategory: '醫療法',
    regulation: '醫療法第 86 條（醫療廣告不得宣稱保證治癒）',
    safeReplacement: '協助改善與追蹤管理',
  },
  {
    term: '100%無痛',
    lawCategory: '醫療法',
    regulation: '醫療法第 86 條（禁止絕對無痛之不實保證）',
    safeReplacement: '依個人耐受度搭配舒緩措施，實際感受因人而異',
  },
  {
    term: '完全無痛',
    lawCategory: '醫療法',
    regulation: '醫療法第 86 條（不得宣稱絕對無痛）',
    safeReplacement: '搭配專業舒緩流程，減少施作不適感',
  },
  {
    term: '無痛',
    lawCategory: '醫療法',
    regulation: '衛福部醫療廣告注意事項（體感因人而異，禁止宣稱無痛）',
    safeReplacement: '相對溫和且搭配舒緩措施',
  },
  {
    term: '零恢復期',
    lawCategory: '醫療法',
    regulation: '衛福部醫療廣告禁止保證用語',
    safeReplacement: '屬非侵入式療程，多數人可正常作息（實際反應依膚質評估）',
  },
  {
    term: '零副作用',
    lawCategory: '醫療法',
    regulation: '醫療法第 86 條（不得隱匿醫療風險或保證零副作用）',
    safeReplacement: '施作前由醫師完整說明可能反應與術後照護',
  },
  {
    term: '永久維持',
    lawCategory: '醫療法',
    regulation: '醫療法第 86 條（禁止誇大維持期限）',
    safeReplacement: '依個人體質與生活作息維持不同期間',
  },
  {
    term: '永久',
    lawCategory: '醫療法',
    regulation: '醫療法第 86 條（禁止保證永久效果）',
    safeReplacement: '長期穩定維持（依個別條件而異）',
  },
  {
    term: '保證見效',
    lawCategory: '醫療法',
    regulation: '醫療法第 86 條（禁止保證醫療結果）',
    safeReplacement: '由專科醫師依個別狀況評估預期改善幅度',
  },
  {
    term: '保證有效',
    lawCategory: '公平交易法',
    regulation: '公平交易法第 21 條／醫療法第 86 條（虛偽不實或保證效果）',
    safeReplacement: '依實測數據與個別條件規劃合適方案',
  },
  {
    term: '回春',
    lawCategory: '醫療法',
    regulation: '衛福部醫療廣告誇大用語規範',
    safeReplacement: '維持肌膚緊緻與彈潤狀態',
  },
  {
    term: '換膚再生',
    lawCategory: '醫療法',
    regulation: '醫療法第 86 條（涉及誇大生理再生效能）',
    safeReplacement: '溫和代謝角質與調理膚質',
  },
  {
    term: '買一送一',
    lawCategory: '醫療法',
    regulation: '醫療法第 86 條（醫療機構禁止以贈送或促銷招攬）',
    safeReplacement: '依單次透明公開費用提供門診評估',
  },
  {
    term: '免費體驗療程',
    lawCategory: '醫療法',
    regulation: '醫療法第 86 條（醫療廣告禁止不當促銷招攬）',
    safeReplacement: '預約專科醫師一對一初診諮詢',
  },
  {
    term: '術後立即可見奇蹟',
    lawCategory: '醫療法',
    regulation: '醫療法第 86 條（誇大療效用語）',
    safeReplacement: '實際變化時間依個人代謝與療程設計而定',
  },

  // 食安法 / 藥事法（保健食品與化妝品）
  {
    term: '療效',
    lawCategory: '食安法',
    regulation: '食安法第 28 條（食品不得標示或宣傳醫療效能）',
    safeReplacement: '日常營養補給與生理機能調節',
  },
  {
    term: '抗癌',
    lawCategory: '藥事法',
    regulation: '食安法第 28 條／藥事法第 69 條（嚴禁宣稱防癌抗癌）',
    safeReplacement: '維持日常防護力與健康狀態',
  },
  {
    term: '防癌',
    lawCategory: '藥事法',
    regulation: '食安法第 28 條／藥事法第 69 條（嚴禁宣稱預防癌症）',
    safeReplacement: '補充日常抗氧化營養素',
  },
  {
    term: '降血壓',
    lawCategory: '食安法',
    regulation: '食安法第 28 條（食品不得宣稱改變血壓等醫療效能）',
    safeReplacement: '配合均衡飲食協助日常循環保養',
  },
  {
    term: '降血糖',
    lawCategory: '食安法',
    regulation: '食安法第 28 條（食品不得宣稱調節血糖醫療效能）',
    safeReplacement: '協助日常飲食管理與代謝補給',
  },
  {
    term: '降血脂',
    lawCategory: '食安法',
    regulation: '食安法第 28 條（未獲小綠人認證不得宣稱調節血脂）',
    safeReplacement: '搭配運動與清淡飲食維持日常健康',
  },
  {
    term: '消炎',
    lawCategory: '藥事法',
    regulation: '藥事法第 69 條（非藥品禁止宣稱消炎止痛）',
    safeReplacement: '舒緩肌膚不適感與維持穩定',
  },
  {
    term: '消腫',
    lawCategory: '藥事法',
    regulation: '食安法第 28 條／藥事法（禁止食品或化妝品宣稱消腫）',
    safeReplacement: '協助維持輕盈舒適狀態',
  },
  {
    term: '排毒',
    lawCategory: '食安法',
    regulation: '食安法第 28 條（涉及誇大生理排毒機能）',
    safeReplacement: '幫助維持消化道機能與順暢',
  },
  {
    term: '燃脂',
    lawCategory: '食安法',
    regulation: '食安法第 28 條（食品禁止宣稱減肥燃脂效能）',
    safeReplacement: '搭配規律運動與飲食控制的營養補充',
  },
  {
    term: '瘦身神奇',
    lawCategory: '食安法',
    regulation: '食安法第 28 條（誇大易生誤解之減重宣稱）',
    safeReplacement: '協助日常體態飲食管理',
  },
  {
    term: '豐胸',
    lawCategory: '食安法',
    regulation: '食安法第 28 條（禁止宣稱改變身體外觀器官）',
    safeReplacement: '補充女性日常滋養成分',
  },
  {
    term: '壯陽',
    lawCategory: '藥事法',
    regulation: '食安法第 28 條／藥事法（禁止宣稱性功能療效）',
    safeReplacement: '滋補強身、維持日常體力與精神',
  },
  {
    term: '改善過敏體質',
    lawCategory: '食安法',
    regulation: '食安法第 28 條（未獲健康食品核准禁止宣稱調整過敏體質）',
    safeReplacement: '調整日常營養攝取、維持良好保護力',
  },

  // 金融法 / 投信投顧與金管會廣告規範
  {
    term: '穩賺不賠',
    lawCategory: '金融法',
    regulation: '金融消費者保護法／投信投顧法（禁止保證獲利或免除風險）',
    safeReplacement: '投資均有波動風險，申購前應詳閱公開說明書與風險等級',
  },
  {
    term: '保本',
    lawCategory: '金融法',
    regulation: '金管會金融廣告規範（非保本型商品嚴禁宣稱保本）',
    safeReplacement: '以穩健資產配置控制下檔波動（仍具市場風險）',
  },
  {
    term: '保息',
    lawCategory: '金融法',
    regulation: '金管會金融廣告規範（禁止保證固定配息率）',
    safeReplacement: '配息率不代表報酬率，依當期實際公告為準',
  },
  {
    term: '保證獲利',
    lawCategory: '金融法',
    regulation: '證券投資信託及顧問法（嚴禁保證收益）',
    safeReplacement: '依據歷史回測模型評估風險報酬比',
  },
  {
    term: '零風險',
    lawCategory: '金融法',
    regulation: '金融消費者保護法（不得誤導為無風險商品）',
    safeReplacement: '採取分批控管機制以降低單一風險',
  },
  {
    term: '翻倍獲利',
    lawCategory: '金融法',
    regulation: '金管會廣告規範（禁止誇大預期報酬）',
    safeReplacement: '追求中長期紀律成長目標',
  },

  // 公平交易法絕對比較詞
  {
    term: '絕對第一',
    lawCategory: '公平交易法',
    regulation: '公平交易法第 21 條（無客觀第三方數據不得宣稱絕對最高級）',
    safeReplacement: '深受在地客戶信賴並公開真實案例數據',
  },
  {
    term: '全國第一',
    lawCategory: '公平交易法',
    regulation: '公平交易法第 21 條（缺乏客觀查證來源之最高級用語）',
    safeReplacement: '累積超過百件台灣在地實績案例',
  },
  {
    term: '保證最低價',
    lawCategory: '公平交易法',
    regulation: '公平交易法第 21 條（難以舉證之絕對價格承諾）',
    safeReplacement: '費用項目透明拆解，簽約前清楚列示明細',
  },
  {
    term: '立即根除',
    lawCategory: '醫療法',
    regulation: '醫療法第 86 條（禁止誇大立即根除效果）',
    safeReplacement: '依專業評估分階段處理與追蹤',
  },
];

/**
 * AI 腔調與反感銷售痕跡偵測清單
 */
export const AI_TONE_CLICHE_RULES: readonly AiStyleRuleEntry[] = [
  {
    term: '首先',
    reason: 'AI 條列模板腔（過於生硬說教）',
    plainRewrite: '第一步先確認',
  },
  {
    term: '其次',
    reason: 'AI 條列模板腔',
    plainRewrite: '接著看',
  },
  {
    term: '最後',
    reason: 'AI 結尾模板腔',
    plainRewrite: '另外提醒',
  },
  {
    term: '總的來說',
    reason: '典型 AI 翻譯腔收尾',
    plainRewrite: '簡單講',
  },
  {
    term: '總而言之',
    reason: '空泛總結 AI 腔',
    plainRewrite: '重點是',
  },
  {
    term: '不僅如此',
    reason: '僵硬 AI 過渡語',
    plainRewrite: '除此之外',
  },
  {
    term: '賦能',
    reason: '空泛行銷術語（零具體意義）',
    plainRewrite: '協助團隊實際做到',
  },
  {
    term: '無縫整合',
    reason: 'AI 常見空泛套話',
    plainRewrite: '直接串接既有流程',
  },
  {
    term: '一站式解決方案',
    reason: '過度泛濫的行銷空話',
    plainRewrite: '從初談到交付由單一窗口負責',
  },
  {
    term: '重新定義',
    reason: '誇張 AI 行銷腔',
    plainRewrite: '用更務實的方式改善',
  },
  {
    term: '最後倒數 3 名',
    reason: '高壓假稀缺銷售話術，易引發台灣客反感',
    plainRewrite: '本週尚有 3 個可預約時段，歡迎依行程挑選',
  },
  {
    term: '全自動放著不管',
    reason: '過度承諾且違反人機協作原則',
    plainRewrite: 'AI 負責初篩草稿，關鍵決策與報價由您把關',
  },
  {
    term: '不僅',
    reason: '常見「不僅…更…」AI 句式，建議改寫更直接',
    plainRewrite: '除了',
  },
];

export function scanComplianceAndTone(
  text: string,
  complianceLevel: ComplianceLevel,
  customForbiddenWords: string[] = [],
): ComplianceScanOutput {
  const flaggedTerms: ComplianceFlaggedTerm[] = [];
  const matchedTermSet = new Set<string>();

  // Sort longer terms first so "100%無痛" matches before "無痛"
  const sortedDict = [...TAIWAN_COMPLIANCE_DICTIONARY].sort(
    (a, b) => b.term.length - a.term.length,
  );

  for (const rule of sortedDict) {
    if (text.includes(rule.term) && !matchedTermSet.has(rule.term)) {
      // Avoid double-flagging a shorter substring already covered by a longer match
      const coveredByLonger = Array.from(matchedTermSet).some((existing) =>
        existing.includes(rule.term),
      );
      if (coveredByLonger) continue;

      matchedTermSet.add(rule.term);
      flaggedTerms.push({
        term: rule.term,
        regulation: `${rule.lawCategory}｜${rule.regulation}`,
        safeReplacement: rule.safeReplacement,
      });
    }
  }

  for (const customWord of customForbiddenWords) {
    const trimmed = customWord.trim();
    if (!trimmed || matchedTermSet.has(trimmed)) continue;
    const coveredByExisting = Array.from(matchedTermSet).some((existing) =>
      existing.includes(trimmed),
    );
    if (coveredByExisting) continue;

    if (text.includes(trimmed)) {
      matchedTermSet.add(trimmed);
      flaggedTerms.push({
        term: trimmed,
        regulation:
          complianceLevel === 'high-risk'
            ? '企業大腦高風險禁用詞（強制攔截）'
            : '企業大腦自訂禁用詞',
        safeReplacement: '改以具體事實與客觀條件描述',
      });
    }
  }

  const aiStyleHits: AiStyleRuleEntry[] = [];
  const matchedAiSet = new Set<string>();
  const sortedAiRules = [...AI_TONE_CLICHE_RULES].sort(
    (a, b) => b.term.length - a.term.length,
  );

  for (const aiRule of sortedAiRules) {
    if (text.includes(aiRule.term) && !matchedAiSet.has(aiRule.term)) {
      const covered = Array.from(matchedAiSet).some((existing) =>
        existing.includes(aiRule.term),
      );
      if (covered) continue;
      matchedAiSet.add(aiRule.term);
      aiStyleHits.push(aiRule);
    }
  }

  let rewrittenSafeText = text;
  for (const hit of flaggedTerms) {
    rewrittenSafeText = rewrittenSafeText.split(hit.term).join(hit.safeReplacement);
  }

  let rewrittenFullText = rewrittenSafeText;
  for (const aiHit of aiStyleHits) {
    rewrittenFullText = rewrittenFullText.split(aiHit.term).join(aiHit.plainRewrite);
  }

  let status: ComplianceScanOutput['status'] = 'passed';
  if (flaggedTerms.length > 0) {
    status = complianceLevel === 'high-risk' ? 'hard_locked' : 'warning';
  } else if (aiStyleHits.length > 0) {
    status = 'warning';
  }

  const penalty = flaggedTerms.length * 24 + aiStyleHits.length * 8;
  const complianceScore = Math.max(10, 100 - penalty);

  return {
    status,
    flaggedTerms,
    aiStyleHits,
    complianceScore,
    rewrittenSafeText,
    rewrittenFullText,
  };
}
