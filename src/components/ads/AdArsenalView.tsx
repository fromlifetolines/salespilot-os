import { useState } from 'react';
import {
  BookmarkPlus,
  Check,
  CheckCircle2,
  Copy,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  Wand2,
} from 'lucide-react';
import { useViewMode } from '../../contexts/ViewModeContext';
import { getIndustryTemplate } from '../../data/industryTemplates';
import {
  buildCopyableVoicePrompt,
  detectAvoidedTerms,
  normalizeBrandKit,
} from '../../services/brandKit';
import {
  AD_GOAL_LABELS,
  AD_PLATFORM_META,
  generateAdVariants,
  type EdgeFunctionInvoker,
  type GeneratedAdVariant,
} from '../../services/adGenerator';
import { scanComplianceAndTone } from '../../services/complianceEngine';
import type { LiveDispatchResult } from '../../services/supabaseAdapter';
import type {
  AdCampaignItem,
  AdGoal,
  AdPlatform,
  TenantWorkspaceBundle,
} from '../../types/salespilot';

interface AdArsenalViewProps {
  bundle: TenantWorkspaceBundle;
  isLiveMode: boolean;
  onInvokeEdgeFunction?: EdgeFunctionInvoker;
  onSaveCampaign: (
    item: Omit<AdCampaignItem, 'id' | 'tenantKey' | 'createdAt'>,
  ) => Promise<LiveDispatchResult>;
  onDeleteCampaign: (campaignId: string) => Promise<LiveDispatchResult>;
}

const PLATFORMS: AdPlatform[] = ['meta_fb_ig', 'google_search', 'line_broadcast'];
const GOALS: AdGoal[] = ['lead_inquiry', 'promo_conversion', 'pain_awakening'];

