import type {
  AdAngleType,
  AdGoal,
  AdPlatform,
  CompanyBrain,
  Tenant,
} from '../types/salespilot';

export interface GeneratedAdVariant {
  angle: AdAngleType;
  angleLabel: string;
  structureNote: string;
  headline: string;
  body: string;
  cta: string;
}

export interface AdGenerationResult {
  engineMode: 'supabase_gemini' | 'make_gemini' | 'structured_local';
  engineNote: string;
  variants: GeneratedAdVariant[];
}

export type EdgeFunctionInvoker = (
  functionName: string,
  body: Record<string, unknown>,
) => Promise<{ ok: boolean; data?: unknown; error?: string; httpStatus?: number }>;

export const AD_PLATFORM_META: Record<
  AdPlatform,
  { label: string; headlineMaxChars: number; bodyMaxChars: number }
> = {
  meta_fb_ig: {
    label: 'Meta FB / IG 廣告',
    headlineMaxChars: 40,
    bodyMaxChars: 220,
  },
  google_search: {
    label: 'Google 搜尋廣告',
    headlineMaxChars: 30,
    bodyMaxChars: 90,
  },
  line_broadcast: {
    label: 'LINE 推廣文案',
    headlineMaxChars: 36,
    bodyMaxChars: 180,
  },
};

export const AD_GOAL_LABELS: Record<AdGoal, string> = {
  lead_inquiry: '拉新客詢價',
  promo_conversion: '促銷轉換',
  pain_awakening: '痛點喚醒',
};

export function getMakeAdGenWebhookUrl(): string {
  return (import.meta.env.VITE_MAKE_AD_GEN_WEBHOOK_URL ?? '').trim();
}

function pickCta(platform: AdPlatform, goal: AdGoal): { a: string; b: string; c: string } {
  if (goal === 'promo_conversion') {
    return {
      a: platform === 'line_broadcast' ? '點此查看本月透明方案' : '立即預約評估名額',
      b: '查看完整費用與項目明細',
      c: '私訊取得同款案例報價',
    };
  }
  if (goal === 'pain_awakening') {
    return {
      a: '領取免費避坑檢核清單',
      b: '花 2 分鐘做初步現況評估',
      c: '看真實客戶前後對照紀錄',
    };
  }
  return {
    a: '立即私訊取得初估建議',
    b: '預約 15 分鐘專人一對一初談',
    c: '查看實際案例與收費結構',
  };
}

function normalizeRemoteVariants(
  rawVariants: Array<Partial<GeneratedAdVariant>>,
  defaultNote: string,
): GeneratedAdVariant[] {
  return rawVariants.slice(0, 3).map((v, idx) => {
    const fallbackAngle: AdAngleType =
      idx === 0 ? 'pain_point' : idx === 1 ? 'contrarian' : 'social_proof';
    const fallbackLabel =
      idx === 0
        ? '切角 A｜痛點直擊型'
        : idx === 1
          ? '切角 B｜反常識破框型'
          : '切角 C｜情境見證型';
    return {
      angle:
        v.angle === 'pain_point' ||
        v.angle === 'contrarian' ||
        v.angle === 'social_proof'
          ? v.angle
          : fallbackAngle,
      angleLabel: String(v.angleLabel ?? fallbackLabel).trim(),
      structureNote: String(v.structureNote ?? defaultNote).trim(),
      headline: String(v.headline ?? '').trim(),
      body: String(v.body ?? '').trim(),
      cta: String(v.cta ?? '立即洽詢').trim(),
    };
  });
}

