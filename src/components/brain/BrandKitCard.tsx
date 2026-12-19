import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  ImagePlus,
  RotateCcw,
  Save,
  Trash2,
} from 'lucide-react';
import { useViewMode } from '../../contexts/ViewModeContext';
import {
  BRAND_PRESETS,
  buildCopyableVoicePrompt,
  buildVoiceMatrix,
  compressLogoImageToDataUrl,
  DEFAULT_BRAND_KIT,
  evaluateBrandKitWcag,
  FONT_ALLOWLIST,
  normalizeBrandKit,
  parseCssTokensText,
  sanitizeHex,
} from '../../services/brandKit';
import type { LiveDispatchResult } from '../../services/supabaseAdapter';
import type {
  BrandFontKey,
  BrandKit,
  BrandKitPresetId,
  BrandLogoAsset,
  BrandVoiceAxes,
  Tenant,
} from '../../types/salespilot';

interface BrandKitCardProps {
  tenant: Tenant;
  isLiveMode: boolean;
  saving?: boolean;
  onSaveBrandKit: (kit: BrandKit) => Promise<LiveDispatchResult>;
  onSaveLogo: (asset: BrandLogoAsset) => Promise<LiveDispatchResult>;
  onDeleteLogo: () => Promise<LiveDispatchResult>;
}

const VOICE_AXIS_META: ReadonlyArray<{
  key: keyof BrandVoiceAxes;
  leftLabel: string;
  rightLabel: string;
}> = [
  { key: 'formality', leftLabel: '正式', rightLabel: '口語' },
  { key: 'accessibility', leftLabel: '專家', rightLabel: '白話' },
  { key: 'sharpness', leftLabel: '犀利', rightLabel: '內斂' },
  { key: 'warmth', leftLabel: '理性', rightLabel: '感性' },
  { key: 'modernity', leftLabel: '傳統', rightLabel: '創新' },
];

function formatKb(bytes?: number): string {
  if (!bytes || !Number.isFinite(bytes)) return '';
  return `${Math.max(1, Math.round(bytes / 1024))}KB`;
}

