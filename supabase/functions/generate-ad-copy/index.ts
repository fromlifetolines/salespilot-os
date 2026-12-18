// Supabase Edge Function: generate-ad-copy
// 安全代理呼叫 Gemini (gemini-3.5-flash-lite) 產出 3 組符合 Meta Andromeda 反重複原則之廣告切角
// 嚴格使用伺服器端環境變數 Deno.env.get("GEMINI_API_KEY")，絕不暴露於前端。

const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

interface AdGenRequestBody {
  tenant_key?: string;
  brand_name?: string;
  platform?: string;
  goal?: string;
  offer?: string;
  positioning?: string;
  summary?: string;
  pricing_rules?: string;
  forbidden_words?: string[] | string;
}

interface AdVariantOutput {
  angle: 'pain_point' | 'contrarian' | 'social_proof';
  angleLabel: string;
  structureNote: string;
  headline: string;
  body: string;
  cta: string;
}

function jsonResponse(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...CORS_HEADERS,
      'Content-Type': 'application/json; charset=utf-8',
    },
  });
}

Deno.serve(async (req: Request): Promise<Response> => {
  // Handle CORS preflight cleanly
  if (req.method === 'OPTIONS') {
    return new Response('ok', { status: 200, headers: CORS_HEADERS });
  }

  if (req.method !== 'POST') {
    return jsonResponse(
      { ok: false, error: '請求方法不支援，僅接受 POST 呼叫。' },
      405,
    );
  }

  const geminiApiKey = Deno.env.get('GEMINI_API_KEY')?.trim();
  if (!geminiApiKey) {
    return jsonResponse(
      {
        ok: false,
        error:
          '後端尚未設定 GEMINI_API_KEY，請先執行 supabase secrets set GEMINI_API_KEY=... 後重試。',
      },
      503,
    );
  }

  let payload: AdGenRequestBody;
  try {
    payload = (await req.json()) as AdGenRequestBody;
  } catch {
    return jsonResponse(
      { ok: false, error: '請求格式錯誤，請傳送合法 JSON 內容。' },
      400,
    );
  }

  const brandName = (payload.brand_name ?? '').trim();
  const offer = (payload.offer ?? '').trim();
  if (!brandName || !offer) {
    return jsonResponse(
      { ok: false, error: '缺少必要欄位（brand_name 或 offer），請補齊後重試。' },
      400,
    );
  }

  const forbiddenList = Array.isArray(payload.forbidden_words)
    ? payload.forbidden_words.join('、')
    : (payload.forbidden_words ?? '').trim();

  const systemPrompt = [
    '你是台灣資深效能廣告策略師，專精高客單服務與中小企業轉單文案。',
    '請嚴格遵守 2026 Meta Andromeda 素材反重複原則，產出 3 組結構與敘事角度完全不同的繁體中文廣告文案：',
    '1. angle="pain_point"（切角 A｜痛點直擊型）：點名具體焦慮與踩雷成本，直接給透明解法。',
    '2. angle="contrarian"（切角 B｜反常識破框型）：打破低價迷思，點出內行人才知道的關鍵比較標準。',
    '3. angle="social_proof"（切角 C｜情境見證型）：描繪真實決策情境與可驗證實績，提供低門檻下一步。',
    '硬性規範：',
    '- 僅輸出合法 JSON 物件，格式固定為 {"variants":[{"angle":"pain_point|contrarian|social_proof","angleLabel":"...","structureNote":"...","headline":"...","body":"...","cta":"..."}]}。',
    '- 全篇講人話、務實具象，禁止任何 Emoji、驚嘆號濫用與空泛 AI 詞彙（如賦能、無縫整合、一站式解決方案、重新定義）。',
    forbiddenList
      ? `- 絕對禁止出現以下禁語黑名單（含變體）：${forbiddenList}。`
      : '- 嚴格遵守台灣醫療法、食安法與公平交易法，禁止保證療效、絕對第一等違規誇大用語。',
  ].join('\n');

  const userPrompt = [
    `品牌名稱：${brandName}`,
    `投放平台：${payload.platform ?? 'Meta FB / IG 廣告'}`,
    `行銷目標：${payload.goal ?? '拉新客詢價'}`,
    `本次推廣主打：${offer}`,
    `一句話定位：${payload.positioning ?? '未提供'}`,
    `服務介紹與優勢：${payload.summary ?? '未提供'}`,
    `報價原則：${payload.pricing_rules ?? '公開透明評估'}`,
  ].join('\n');

  try {
    const geminiRes = await fetch(
      'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${geminiApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: 'gemini-3.5-flash-lite',
          response_format: { type: 'json_object' },
          temperature: 0.7,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt },
          ],
        }),
      },
    );

    if (!geminiRes.ok) {
      const errDetail = await geminiRes.text().catch(() => '');
      return jsonResponse(
        {
          ok: false,
          error: `Gemini API 呼叫失敗（HTTP ${geminiRes.status}），請檢查 GEMINI_API_KEY 或額度設定。`,
          detail: errDetail.slice(0, 300),
        },
        502,
      );
    }

    const geminiJson = (await geminiRes.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const rawContent = geminiJson.choices?.[0]?.message?.content ?? '';

    const parsed = JSON.parse(rawContent) as {
      variants?: Array<Partial<AdVariantOutput>>;
    };

    if (!Array.isArray(parsed.variants) || parsed.variants.length < 3) {
      return jsonResponse(
        {
          ok: false,
          error: 'Gemini 回傳格式未滿 3 組切角，請重試一次。',
        },
        502,
      );
    }

    const fallbackAngles: Array<{
      angle: AdVariantOutput['angle'];
      label: string;
    }> = [
      { angle: 'pain_point', label: '切角 A｜痛點直擊型' },
      { angle: 'contrarian', label: '切角 B｜反常識破框型' },
      { angle: 'social_proof', label: '切角 C｜情境見證型' },
    ];

    const variants: AdVariantOutput[] = parsed.variants.slice(0, 3).map((v, i) => ({
      angle:
        v.angle === 'pain_point' ||
        v.angle === 'contrarian' ||
        v.angle === 'social_proof'
          ? v.angle
          : fallbackAngles[i].angle,
      angleLabel: String(v.angleLabel ?? fallbackAngles[i].label).trim(),
      structureNote: String(
        v.structureNote ?? '由 Supabase Edge Function 代理 Gemini 3.5 Flash Lite 深度生成',
      ).trim(),
      headline: String(v.headline ?? '').trim(),
      body: String(v.body ?? '').trim(),
      cta: String(v.cta ?? '立即私訊評估').trim(),
    }));

    return jsonResponse({
      ok: true,
      model: 'gemini-3.5-flash-lite',
      tenant_key: payload.tenant_key ?? 'demo_01',
      variants,
    });
  } catch (err) {
    return jsonResponse(
      {
        ok: false,
        error: `生成廣告文案過程發生例外：${
          err instanceof Error ? err.message : '未知錯誤'
        }`,
      },
      500,
    );
  }
});