function buildStructuredVariants(params: {
  tenant: Tenant;
  brain: CompanyBrain;
  platform: AdPlatform;
  goal: AdGoal;
  offerLine: string;
}): GeneratedAdVariant[] {
  const { tenant, brain, platform, goal, offerLine } = params;
  const brand = tenant.name;
  const offer = offerLine.trim() || brain.coreProducts[0]?.name || brain.positioning;
  const priceRule =
    brain.coreProducts[0]?.priceRangeNtd ||
    brain.quoteHandoffRedline.aiQuotableRange ||
    '透明公開評估報價';
  const diff =
    brain.coreProducts[0]?.differentiation ||
    brain.positioning ||
    '流程透明、專人追蹤，降低決策風險';
  const topVoc = brain.vocPainPoints[0];
  const painQuote = topVoc?.painPoint || '預算不透明、擔心做完跟原本說的不一樣';
  const objectionAnswer = topVoc?.standardObjectionHandler || diff;
  const proof =
    brain.coreProducts[0]?.proofPoints[0] ||
    brain.geoProfile.authoritySignals[0] ||
    `${brand}在地團隊透明實績紀錄`;
  const decisionMaker = brain.icp.decisionMaker || '正在評估合適方案的決策者';
  const ctas = pickCta(platform, goal);

  const isGoogle = platform === 'google_search';
  const cleanSentence = (text: string) => text.trim().replace(/[。！!]+$/, '');
  const padAsciiLead = (text: string) =>
    /^[0-9A-Za-z]/.test(text) ? ` ${text}` : text;
  const extractAudienceLabel = (text: string) => {
    const trimmed = text.trim();
    const firstClause = trimmed.split(/[與、，,；;／/]/)[0]?.trim() || trimmed;
    if (firstClause.length <= 18) return firstClause;
    return trimmed.slice(0, 18);
  };
  const normalizeInlinePrice = (text: string) =>
    text
      .trim()
      .replace(/[（(]/g, '，')
      .replace(/[）)]/g, '')
      .replace(/，\s*，/g, '，')
      .replace(/，+$/, '');

  const audienceShort = extractAudienceLabel(decisionMaker);
  const priceRuleInline = normalizeInlinePrice(priceRule);
  const painClean = cleanSentence(painQuote).replace(/^(擔心|怕|最怕)/, '');
  const objectionClean = cleanSentence(objectionAnswer);
  const diffClean = cleanSentence(diff);
  const proofClean = cleanSentence(proof);

  const variantA: GeneratedAdVariant = {
    angle: 'pain_point',
    angleLabel: '切角 A｜痛點直擊型',
    structureNote: '結構：點名受眾焦慮 → 指出踩雷成本 → 直接給透明解方',
    headline: isGoogle
      ? `${offer.slice(0, 14)}｜拒絕隱性加價`
      : `還在擔心「${painClean.slice(0, 14)}」？先看透明評估再決定`,
    body: isGoogle
      ? `${brand}針對${offer}提供清楚區間（${priceRuleInline.slice(0, 26)}），不模糊報價、先評估再決定。`
      : `給${padAsciiLead(decisionMaker)}：\n多數人遲遲不敢開始「${offer}」，不是預算不夠，而是擔心「${painClean}」。\n\n${brand}堅持把流程攤在陽光下：${objectionClean}。\n參考範圍：${priceRule}。不用當場做決定，先拿到書面評估再比較。`,
    cta: ctas.a,
  };

  const variantB: GeneratedAdVariant = {
    angle: 'contrarian',
    angleLabel: '切角 B｜反常識破框型',
    structureNote: '結構：打破產業低價迷思 → 提出真正關鍵指標 → 帶出差異機制',
    headline: isGoogle
      ? `別只比低價｜${brand.slice(0, 12)}透明方案`
      : `評估「${offer.slice(0, 12)}」時，只比報價單總金額反而最容易多花錢`,
    body: isGoogle
      ? `低價常藏漏項。${brand}主打${diffClean.slice(0, 42)}，預約先看明細再決定。`
      : `很多人詢價第一句都先比總價，但真正拉開差距的從來不是開頭數字，而是過程透明與後續負責程度。\n\n${brand}在「${offer}」上的做法與一般同業不同：${diffClean}。\n\n把關鍵細節先核對清楚，比盲目挑最低價更能守住預算與時間。`,
    cta: ctas.b,
  };

  const variantC: GeneratedAdVariant = {
    angle: 'social_proof',
    angleLabel: '切角 C｜情境見證型',
    structureNote: '結構：具體使用情境 → 真實交付憑證 → 低門檻下一步邀請',
    headline: isGoogle
      ? `${brand.slice(0, 10)}實績｜${offer.slice(0, 14)}`
      : `從觀望到放心交付：為什麼${padAsciiLead(audienceShort)}選擇 ${brand}`,
    body: isGoogle
      ? `${proofClean.slice(0, 40)}。專注${offer}，歡迎私訊領取真實案例與費用結構。`
      : `過去許多客戶第一次接觸「${offer}」時，最在意的都是實際交付與售後追蹤。\n\n實際依據：${proofClean}。\n我們在初談階段就會把範圍、時程與參考區間（${priceRuleInline}）講清楚，讓您帶著完整資訊回家討論。`,
    cta: ctas.c,
  };

  return [variantA, variantB, variantC];
}