export function BrandKitCard({
  tenant,
  isLiveMode,
  saving = false,
  onSaveBrandKit,
  onSaveLogo,
  onDeleteLogo,
}: BrandKitCardProps) {
  const { isExpertView } = useViewMode();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [draft, setDraft] = useState<BrandKit>(() =>
    normalizeBrandKit(tenant.brandKit),
  );
  const [preferredText, setPreferredText] = useState(() =>
    (tenant.brandKit?.preferredTerms ?? []).join('、'),
  );
  const [avoidedText, setAvoidedText] = useState(() =>
    (tenant.brandKit?.avoidedTerms ?? []).join('、'),
  );
  const [tokenPaste, setTokenPaste] = useState('');
  const [extractedColors, setExtractedColors] = useState<string[]>([]);
  const [logoStatus, setLogoStatus] = useState<{ ok: boolean; text: string } | null>(
    null,
  );
  const [saveNotice, setSaveNotice] = useState<LiveDispatchResult | null>(null);
  const [copiedPrompt, setCopiedPrompt] = useState(false);

  useEffect(() => {
    const normalized = normalizeBrandKit(tenant.brandKit);
    setDraft(normalized);
    setPreferredText(normalized.preferredTerms.join('、'));
    setAvoidedText(normalized.avoidedTerms.join('、'));
    setSaveNotice(null);
    setLogoStatus(null);
  }, [tenant.id, tenant.brandKit]);

  const wcag = useMemo(
    () => evaluateBrandKitWcag(draft.primaryHex, draft.accentHex),
    [draft.primaryHex, draft.accentHex],
  );
  const headingMeta = FONT_ALLOWLIST[draft.headingFontKey];
  const bodyMeta = FONT_ALLOWLIST[draft.bodyFontKey];
  const voiceMatrix = useMemo(
    () => buildVoiceMatrix(draft.voiceAxes),
    [draft.voiceAxes],
  );

  const handleSelectPreset = (presetId: BrandKitPresetId) => {
    const preset = BRAND_PRESETS[presetId].kit;
    setDraft((prev) => ({
      ...prev,
      ...preset,
      voiceAxes: { ...preset.voiceAxes },
    }));
    setSaveNotice(null);
  };

  const handleResetDefault = () => {
    setDraft({ ...DEFAULT_BRAND_KIT, voiceAxes: { ...DEFAULT_BRAND_KIT.voiceAxes } });
    setPreferredText('');
    setAvoidedText('');
    setSaveNotice(null);
  };

  const splitTerms = (raw: string) =>
    raw
      .split(/[、,，\n]+/)
      .map((s) => s.trim())
      .filter(Boolean);

  const handleSave = async () => {
    const safeKit: BrandKit = {
      ...draft,
      primaryHex: sanitizeHex(draft.primaryHex, '#09090B'),
      accentHex: sanitizeHex(draft.accentHex, '#2563EB'),
      preferredTerms: splitTerms(preferredText),
      avoidedTerms: splitTerms(avoidedText),
    };
    const res = await onSaveBrandKit(safeKit);
    setSaveNotice(res);
  };

  const handleCopyPrompt = async () => {
    const text = buildCopyableVoicePrompt(tenant.name, {
      ...draft,
      preferredTerms: splitTerms(preferredText),
      avoidedTerms: splitTerms(avoidedText),
    });
    try {
      await navigator.clipboard.writeText(text);
      setCopiedPrompt(true);
      window.setTimeout(() => setCopiedPrompt(false), 1800);
    } catch {
      setSaveNotice({
        ok: false,
        message: '複製失敗，瀏覽器未授權剪貼簿權限，請手動選取文字複製。',
      });
    }
  };

  const handleParseTokens = () => {
    const parsed = parseCssTokensText(tokenPaste);
    setExtractedColors(parsed.colors);
    if (parsed.suggestedFontKey) {
      setDraft((prev) => ({ ...prev, headingFontKey: parsed.suggestedFontKey! }));
    }
  };

  const handleLogoFileChange = async (file: File) => {
    setLogoStatus(null);
    const compressed = await compressLogoImageToDataUrl(file);
    if (!compressed.ok || !compressed.asset) {
      setLogoStatus({
        ok: false,
        text: compressed.error ?? 'Logo 上傳失敗，請改用 PNG / WebP / JPG 後重試。',
      });
      return;
    }
    const saveRes = await onSaveLogo(compressed.asset);
    const sizeInfo =
      compressed.asset.originalBytes && compressed.asset.compressedBytes
        ? `（${formatKb(compressed.asset.originalBytes)} → ${formatKb(
            compressed.asset.compressedBytes,
          )}）`
        : '';
    setLogoStatus({
      ok: saveRes.ok,
      text: `${saveRes.message}${sizeInfo}`,
    });
  };

  const handleRemoveLogo = async () => {
    const res = await onDeleteLogo();
    setLogoStatus({ ok: res.ok, text: res.message });
  };

  return (
    <section aria-label="品牌視覺與語氣設定" className="grid grid-cols-1 gap-6 xl:grid-cols-12">
      {/* Left Controls (7 cols) */}
      <div className="sp-card space-y-5 p-5 xl:col-span-7">
        <div className="flex flex-wrap items-start justify-between gap-2 border-b border-hairline pb-3">
          <div>
            <h2 className="text-[16px] font-semibold text-ink">
              {isExpertView ? 'Brand Kit 對外交付套件' : '品牌視覺與說話語氣'}
            </h2>
            <p className="mt-0.5 text-[12px] text-ink-muted">
              {isExpertView
                ? '色票與字體僅套用於樣張預覽與 A4 HTML/PDF 月報，不影響後台單色介面秩序。'
                : '設定後的配色、字體、Logo 與語氣，只套用在匯出給客戶看的戰報與樣張。'}
            </p>
          </div>
          {isExpertView && (
            <span className="sp-watermark">
              {isLiveMode ? 'TENANTS.BRAND_KIT' : 'DEMO_LOCAL'}
            </span>
          )}
        </div>

        {/* 3 Style Presets */}
        <div>
          <span className="mb-2 block text-[12px] font-medium text-ink">
            一鍵風格預設
          </span>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {(Object.keys(BRAND_PRESETS) as BrandKitPresetId[]).map((id) => {
              const preset = BRAND_PRESETS[id];
              const active = draft.presetId === id;
              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => handleSelectPreset(id)}
                  className={`flex min-h-[58px] flex-col items-start justify-between rounded-sm border p-3 text-left transition-colors active:scale-[0.98] ${
                    active
                      ? 'border-primary bg-surface-1 ring-1 ring-primary'
                      : 'border-hairline bg-canvas hover:bg-surface-1'
                  }`}
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <span className="text-[13px] font-semibold text-ink">
                      {preset.label}
                    </span>
                    <span className="inline-flex items-center gap-1" aria-hidden="true">
                      <span
                        className="h-3 w-3 rounded-xs border border-hairline"
                        style={{ backgroundColor: preset.kit.primaryHex }}
                      />
                      <span
                        className="h-3 w-3 rounded-xs border border-hairline"
                        style={{ backgroundColor: preset.kit.accentHex }}
                      />
                    </span>
                  </div>
                  <span className="mt-1 text-[11px] text-ink-muted">
                    {preset.summary}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Logo Upload (PNG / WebP / JPG only, SVG blocked) */}
        <div className="rounded-sm border border-hairline bg-surface-1 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-[12px] font-semibold text-ink">
                品牌 Logo（選填）
              </div>
              <p className="mt-0.5 text-[11px] text-ink-muted">
                僅接受 PNG / WebP / JPG（自動壓縮至寬度 400px、120KB 以內；拒絕 SVG 以防安全風險）。
              </p>
            </div>
            <div className="flex items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/webp,image/jpeg"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void handleLogoFileChange(f);
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="sp-btn-secondary min-h-[44px] md:min-h-[34px]"
              >
                <ImagePlus className="h-3.5 w-3.5" />
                {tenant.brandLogo ? '更換 Logo' : '上傳 Logo'}
              </button>
              {tenant.brandLogo && (
                <button
                  type="button"
                  onClick={() => void handleRemoveLogo()}
                  className="sp-btn-danger min-h-[44px] md:min-h-[34px]"
                  aria-label="移除品牌 Logo"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  移除
                </button>
              )}
            </div>
          </div>

          {logoStatus && (
            <p
              role="status"
              className={`mt-2 text-[12px] font-medium ${
                logoStatus.ok ? 'text-semantic-success' : 'text-semantic-error'
              }`}
            >
              {logoStatus.text}
            </p>
          )}
        </div>

        {/* Expert-only: Hex Custom, WCAG Metrics & CSS Token Paste Parser */}
        {isExpertView && (
          <div className="space-y-4 rounded-sm border border-hairline bg-surface-1 p-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="bk-primary-hex"
                  className="mb-1 block text-[12px] font-medium text-ink"
                >
                  主色碼 Primary Hex
                </label>
                <input
                  id="bk-primary-hex"
                  type="text"
                  value={draft.primaryHex}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, primaryHex: e.target.value }))
                  }
                  className="min-h-[44px] w-full rounded-sm border border-hairline-strong bg-canvas px-3 text-[16px] mono-metric md:min-h-[36px] md:text-[13px]"
                />
              </div>
              <div>
                <label
                  htmlFor="bk-accent-hex"
                  className="mb-1 block text-[12px] font-medium text-ink"
                >
                  強調色碼 Accent Hex
                </label>
                <input
                  id="bk-accent-hex"
                  type="text"
                  value={draft.accentHex}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, accentHex: e.target.value }))
                  }
                  className="min-h-[44px] w-full rounded-sm border border-hairline-strong bg-canvas px-3 text-[16px] mono-metric md:min-h-[36px] md:text-[13px]"
                />
              </div>
              <div>
                <label
                  htmlFor="bk-heading-font"
                  className="mb-1 block text-[12px] font-medium text-ink"
                >
                  標題字體鍵值（白名單）
                </label>
                <select
                  id="bk-heading-font"
                  value={draft.headingFontKey}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      headingFontKey: e.target.value as BrandFontKey,
                    }))
                  }
                  className="min-h-[44px] w-full rounded-sm border border-hairline-strong bg-canvas px-3 text-[16px] md:min-h-[36px] md:text-[13px]"
                >
                  {(Object.keys(FONT_ALLOWLIST) as BrandFontKey[]).map((key) => (
                    <option key={key} value={key}>
                      {key} — {FONT_ALLOWLIST[key].label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label
                  htmlFor="bk-body-font"
                  className="mb-1 block text-[12px] font-medium text-ink"
                >
                  內文字體鍵值（白名單）
                </label>
                <select
                  id="bk-body-font"
                  value={draft.bodyFontKey}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      bodyFontKey: e.target.value as BrandFontKey,
                    }))
                  }
                  className="min-h-[44px] w-full rounded-sm border border-hairline-strong bg-canvas px-3 text-[16px] md:min-h-[36px] md:text-[13px]"
                >
                  {(Object.keys(FONT_ALLOWLIST) as BrandFontKey[]).map((key) => (
                    <option key={key} value={key}>
                      {key} — {FONT_ALLOWLIST[key].label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* 3-Layer WCAG Report */}
            <div className="grid grid-cols-1 gap-2 text-[11px] sm:grid-cols-3">
              <div className="rounded-xs border border-hairline bg-canvas px-2.5 py-2">
                <div className="text-ink-subtle">白底文字對比</div>
                <div className="mono-metric mt-0.5 font-semibold text-ink">
                  {wcag.textOnWhiteRatio}:1{' '}
                  {wcag.textOnWhitePassNormal ? '（達標）' : '（退回 #09090B）'}
                </div>
              </div>
              <div className="rounded-xs border border-hairline bg-canvas px-2.5 py-2">
                <div className="text-ink-subtle">按鈕自動墨色</div>
                <div className="mono-metric mt-0.5 font-semibold text-ink">
                  {wcag.buttonTextHex} ({wcag.buttonContrastRatio}:1)
                </div>
              </div>
              <div className="rounded-xs border border-hairline bg-canvas px-2.5 py-2">
                <div className="text-ink-subtle">紙本分隔線</div>
                <div className="mono-metric mt-0.5 font-semibold text-ink">
                  {wcag.dividerOnWhiteRatio}:1{' '}
                  {wcag.dividerPassPrint ? '（達標）' : '（退回 #18181B）'}
                </div>
              </div>
            </div>

            {/* CSS Token Paste Extractor */}
            <div>
              <label
                htmlFor="bk-css-paste"
                className="mb-1 block text-[12px] font-medium text-ink"
              >
                貼上既有 CSS `:root` / Token 規範萃取色票（選填）
              </label>
              <div className="flex flex-col gap-2 sm:flex-row">
                <textarea
                  id="bk-css-paste"
                  rows={2}
                  value={tokenPaste}
                  onChange={(e) => setTokenPaste(e.target.value)}
                  placeholder=":root { --brand: #1D4ED8; --font: 'Noto Serif TC'; }"
                  className="w-full rounded-sm border border-hairline-strong bg-canvas p-2.5 text-[16px] mono-metric md:text-[12px]"
                />
                <button
                  type="button"
                  onClick={handleParseTokens}
                  className="sp-btn-secondary min-h-[44px] shrink-0 md:min-h-[36px]"
                >
                  萃取色票
                </button>
              </div>
              {extractedColors.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {extractedColors.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => setDraft((prev) => ({ ...prev, primaryHex: hex }))}
                      className="inline-flex items-center gap-1.5 rounded-xs border border-hairline bg-canvas px-2 py-1 text-[11px] mono-metric hover:bg-surface-2"
                    >
                      <span
                        className="h-3 w-3 rounded-xs border border-hairline"
                        style={{ backgroundColor: hex }}
                      />
                      {hex}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* 5-Axis Voice Mixer Sliders */}
        <div className="space-y-3 border-t border-hairline pt-4">
          <div className="flex items-center justify-between">
            <h3 className="text-[14px] font-semibold text-ink">
              5 軸品牌語氣混音台（1–10）
            </h3>
            <span className="mono-metric text-[11px] text-ink-subtle">中性基準 5.5</span>
          </div>

          <div className="space-y-3">
            {VOICE_AXIS_META.map((axis) => {
              const val = draft.voiceAxes[axis.key];
              return (
                <div key={axis.key}>
                  <div className="flex items-center justify-between text-[12px]">
                    <span className="font-medium text-ink">{axis.leftLabel}</span>
                    <span className="mono-metric text-[11px] text-ink-muted">{val} / 10</span>
                    <span className="font-medium text-ink">{axis.rightLabel}</span>
                  </div>
                  <div className="relative mt-1 flex items-center">
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute left-1/2 h-3 w-px -translate-x-1/2 bg-hairline-strong"
                    />
                    <input
                      type="range"
                      min={1}
                      max={10}
                      step={1}
                      aria-label={`${axis.leftLabel}與${axis.rightLabel}程度`}
                      value={val}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          voiceAxes: {
                            ...prev.voiceAxes,
                            [axis.key]: Number(e.target.value),
                          },
                        }))
                      }
                      className="relative z-10 h-7 w-full accent-primary"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Expert-only: Terms & 5-Context Matrix */}
        {isExpertView && (
          <div className="space-y-4 border-t border-hairline pt-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="bk-preferred"
                  className="mb-1 block text-[12px] font-medium text-ink"
                >
                  偏好用詞（以頓號或逗號分隔，選填）
                </label>
                <input
                  id="bk-preferred"
                  type="text"
                  value={preferredText}
                  onChange={(e) => setPreferredText(e.target.value)}
                  placeholder="例：透明評估、專人追蹤、實測基準"
                  className="min-h-[44px] w-full rounded-sm border border-hairline-strong bg-canvas px-3 text-[16px] md:min-h-[36px] md:text-[13px]"
                />
              </div>
              <div>
                <label
                  htmlFor="bk-avoided"
                  className="mb-1 block text-[12px] font-medium text-ink"
                >
                  避免用詞（紅筆校對提示，選填）
                </label>
                <input
                  id="bk-avoided"
                  type="text"
                  value={avoidedText}
                  onChange={(e) => setAvoidedText(e.target.value)}
                  placeholder="例：賦能、一站式、神級、超划算"
                  className="min-h-[44px] w-full rounded-sm border border-hairline-strong bg-canvas px-3 text-[16px] md:min-h-[36px] md:text-[13px]"
                />
              </div>
            </div>

            <div className="overflow-x-auto rounded-sm border border-hairline">
              <table className="w-full border-collapse text-left text-[12px]">
                <thead>
                  <tr className="border-b border-hairline bg-surface-1 text-[11px] font-semibold text-ink-muted">
                    <th className="px-3 py-2">使用情境</th>
                    <th className="px-3 py-2">語氣與寫作指導</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-hairline">
                  {voiceMatrix.map((row) => (
                    <tr key={row.context}>
                      <td className="whitespace-nowrap px-3 py-2 font-medium text-ink">
                        {row.context}
                      </td>
                      <td className="px-3 py-2 text-ink-muted">{row.guidance}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {saveNotice && (
          <div
            role="status"
            className={`flex items-center gap-2 rounded-sm border px-3 py-2 text-[12px] ${
              saveNotice.ok
                ? 'border-semantic-success/30 bg-semantic-success-bg text-semantic-success'
                : 'border-semantic-error-border bg-semantic-error-bg text-semantic-error'
            }`}
          >
            {saveNotice.ok && <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />}
            <span>{saveNotice.message}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-hairline pt-4">
          <button
            type="button"
            onClick={handleResetDefault}
            className="sp-btn-secondary min-h-[44px] md:min-h-[36px]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            重設為預設黑白
          </button>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleCopyPrompt()}
              className="sp-btn-secondary min-h-[44px] md:min-h-[36px]"
            >
              {copiedPrompt ? (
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

            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSave()}
              className="sp-btn-primary min-h-[44px] md:min-h-[36px]"
            >
              <Save className="h-3.5 w-3.5" />
              {saving ? '正在儲存品牌設定...' : '儲存品牌設定'}
            </button>
          </div>
        </div>
      </div>

      {/* Right Column: Live @container A4 Deliverable Preview (5 cols) */}
      <div className="sp-card p-5 xl:col-span-5">
        <div className="flex items-center justify-between border-b border-hairline pb-3">
          <span className="text-[13px] font-semibold text-ink">
            對外交付樣張預覽（A4）
          </span>
          <span className="text-[11px] text-ink-subtle">僅影響匯出文件</span>
        </div>

        <div className="mt-4 [container-type:inline-size]">
          <div
            className="min-h-[380px] border border-hairline p-6 transition-colors"
            style={{
              backgroundColor: headingMeta.paperBg,
              color: wcag.safeTextHex,
              fontFamily: bodyMeta.cssFamily,
              borderRadius: `${headingMeta.radiusPx}px`,
            }}
          >
            <div
              className="flex items-end justify-between gap-3 border-b-2 pb-4"
              style={{ borderColor: wcag.safePrintDividerHex }}
            >
              <div>
                {tenant.brandLogo?.dataUrl ? (
                  <img
                    src={tenant.brandLogo.dataUrl}
                    alt={`${tenant.name} Logo`}
                    className="mb-2 block max-h-9 max-w-[140px] object-contain"
                  />
                ) : (
                  <div className="mono-metric mb-1 text-[10px] uppercase tracking-widest opacity-60">
                    MONTHLY BRIEF
                  </div>
                )}
                <h3
                  className="text-[18px] font-semibold tracking-tight"
                  style={{ fontFamily: headingMeta.cssFamily }}
                >
                  {tenant.name}
                </h3>
                <p className="mt-0.5 text-[12px] opacity-75">
                  {tenant.industry}｜月度雙軌營運摘要
                </p>
              </div>
              <div className="mono-metric text-right text-[11px] opacity-65">
                A4 樣張
              </div>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-3">
              <div className="rounded-xs border border-hairline bg-canvas/80 p-3">
                <div className="text-[11px] opacity-70">標題風格</div>
                <div
                  className="mt-1 text-[14px] font-semibold"
                  style={{ fontFamily: headingMeta.cssFamily }}
                >
                  {BRAND_PRESETS[draft.presetId].label}
                </div>
              </div>
              <div className="rounded-xs border border-hairline bg-canvas/80 p-3">
                <div className="text-[11px] opacity-70">主要行動按鈕</div>
                <span
                  className="mt-1.5 inline-flex rounded-xs px-2.5 py-1 text-[11px] font-medium"
                  style={{
                    backgroundColor: wcag.primaryHex,
                    color: wcag.buttonTextHex,
                  }}
                >
                  查看完整月報
                </span>
              </div>
            </div>

            <div className="mt-5 space-y-2 text-[12px] leading-relaxed opacity-85">
              <div
                className="font-semibold"
                style={{ fontFamily: headingMeta.cssFamily }}
              >
                語氣預覽示例
              </div>
              <p>
                {draft.voiceAxes.accessibility >= 7
                  ? '這個月的重點很清楚：先停掉零轉換花費，把預算留在已經驗證會成交的來源。'
                  : '本期對帳顯示平台歸因與實收口徑具差異，建議依保本 CPA 門檻調整預算配置。'}
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