export function AdArsenalView({
  bundle,
  isLiveMode,
  onInvokeEdgeFunction,
  onSaveCampaign,
  onDeleteCampaign,
}: AdArsenalViewProps) {
  const { isExpertView } = useViewMode();
  const { tenant, brain } = bundle;
  const savedCampaigns = bundle.adCampaigns ?? [];
  const hasEdgeInvoker = Boolean(isLiveMode && onInvokeEdgeFunction);
  const industryTemplate = getIndustryTemplate(tenant.industryKey);
  const brandKit = normalizeBrandKit(tenant.brandKit);
  const [copiedVoicePrompt, setCopiedVoicePrompt] = useState(false);

  const handleCopyVoicePrompt = async () => {
    try {
      await navigator.clipboard.writeText(
        buildCopyableVoicePrompt(tenant.name, brandKit),
      );
      setCopiedVoicePrompt(true);
      window.setTimeout(() => setCopiedVoicePrompt(false), 1800);
    } catch {
      setActionNotice({
        ok: false,
        message: '複製語氣指令失敗，瀏覽器未授權剪貼簿權限，請改至「0. 企業大腦」手動複製。',
      });
    }
  };

  const [platform, setPlatform] = useState<AdPlatform>('meta_fb_ig');
  const [goal, setGoal] = useState<AdGoal>('lead_inquiry');
  const [offerLine, setOfferLine] = useState<string>('');

  const [generating, setGenerating] = useState(false);
  const [engineMode, setEngineMode] = useState<
    'supabase_gemini' | 'make_gemini' | 'structured_local'
  >(hasEdgeInvoker ? 'supabase_gemini' : 'structured_local');
  const [engineNote, setEngineNote] = useState<string>(
    hasEdgeInvoker
      ? '已連線 Supabase Edge Function（generate-ad-copy），產出時將優先呼叫 Gemini 3.5 Flash Lite 深度改寫。'
      : '目前為快速結構模式（讀取當前企業大腦真實內容）；登入 LIVE 模式即可呼叫 Supabase Edge Function 啟用 Gemini 真 AI。',
  );
  const [variants, setVariants] = useState<GeneratedAdVariant[]>([]);
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);
  const [copiedUtmIdx, setCopiedUtmIdx] = useState<number | null>(null);
  const [savingIdx, setSavingIdx] = useState<number | null>(null);
  const [actionNotice, setActionNotice] = useState<LiveDispatchResult | null>(null);

  const platformMeta = AD_PLATFORM_META[platform];

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (generating) return;
    setGenerating(true);
    setActionNotice(null);

    const result = await generateAdVariants({
      tenant,
      brain,
      platform,
      goal,
      offerLine,
      invokeEdgeFunction: onInvokeEdgeFunction,
    });

    setVariants(result.variants);
    setEngineMode(result.engineMode);
    setEngineNote(result.engineNote);
    setGenerating(false);
  };

  const handleCopyVariant = async (variant: GeneratedAdVariant, idx: number) => {
    const fullText = `${variant.headline}\n\n${variant.body}\n\nCTA：${variant.cta}`;
    try {
      await navigator.clipboard.writeText(fullText);
      setCopiedIdx(idx);
      window.setTimeout(() => setCopiedIdx(null), 2000);
    } catch {
      setActionNotice({
        ok: false,
        message: '複製失敗，瀏覽器未授權剪貼簿權限，請手動選取文案複製。',
      });
    }
  };

  const handleApplySafeRewrite = (idx: number, safeHeadline: string, safeBody: string) => {
    setVariants((prev) =>
      prev.map((item, i) =>
        i === idx ? { ...item, headline: safeHeadline, body: safeBody } : item,
      ),
    );
  };

  const getAngleUtmContent = (angle: GeneratedAdVariant['angle']): string => {
    if (angle === 'contrarian') return 'angle_b';
    if (angle === 'social_proof') return 'angle_c';
    return 'angle_a';
  };

  const buildUtmQuery = (variant: GeneratedAdVariant): string => {
    const utmSource =
      platform === 'google_search'
        ? 'google'
        : platform === 'line_broadcast'
          ? 'line'
          : 'meta';
    const utmMedium = platform === 'google_search' ? 'cpc' : platform === 'line_broadcast' ? 'oa_message' : 'paid_social';
    const campaignSlug = `${tenant.tenantKey ?? tenant.id}_${goal}`
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, '_');
    const utmContent = getAngleUtmContent(variant.angle);
    return `?utm_source=${encodeURIComponent(utmSource)}&utm_medium=${encodeURIComponent(utmMedium)}&utm_campaign=${encodeURIComponent(campaignSlug)}&utm_content=${encodeURIComponent(utmContent)}`;
  };

  const handleCopyUtm = async (variant: GeneratedAdVariant, idx: number) => {
    const utmQuery = buildUtmQuery(variant);
    try {
      await navigator.clipboard.writeText(utmQuery);
      setCopiedUtmIdx(idx);
      window.setTimeout(() => setCopiedUtmIdx(null), 1800);
    } catch {
      setActionNotice({
        ok: false,
        message: '複製 UTM 失敗，瀏覽器未授權剪貼簿權限，請手動複製網址參數。',
      });
    }
  };

  const handleSaveVariant = async (variant: GeneratedAdVariant, idx: number) => {
    if (savingIdx !== null) return;
    setSavingIdx(idx);
    setActionNotice(null);
    const res = await onSaveCampaign({
      platform,
      goal,
      angle: variant.angle,
      angleLabel: variant.angleLabel,
      headline: variant.headline,
      body: variant.body,
      cta: variant.cta,
      utmContent: getAngleUtmContent(variant.angle),
      status: 'ready',
    });
    setSavingIdx(null);
    setActionNotice(res);
  };

  const handleDeleteSaved = async (campaignId: string) => {
    setActionNotice(null);
    const res = await onDeleteCampaign(campaignId);
    setActionNotice(res);
  };

  return (
    <div className="mx-auto w-full max-w-[1440px] space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-hairline pb-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            {isExpertView && (
              <>
                <span className="mono-metric text-[11px] font-semibold tracking-wider text-ink-subtle">
                  2. AD ARSENAL
                </span>
                <span className="sp-badge border border-hairline bg-canvas text-ink-muted mono-metric">
                  Meta Andromeda 反重複 3 切角
                </span>
              </>
            )}
          </div>
          <h1 className="mt-1 text-[24px] font-semibold tracking-[-0.025em] text-ink">
            廣告彈藥庫
          </h1>
          <p className="mt-1 text-[13px] text-ink-muted">
            {isExpertView
              ? `自動讀取「${tenant.name}」的企業大腦與禁語黑名單（${brain.brandVoice.forbiddenWords.length} 個），強制產出 3 組結構截然不同的廣告文案。`
              : `依「${tenant.name}」的品牌資料與禁語規則，一次產出 3 組不同說法的廣告文案。`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="sp-badge border border-hairline bg-surface-1 text-ink-muted">
            已套用品牌語氣
          </span>
          <button
            type="button"
            onClick={() => void handleCopyVoicePrompt()}
            className="sp-btn-secondary min-h-[38px] px-3 text-[12px] md:min-h-[32px]"
          >
            {copiedVoicePrompt ? (
              <>
                <Check className="h-3.5 w-3.5 text-semantic-success" />
                已複製語氣指令
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                複製語氣指令
              </>
            )}
          </button>
          {isExpertView && (
            <span
              className={`sp-badge border mono-metric ${
                engineMode === 'supabase_gemini'
                  ? 'border-semantic-success/30 bg-semantic-success-bg text-semantic-success'
                  : 'border-hairline bg-surface-1 text-ink-muted'
              }`}
            >
              {engineMode === 'supabase_gemini'
                ? 'Supabase Edge · Gemini 3.5'
                : engineMode === 'make_gemini'
                  ? 'Make #3 · Gemini 備援'
                  : '快速結構模式（無私鑰直連）'}
            </span>
          )}
        </div>
      </div>

      {/* Left Config + Right 3-Angle Output Split */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Config Panel (4 cols) */}
        <section
          aria-label="廣告生成條件設定"
          className="sp-card h-fit p-5 lg:col-span-4"
        >
          <div className="border-b border-hairline pb-3">
            <h2 className="text-[15px] font-semibold text-ink">推廣參數設定</h2>
            <p className="mt-1 text-[12px] text-ink-muted">
              只需輸入 1 句主打內容，系統自動套用當前企業大腦與合規黑名單。
            </p>
          </div>

          <form onSubmit={handleGenerate} className="mt-4 space-y-4">
            {/* Platform Selector */}
            <div>
              <span className="mb-1.5 block text-[12px] font-medium text-ink">投放平台</span>
              <div className="grid grid-cols-1 gap-1.5">
                {PLATFORMS.map((p) => (
                  <button
                    key={p}
                    type="button"
                    aria-pressed={platform === p}
                    onClick={() => setPlatform(p)}
                    className={`flex min-h-[40px] items-center justify-between rounded-sm border px-3 text-[13px] font-medium transition-transform active:scale-[0.98] ${
                      platform === p
                        ? 'border-primary bg-primary text-on-primary'
                        : 'border-hairline bg-canvas text-ink hover:bg-surface-1'
                    }`}
                  >
                    <span>{AD_PLATFORM_META[p].label}</span>
                    {isExpertView && (
                      <span className="mono-metric text-[11px] opacity-80">
                        主標 &lt;= {AD_PLATFORM_META[p].headlineMaxChars} 字
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </div>

            {/* Goal Selector */}
            <div>
              <span className="mb-1.5 block text-[12px] font-medium text-ink">行銷目標</span>
              <div className="grid grid-cols-3 gap-1.5">
                {GOALS.map((g) => (
                  <button
                    key={g}
                    type="button"
                    aria-pressed={goal === g}
                    onClick={() => setGoal(g)}
                    className={`min-h-[38px] rounded-sm border px-2 text-[12px] font-medium transition-transform active:scale-[0.98] ${
                      goal === g
                        ? 'border-primary bg-surface-1 text-ink ring-1 ring-primary'
                        : 'border-hairline bg-canvas text-ink-muted hover:text-ink'
                    }`}
                  >
                    {AD_GOAL_LABELS[g]}
                  </button>
                ))}
              </div>
            </div>

            {/* Main Offer Sentence */}
            <div>
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <label htmlFor="ad-offer-input" className="text-[12px] font-medium text-ink">
                  本次推廣主打（1 句話）
                </label>
                {brain.coreProducts[0] && (
                  <button
                    type="button"
                    onClick={() => setOfferLine(brain.coreProducts[0].name)}
                    className="text-[11px] font-medium text-accent-action hover:underline"
                  >
                    帶入主力服務
                  </button>
                )}
              </div>
              <textarea
                id="ad-offer-input"
                rows={3}
                required
                value={offerLine}
                onChange={(e) => setOfferLine(e.target.value)}
                placeholder={industryTemplate.adOfferPlaceholder}
                className="w-full rounded-sm border border-hairline-strong bg-canvas p-3 text-[16px] leading-relaxed text-ink md:text-[13px]"
              />
            </div>

            {/* Synced Brain Summary */}
            <div className="rounded-md border border-hairline bg-surface-1 p-3 text-[12px] space-y-1.5">
              <div className="font-semibold text-ink">已載入企業大腦約束</div>
              <div className="text-ink-muted line-clamp-2">
                定位：{brain.positioning}
              </div>
              <div className="text-ink-muted">
                禁語黑名單：
                <span className="mono-metric font-medium text-semantic-error">
                  {brain.brandVoice.forbiddenWords.slice(0, 6).join('、') || '無'}
                  {brain.brandVoice.forbiddenWords.length > 6 ? '…' : ''}
                </span>
              </div>
            </div>

            <button
              type="submit"
              disabled={generating || !offerLine.trim()}
              aria-disabled={generating || !offerLine.trim()}
              className="sp-btn-primary min-h-[44px] w-full md:min-h-[38px]"
            >
              <Sparkles className="h-4 w-4" />
              {generating ? '正在依企業大腦生成 3 組切角...' : '產出 3 組高差異化廣告切角'}
            </button>

            <p className="text-[11px] leading-relaxed text-ink-subtle">{engineNote}</p>
          </form>
        </section>

        {/* Right Output Panel: 3 Realistic Ad Preview Cards (8 cols) */}
        <section aria-label="3 組高差異化廣告切角預覽" className="space-y-4 lg:col-span-8">
          {actionNotice && (
            <div
              role="status"
              className={`flex items-center gap-2 rounded-sm border px-3 py-2.5 text-[12px] font-medium ${
                actionNotice.ok
                  ? 'border-semantic-success/30 bg-semantic-success-bg text-semantic-success'
                  : 'border-semantic-error-border bg-semantic-error-bg text-semantic-error'
              }`}
            >
              {actionNotice.ok ? (
                <CheckCircle2 className="h-4 w-4 shrink-0" />
              ) : (
                <ShieldAlert className="h-4 w-4 shrink-0" />
              )}
              <span>{actionNotice.message}</span>
            </div>
          )}

          {variants.length === 0 ? (
            <div className="sp-card p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline pb-3">
                <div>
                  <h2 className="text-[15px] font-semibold text-ink">
                    等待產出 3 組差異化切角
                  </h2>
                  <p className="mt-0.5 text-[12px] text-ink-muted">
                    左側輸入 1 句推廣主打並點擊生成後，此區將產出 3 張可複製、可驗合規的廣告預覽卡。
                  </p>
                </div>
                {isExpertView && (
                  <span className="sp-watermark">ANDROMEDA 3-ANGLE</span>
                )}
              </div>

              <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3">
                {[
                  {
                    code: 'ANGLE A',
                    title: isExpertView ? '切角 A · 痛點直擊' : '說法一｜痛點直擊',
                    desc: '直接點出客戶目前最常卡關的問題，搭配具體改善方向。',
                    sample: '標題／痛點開場／單一行動呼籲',
                  },
                  {
                    code: 'ANGLE B',
                    title: isExpertView ? '切角 B · 反常識破框' : '說法二｜打破誤區',
                    desc: '拆解常見誤區或低效做法，建立專業對比吸引點擊。',
                    sample: '反問標題／誤區對比／差異說明',
                  },
                  {
                    code: 'ANGLE C',
                    title: isExpertView ? '切角 C · 情境見證' : '說法三｜真實情境',
                    desc: '用真實交付場景與流程透明度降低陌生客防備心。',
                    sample: '情境描述／關鍵步驟／風險承諾',
                  },
                ].map((slot) => (
                  <div
                    key={slot.code}
                    className="flex min-h-[240px] flex-col justify-between rounded-sm border border-dashed border-hairline-strong bg-surface-1 p-4"
                  >
                    <div>
                      {isExpertView && (
                        <span className="sp-watermark">{slot.code}</span>
                      )}
                      <h3 className="mt-1 text-[14px] font-semibold text-ink">
                        {slot.title}
                      </h3>
                      <p className="mt-1.5 text-[12px] leading-relaxed text-ink-muted">
                        {slot.desc}
                      </p>
                      <div className="mt-4 space-y-2" aria-hidden="true">
                        <div className="h-3 w-4/5 rounded-xs bg-hairline/70" />
                        <div className="h-2.5 w-full rounded-xs bg-hairline/50" />
                        <div className="h-2.5 w-2/3 rounded-xs bg-hairline/50" />
                      </div>
                    </div>
                    <div className="mt-4 border-t border-dashed border-hairline pt-2.5 text-[11px] text-ink-subtle">
                      {slot.sample}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {variants.map((variant, idx) => {
                const combinedText = `${variant.headline}\n${variant.body}`;
                const scan = scanComplianceAndTone(
                  combinedText,
                  tenant.complianceLevel,
                  brain.brandVoice.forbiddenWords,
                );
                const headlineScan = scanComplianceAndTone(
                  variant.headline,
                  tenant.complianceLevel,
                  brain.brandVoice.forbiddenWords,
                );
                const bodyScan = scanComplianceAndTone(
                  variant.body,
                  tenant.complianceLevel,
                  brain.brandVoice.forbiddenWords,
                );
                const hasRisk = scan.flaggedTerms.length > 0;
                const avoidedHits = detectAvoidedTerms(
                  combinedText,
                  brandKit.avoidedTerms,
                );
                const headlineOver = variant.headline.length > platformMeta.headlineMaxChars;
                const bodyOver = variant.body.length > platformMeta.bodyMaxChars;

                return (
                  <article
                    key={variant.angle}
                    className={`rounded-md border bg-canvas p-5 ${
                      hasRisk ? 'border-semantic-error' : 'border-hairline'
                    }`}
                  >
                    {/* Card Header */}
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline pb-3">
                      <div>
                        <span className="mono-metric text-[12px] font-semibold text-ink">
                          {variant.angleLabel}
                        </span>
                        <p className="mt-0.5 text-[11px] text-ink-subtle">
                          {variant.structureNote}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`sp-badge border mono-metric ${
                            headlineOver
                              ? 'border-semantic-warning/30 bg-semantic-warning-bg text-semantic-warning'
                              : 'border-hairline bg-surface-1 text-ink-muted'
                          }`}
                        >
                          主標 {variant.headline.length}/{platformMeta.headlineMaxChars} 字
                        </span>
                        <span
                          className={`sp-badge border mono-metric ${
                            bodyOver
                              ? 'border-semantic-warning/30 bg-semantic-warning-bg text-semantic-warning'
                              : 'border-hairline bg-surface-1 text-ink-muted'
                          }`}
                        >
                          內文 {variant.body.length}/{platformMeta.bodyMaxChars} 字
                        </span>
                      </div>
                    </div>

                    {/* Realistic Social Ad Preview Mockup */}
                    <div className="mt-4 rounded-md border border-hairline bg-surface-1 p-4">
                      <div className="flex items-center justify-between text-[11px] text-ink-subtle">
                        <span className="font-semibold text-ink">
                          {tenant.name} · 贊助廣告預覽
                        </span>
                        <span className="mono-metric">{platformMeta.label}</span>
                      </div>

                      <h3 className="mt-2.5 text-[15px] font-semibold leading-snug text-ink">
                        {variant.headline}
                      </h3>

                      <p className="mt-2 whitespace-pre-line text-[13px] leading-relaxed text-ink-muted">
                        {variant.body}
                      </p>

                      <div className="mt-4 flex items-center justify-between rounded-sm border border-hairline bg-canvas px-3 py-2">
                        <span className="text-[11px] text-ink-subtle">
                          {AD_GOAL_LABELS[goal]}
                        </span>
                        <span className="rounded-xs bg-primary px-3 py-1 text-[12px] font-medium text-on-primary">
                          {variant.cta}
                        </span>
                      </div>
                    </div>

                    {/* Live Forbidden-Word Compliance Banner */}
                    <div className="mt-3 space-y-2">
                      {avoidedHits.length > 0 && (
                        <div className="rounded-sm border border-semantic-warning/40 bg-semantic-warning-bg px-3 py-2 text-[12px] text-semantic-warning">
                          <strong>校對紅筆提示：</strong>偵測到品牌設定的避免用詞「
                          {avoidedHits.join('、')}」，建議手動調整語氣後再發布。
                        </div>
                      )}
                      {hasRisk ? (
                        <div className="rounded-sm border border-semantic-error-border bg-semantic-error-bg p-3 text-[12px] text-semantic-error">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1.5 font-semibold">
                              <ShieldAlert className="h-3.5 w-3.5" />
                              踩到禁語黑名單（{scan.flaggedTerms.length} 個違規詞）
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                handleApplySafeRewrite(
                                  idx,
                                  headlineScan.rewrittenFullText,
                                  bodyScan.rewrittenFullText,
                                )
                              }
                              className="inline-flex h-[28px] items-center gap-1 rounded-xs border border-hairline-strong bg-canvas px-2.5 text-[11px] font-semibold text-ink hover:bg-surface-1"
                            >
                              <Wand2 className="h-3 w-3 text-accent-action" />
                              套用安全替換詞
                            </button>
                          </div>
                          <ul className="mt-1.5 space-y-0.5 text-[11px]">
                            {scan.flaggedTerms.map((hit) => (
                              <li key={hit.term}>
                                • 命中「{hit.term}」→ 建議改為：{hit.safeReplacement}
                              </li>
                            ))}
                          </ul>
                        </div>
                      ) : (
                        <div className="flex items-center gap-1.5 rounded-sm border border-semantic-success/30 bg-semantic-success-bg px-3 py-1.5 text-[12px] font-medium text-semantic-success">
                          <ShieldCheck className="h-3.5 w-3.5" />
                          禁語黑名單與台灣廣告合規掃描通過
                        </div>
                      )}
                    </div>

                    {/* Actions */}
                    <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => void handleCopyUtm(variant, idx)}
                        className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-sm border border-transparent bg-transparent px-3 text-[12px] font-medium text-ink-muted transition-[transform,opacity,background-color] hover:bg-surface-2 hover:text-ink active:scale-[0.98] md:h-[34px] md:min-h-0"
                        title={buildUtmQuery(variant)}
                      >
                        {copiedUtmIdx === idx ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-semantic-success" />
                            <span className="mono-metric text-semantic-success">Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" />
                            複製 UTM 尾綴
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => void handleCopyVariant(variant, idx)}
                        className="sp-btn-secondary min-h-[44px] text-[12px] md:h-[34px] md:min-h-0"
                      >
                        {copiedIdx === idx ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-semantic-success" />
                            已複製文案
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" />
                            一鍵複製
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        disabled={savingIdx === idx}
                        aria-disabled={savingIdx === idx}
                        onClick={() => void handleSaveVariant(variant, idx)}
                        className="sp-btn-primary min-h-[44px] text-[12px] md:h-[34px] md:min-h-0"
                      >
                        <BookmarkPlus className="h-3.5 w-3.5" />
                        {savingIdx === idx
                          ? '正在收藏...'
                          : isLiveMode
                            ? '收藏至雲端彈藥庫'
                            : '收藏至彈藥庫（DEMO）'}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {/* Saved Ad Campaigns Library */}
          <section aria-label="歷史收藏彈藥庫" className="sp-card p-5">
            <div className="flex items-center justify-between border-b border-hairline pb-3">
              <h2 className="text-[15px] font-semibold text-ink">
                歷史收藏彈藥庫（{savedCampaigns.length}）
              </h2>
              <span className="mono-metric text-[11px] text-ink-subtle">
                {isLiveMode ? 'Supabase ad_campaigns' : '本機 DEMO 儲存'}
              </span>
            </div>

            {savedCampaigns.length === 0 ? (
              <p className="mt-3 text-[12px] text-ink-muted">
                尚未收藏任何廣告文案。生成 3 組切角後點擊「收藏至彈藥庫」，即可保留供下週輪換素材。
              </p>
            ) : (
              <div className="mt-3 space-y-2.5">
                {savedCampaigns.map((camp) => (
                  <div
                    key={camp.id}
                    className="rounded-md border border-hairline bg-surface-1 p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="sp-badge border border-hairline bg-canvas text-ink mono-metric">
                          {AD_PLATFORM_META[camp.platform]?.label ?? camp.platform}
                        </span>
                        <span className="text-[12px] font-semibold text-ink">
                          {camp.angleLabel}
                        </span>
                        <span className="mono-metric text-[11px] text-ink-subtle">
                          {camp.createdAt}
                        </span>
                      </div>
                      <button
                        type="button"
                        aria-label={`移除收藏文案 ${camp.headline}`}
                        onClick={() => void handleDeleteSaved(camp.id)}
                        className="inline-flex h-7 w-7 items-center justify-center rounded-xs text-ink-subtle hover:bg-semantic-error-bg hover:text-semantic-error"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <div className="mt-1.5 text-[13px] font-semibold text-ink">
                      {camp.headline}
                    </div>
                    <p className="mt-1 line-clamp-2 text-[12px] text-ink-muted">{camp.body}</p>
                  </div>
                ))}
              </div>
            )}
          </section>
        </section>
      </div>
    </div>
  );
}