export async function generateAdVariants(params: {
  tenant: Tenant;
  brain: CompanyBrain;
  platform: AdPlatform;
  goal: AdGoal;
  offerLine: string;
  invokeEdgeFunction?: EdgeFunctionInvoker;
}): Promise<AdGenerationResult> {
  const requestBody: Record<string, unknown> = {
    tenant_key: params.tenant.tenantKey ?? params.tenant.id,
    brand_name: params.tenant.name,
    platform: AD_PLATFORM_META[params.platform].label,
    goal: AD_GOAL_LABELS[params.goal],
    offer: params.offerLine.trim(),
    positioning: params.brain.positioning,
    summary: params.brain.summary,
    pricing_rules: params.brain.quoteHandoffRedline.aiQuotableRange,
    forbidden_words: params.brain.brandVoice.forbiddenWords,
  };

  let fallbackReason: string | null = null;

  // 1. Primary path (LIVE mode): Supabase Edge Function `generate-ad-copy`
  if (params.invokeEdgeFunction) {
    const edgeRes = await params.invokeEdgeFunction('generate-ad-copy', requestBody);
    const edgeData = edgeRes.data as {
      ok?: boolean;
      variants?: Array<Partial<GeneratedAdVariant>>;
      error?: string;
    } | null;

    if (
      edgeRes.ok &&
      edgeData &&
      Array.isArray(edgeData.variants) &&
      edgeData.variants.length >= 3
    ) {
      return {
        engineMode: 'supabase_gemini',
        engineNote:
          '已透過 Supabase Edge Function（generate-ad-copy／Gemini 3.5 Flash Lite）深度生成 3 組差異化切角。',
        variants: normalizeRemoteVariants(
          edgeData.variants,
          '由 Supabase Edge Function 代理 Gemini 深度生成',
        ),
      };
    }

    fallbackReason =
      edgeRes.error ??
      edgeData?.error ??
      'Supabase Edge Function 尚未部署或暫無回應';
  }

  // 2. Secondary optional fallback: Make #3 Webhook if explicitly configured
  const webhookUrl = getMakeAdGenWebhookUrl();
  if (webhookUrl) {
    try {
      const res = await fetch(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...requestBody,
          forbidden_words: params.brain.brandVoice.forbiddenWords.join('、'),
        }),
      });

      if (res.ok) {
        const data = (await res.json().catch(() => null)) as {
          variants?: Array<Partial<GeneratedAdVariant>>;
        } | null;
        if (data && Array.isArray(data.variants) && data.variants.length >= 3) {
          return {
            engineMode: 'make_gemini',
            engineNote: '已透過備援 Make #3 Webhook 代理 Gemini 生成 3 組差異化切角。',
            variants: normalizeRemoteVariants(
              data.variants,
              '由 Make #3 代理 Gemini 依企業大腦深度生成',
            ),
          };
        }
      }
    } catch {
      // Fall through to structured local fallback
    }
  }

  // 3. Honest Final Fallback: Structured Company-Brain Engine
  return {
    engineMode: 'structured_local',
    engineNote: fallbackReason
      ? `真 AI 生成降級，原因為「${fallbackReason}」，已先以快速結構模式（讀取企業大腦真實內容）產出 3 組切角；部署 generate-ad-copy 並設定 GEMINI_API_KEY 後即可啟用真 AI。`
      : '目前為快速結構模式（讀取當前企業大腦真實內容）；登入 LIVE 模式並部署 Supabase Edge Function（generate-ad-copy）即啟用 Gemini 真 AI 深度改寫。',
    variants: buildStructuredVariants(params),
  };
}
