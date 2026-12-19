import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  Download,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import { useViewMode } from '../../contexts/ViewModeContext';
import {
  resolveFramerContrastPalette,
  validateDecodedPixelBudget,
  validateScreenshotFileFull,
  type CalloutPin,
  type FramerFitMode,
  type FramerLayout,
} from '../../services/screenshotFramer';
import type { Tenant } from '../../types/salespilot';

interface LoadedSlotImage {
  objectUrl: string;
  width: number;
  height: number;
  fileName: string;
}

interface ScreenshotFramerTabProps {
  tenants: Tenant[];
}

const DEFAULT_PINS: CalloutPin[] = [
  { id: 1, enabled: false, xPct: 24, yPct: 30, label: '重點 1' },
  { id: 2, enabled: false, xPct: 55, yPct: 50, label: '重點 2' },
  { id: 3, enabled: false, xPct: 76, yPct: 70, label: '重點 3' },
];

export function ScreenshotFramerTab({ tenants }: ScreenshotFramerTabProps) {
  const { isExpertView } = useViewMode();

  const [layout, setLayout] = useState<FramerLayout>('browser');
  const [fitMode, setFitMode] = useState<FramerFitMode>('contain');
  const [exportPreset, setExportPreset] = useState<'1920x1080' | '1200x1500'>('1920x1080');
  const [bgChoice, setBgChoice] = useState<string>('#FAFAFA');
  const [captionTitle, setCaptionTitle] = useState('');
  const [captionSubtitle, setCaptionSubtitle] = useState('');
  const [pins, setPins] = useState<CalloutPin[]>(DEFAULT_PINS);
  const [slotA, setSlotA] = useState<LoadedSlotImage | null>(null);
  const [slotB, setSlotB] = useState<LoadedSlotImage | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);

  const slotARef = useRef<LoadedSlotImage | null>(null);
  const slotBRef = useRef<LoadedSlotImage | null>(null);
  const inputARef = useRef<HTMLInputElement>(null);
  const inputBRef = useRef<HTMLInputElement>(null);

  slotARef.current = slotA;
  slotBRef.current = slotB;

  // Revoke object URLs strictly on unmount to avoid memory leaks
  useEffect(() => {
    return () => {
      if (slotARef.current) URL.revokeObjectURL(slotARef.current.objectUrl);
      if (slotBRef.current) URL.revokeObjectURL(slotBRef.current.objectUrl);
    };
  }, []);

  const palette = useMemo(() => resolveFramerContrastPalette(bgChoice), [bgChoice]);

  const bgSwatches = useMemo(() => {
    const base = [
      { label: '淺灰 #FAFAFA', hex: '#FAFAFA' },
      { label: '純白 #FFFFFF', hex: '#FFFFFF' },
      { label: '深墨 #171717', hex: '#171717' },
    ];
    const tenantColor = tenants.find((t) => t.brandKit?.primaryHex)?.brandKit?.primaryHex;
    if (tenantColor && !base.some((b) => b.hex.toUpperCase() === tenantColor.toUpperCase())) {
      base.push({ label: `客戶主色 ${tenantColor.toUpperCase()}`, hex: tenantColor.toUpperCase() });
    }
    return base;
  }, [tenants]);

  const handleUploadSlot = async (slot: 'A' | 'B', file: File | undefined) => {
    if (!file) return;
    setErrorMsg(null);

    const valid = await validateScreenshotFileFull(file);
    if (!valid.ok) {
      setErrorMsg(valid.error ?? '檔案驗證失敗，請確認格式後重試。');
      return;
    }

    const tempUrl = URL.createObjectURL(file);
    try {
      const dims = await new Promise<{ width: number; height: number }>((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
        img.onerror = () => reject(new Error('decode_failed'));
        img.src = tempUrl;
      });

      const budgetCheck = validateDecodedPixelBudget(dims.width, dims.height);
      if (!budgetCheck.ok) {
        URL.revokeObjectURL(tempUrl);
        setErrorMsg(budgetCheck.error ?? '圖片解析度超過上限。');
        return;
      }

      const loaded: LoadedSlotImage = {
        objectUrl: tempUrl,
        width: dims.width,
        height: dims.height,
        fileName: file.name,
      };

      if (slot === 'A') {
        if (slotARef.current) URL.revokeObjectURL(slotARef.current.objectUrl);
        setSlotA(loaded);
      } else {
        if (slotBRef.current) URL.revokeObjectURL(slotBRef.current.objectUrl);
        setSlotB(loaded);
      }
    } catch {
      URL.revokeObjectURL(tempUrl);
      setErrorMsg('讀取圖片失敗，檔案可能已損毀，請重新截圖後再上傳。');
    }
  };

  const handleClearSlot = (slot: 'A' | 'B') => {
    if (slot === 'A') {
      if (slotARef.current) URL.revokeObjectURL(slotARef.current.objectUrl);
      setSlotA(null);
    } else {
      if (slotBRef.current) URL.revokeObjectURL(slotBRef.current.objectUrl);
      setSlotB(null);
    }
  };

  const handleSwapSlots = () => {
    setSlotA(slotB);
    setSlotB(slotA);
  };

  const updatePin = (id: 1 | 2 | 3, patch: Partial<CalloutPin>) => {
    setPins((prev) => prev.map((p) => (p.id === id ? { ...p, ...patch } : p)));
  };

  const drawFittedImage = (
    ctx: CanvasRenderingContext2D,
    img: HTMLImageElement,
    x: number,
    y: number,
    w: number,
    h: number,
    mode: FramerFitMode,
  ) => {
    const imgRatio = img.naturalWidth / Math.max(1, img.naturalHeight);
    const boxRatio = w / Math.max(1, h);

    if (mode === 'contain') {
      let drawW = w;
      let drawH = h;
      if (imgRatio > boxRatio) {
        drawH = w / imgRatio;
      } else {
        drawW = h * imgRatio;
      }
      const dx = x + (w - drawW) / 2;
      const dy = y + (h - drawH) / 2;
      ctx.drawImage(img, dx, dy, drawW, drawH);
      return;
    }

    // cover mode
    let sx = 0;
    let sy = 0;
    let sw = img.naturalWidth;
    let sh = img.naturalHeight;
    if (imgRatio > boxRatio) {
      sw = img.naturalHeight * boxRatio;
      sx = (img.naturalWidth - sw) / 2;
    } else {
      sh = img.naturalWidth / boxRatio;
      sy = (img.naturalHeight - sh) / 2;
    }
    ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
  };

  const loadImageEl = (url: string) =>
    new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('load_failed'));
      img.src = url;
    });

  const handleExportPng = async () => {
    if (!slotA && !(layout === 'before_after' && slotB)) {
      setErrorMsg('匯出前請先上傳至少一張截圖（PNG、JPG 或 WebP）。');
      return;
    }
    setExporting(true);
    setErrorMsg(null);
    try {
      await document.fonts?.ready;
      const outW = exportPreset === '1920x1080' ? 1920 : 1200;
      const outH = exportPreset === '1920x1080' ? 1080 : 1500;
      const canvas = document.createElement('canvas');
      canvas.width = outW;
      canvas.height = outH;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        setErrorMsg('匯出失敗，瀏覽器不支援 Canvas 2D 繪圖，請改用新版 Chrome 或 Safari。');
        return;
      }

      // Background
      ctx.fillStyle = palette.backgroundHex;
      ctx.fillRect(0, 0, outW, outH);

      const pad = Math.round(outW * 0.05);
      const headerH = captionTitle.trim() || captionSubtitle.trim() ? 130 : 40;

      // Watermark & optional title
      ctx.fillStyle = palette.mutedHex;
      ctx.font = '600 20px "JetBrains Mono", ui-monospace, monospace';
      ctx.fillText('SALESPILOT OS · LOCAL CAPTURE', pad, pad + 18);

      if (captionTitle.trim()) {
        ctx.fillStyle = palette.titleHex;
        ctx.font = '700 44px Inter, "Noto Sans TC", sans-serif';
        ctx.fillText(captionTitle.trim(), pad, pad + 72);
      }
      if (captionSubtitle.trim()) {
        ctx.fillStyle = palette.mutedHex;
        ctx.font = '400 24px Inter, "Noto Sans TC", sans-serif';
        ctx.fillText(captionSubtitle.trim(), pad, pad + 110);
      }

      const areaX = pad;
      const areaY = pad + headerH;
      const areaW = outW - pad * 2;
      const areaH = outH - areaY - pad;

      const drawFrameChrome = (x: number, y: number, w: number, h: number, label: string) => {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(x, y, w, h);
        ctx.strokeStyle = palette.borderHex;
        ctx.lineWidth = 2;
        ctx.strokeRect(x, y, w, h);
        ctx.fillStyle = '#F4F4F5';
        ctx.fillRect(x, y, w, 40);
        ctx.fillStyle = '#52525B';
        ctx.font = '600 16px "JetBrains Mono", ui-monospace, monospace';
        ctx.fillText(label, x + 20, y + 26);
      };

      if (layout === 'browser' && slotA) {
        const img = await loadImageEl(slotA.objectUrl);
        drawFrameChrome(areaX, areaY, areaW, areaH, 'DESKTOP VIEW');
        drawFittedImage(ctx, img, areaX + 2, areaY + 42, areaW - 4, areaH - 44, fitMode);
      } else if (layout === 'mobile_9_16' && slotA) {
        const img = await loadImageEl(slotA.objectUrl);
        const frameH = areaH;
        const frameW = Math.min(areaW, Math.round((frameH * 9) / 16));
        const fx = areaX + Math.round((areaW - frameW) / 2);
        drawFrameChrome(fx, areaY, frameW, frameH, 'MOBILE 9:16');
        drawFittedImage(ctx, img, fx + 2, areaY + 42, frameW - 4, frameH - 44, fitMode);
      } else if (layout === 'before_after') {
        const gap = 28;
        const colW = Math.floor((areaW - gap) / 2);
        drawFrameChrome(areaX, areaY, colW, areaH, '改前 BEFORE');
        if (slotA) {
          const imgA = await loadImageEl(slotA.objectUrl);
          drawFittedImage(ctx, imgA, areaX + 2, areaY + 42, colW - 4, areaH - 44, fitMode);
        }
        drawFrameChrome(areaX + colW + gap, areaY, colW, areaH, '改後 AFTER');
        if (slotB) {
          const imgB = await loadImageEl(slotB.objectUrl);
          drawFittedImage(
            ctx,
            imgB,
            areaX + colW + gap + 2,
            areaY + 42,
            colW - 4,
            areaH - 44,
            fitMode,
          );
        }
      }

      // Draw enabled callout pins (1/2/3)
      for (const pin of pins) {
        if (!pin.enabled) continue;
        const cx = areaX + (areaW * pin.xPct) / 100;
        const cy = areaY + (areaH * pin.yPct) / 100;
        ctx.beginPath();
        ctx.arc(cx, cy, 24, 0, Math.PI * 2);
        ctx.fillStyle = palette.badgeBgHex;
        ctx.fill();
        ctx.fillStyle = palette.badgeTextHex;
        ctx.font = '700 22px "JetBrains Mono", ui-monospace, monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(pin.id), cx, cy + 1);
        ctx.textAlign = 'start';
        ctx.textBaseline = 'alphabetic';
      }

      const dataUrl = canvas.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = `salespilot-frame-${layout}-${exportPreset}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    } catch {
      setErrorMsg('合成圖片時發生錯誤，請確認圖片未損毀後重新嘗試。');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Privacy 1px Guardrail Banner */}
      <div className="flex items-start gap-2.5 rounded-md border border-hairline-strong bg-canvas px-4 py-3 text-[12px] text-ink">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-semantic-success" />
        <p>
          上傳檔案僅於本機瀏覽器 <span className="mono-metric">&lt;canvas&gt;</span> 合成下載，絕不上傳雲端或寫入 localStorage。裝框前請確認已切 Demo 模式或開啟信箱遮罩。
        </p>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-sm border border-semantic-error-border bg-semantic-error-bg px-3.5 py-2.5 text-[12px] text-semantic-error"
        >
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[340px_1fr]">
        {/* Controls Panel */}
        <section className="sp-card space-y-4 p-4">
          <div>
            <div className="mb-1.5 text-[12px] font-semibold text-ink">1. 構圖模式</div>
            <div className="grid grid-cols-1 gap-2">
              {[
                { id: 'browser', label: '極簡桌機瀏覽器框（單圖）' },
                { id: 'mobile_9_16', label: '手機裝置框 9:16（單圖）' },
                { id: 'before_after', label: '前後雙欄對比框（雙圖）' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setLayout(opt.id as FramerLayout)}
                  className={`min-h-[44px] rounded-sm border px-3 text-left text-[12px] font-medium transition-colors md:min-h-[36px] ${
                    layout === opt.id
                      ? 'border-primary bg-primary text-canvas'
                      : 'border-hairline-strong bg-canvas text-ink hover:bg-surface-1'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Upload Slots */}
          <div className="space-y-2 border-t border-hairline pt-3">
            <div className="flex items-center justify-between">
              <span className="text-[12px] font-semibold text-ink">
                2. 上傳截圖（PNG/JPG/WebP，&lt;=10MB）
              </span>
              {layout === 'before_after' && (
                <button
                  type="button"
                  onClick={handleSwapSlots}
                  className="inline-flex min-h-[28px] items-center gap-1 rounded-xs border border-hairline bg-surface-1 px-2 text-[11px] font-medium text-ink hover:bg-surface-2"
                >
                  <ArrowLeftRight className="h-3 w-3" />
                  對調
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => inputARef.current?.click()}
                className="sp-btn-secondary min-h-[44px] flex-1 justify-start truncate text-[12px] md:min-h-[36px]"
              >
                <Upload className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">
                  {slotA
                    ? `${layout === 'before_after' ? '改前：' : ''}${slotA.fileName}`
                    : layout === 'before_after'
                      ? '上傳「改前」截圖'
                      : '選擇截圖檔案'}
                </span>
              </button>
              {slotA && (
                <button
                  type="button"
                  aria-label="清除主圖"
                  onClick={() => handleClearSlot('A')}
                  className="flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-sm border border-hairline bg-canvas text-ink-subtle hover:text-semantic-error md:h-[36px] md:w-[36px]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
              <input
                ref={inputARef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => {
                  void handleUploadSlot('A', e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
            </div>

            {layout === 'before_after' && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => inputBRef.current?.click()}
                  className="sp-btn-secondary min-h-[44px] flex-1 justify-start truncate text-[12px] md:min-h-[36px]"
                >
                  <Upload className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">
                    {slotB ? `改後：${slotB.fileName}` : '上傳「改後」截圖'}
                  </span>
                </button>
                {slotB && (
                  <button
                    type="button"
                    aria-label="清除改後圖片"
                    onClick={() => handleClearSlot('B')}
                    className="flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-sm border border-hairline bg-canvas text-ink-subtle hover:text-semantic-error md:h-[36px] md:w-[36px]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
                <input
                  ref={inputBRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    void handleUploadSlot('B', e.target.files?.[0]);
                    e.target.value = '';
                  }}
                />
              </div>
            )}
          </div>

          {/* Fit & Export Size */}
          <div className="grid grid-cols-2 gap-2 border-t border-hairline pt-3">
            <div>
              <label htmlFor="framer-fit" className="mb-1 block text-[11px] font-medium text-ink">
                圖片裁切
              </label>
              <select
                id="framer-fit"
                value={fitMode}
                onChange={(e) => setFitMode(e.target.value as FramerFitMode)}
                className="min-h-[44px] w-full rounded-sm border border-hairline-strong bg-canvas px-2 text-[16px] text-ink md:min-h-[34px] md:text-[12px]"
              >
                <option value="contain">完整置入 (contain)</option>
                <option value="cover">填滿裁切 (cover)</option>
              </select>
            </div>
            <div>
              <label htmlFor="framer-size" className="mb-1 block text-[11px] font-medium text-ink">
                輸出解析度
              </label>
              <select
                id="framer-size"
                value={exportPreset}
                onChange={(e) =>
                  setExportPreset(e.target.value as '1920x1080' | '1200x1500')
                }
                className="min-h-[44px] w-full rounded-sm border border-hairline-strong bg-canvas px-2 text-[16px] text-ink md:min-h-[34px] md:text-[12px]"
              >
                <option value="1920x1080">橫式 1920×1080</option>
                <option value="1200x1500">直式 1200×1500</option>
              </select>
            </div>
          </div>

          {/* Background Swatches */}
          <div className="border-t border-hairline pt-3">
            <div className="mb-1.5 flex items-center justify-between text-[12px] font-semibold text-ink">
              <span>3. 畫布底色</span>
              {isExpertView && (
                <span className="mono-metric text-[10px] font-normal text-ink-subtle">
                  WCAG → {palette.titleHex}
                </span>
              )}
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {bgSwatches.map((sw) => (
                <button
                  key={sw.hex}
                  type="button"
                  onClick={() => setBgChoice(sw.hex)}
                  className={`flex min-h-[44px] items-center gap-2 rounded-sm border px-2 text-[11px] font-medium md:min-h-[32px] ${
                    bgChoice.toUpperCase() === sw.hex.toUpperCase()
                      ? 'border-primary bg-surface-1 text-ink'
                      : 'border-hairline bg-canvas text-ink-muted hover:text-ink'
                  }`}
                >
                  <span
                    className="h-3.5 w-3.5 shrink-0 rounded-xs border border-hairline-strong"
                    style={{ backgroundColor: sw.hex }}
                  />
                  <span className="truncate">{sw.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Title / Subtitle */}
          <div className="space-y-2 border-t border-hairline pt-3">
            <input
              type="text"
              value={captionTitle}
              onChange={(e) => setCaptionTitle(e.target.value)}
              placeholder="選填：頂部標題"
              className="min-h-[44px] w-full rounded-sm border border-hairline-strong bg-canvas px-3 text-[16px] text-ink md:min-h-[34px] md:text-[12px]"
            />
            <input
              type="text"
              value={captionSubtitle}
              onChange={(e) => setCaptionSubtitle(e.target.value)}
              placeholder="選填：補充副標題"
              className="min-h-[44px] w-full rounded-sm border border-hairline-strong bg-canvas px-3 text-[16px] text-ink md:min-h-[34px] md:text-[12px]"
            />
          </div>

          {/* Callout Pins (1 / 2 / 3) */}
          <div className="space-y-2 border-t border-hairline pt-3">
            <div className="text-[12px] font-semibold text-ink">4. 數字標註圓點（最多 3 個）</div>
            {pins.map((pin) => (
              <div key={pin.id} className="space-y-1 rounded-xs border border-hairline p-2">
                <label className="flex items-center gap-2 text-[12px] font-medium text-ink">
                  <input
                    type="checkbox"
                    checked={pin.enabled}
                    onChange={(e) => updatePin(pin.id, { enabled: e.target.checked })}
                    className="h-4 w-4 accent-[#171717]"
                  />
                  圓點 {pin.id}
                </label>
                {pin.enabled && (
                  <div className="grid grid-cols-2 gap-2 pl-6 text-[11px] text-ink-muted">
                    <label>
                      X ({pin.xPct}%)
                      <input
                        type="range"
                        min={5}
                        max={95}
                        value={pin.xPct}
                        onChange={(e) => updatePin(pin.id, { xPct: Number(e.target.value) })}
                        className="w-full"
                      />
                    </label>
                    <label>
                      Y ({pin.yPct}%)
                      <input
                        type="range"
                        min={5}
                        max={95}
                        value={pin.yPct}
                        onChange={(e) => updatePin(pin.id, { yPct: Number(e.target.value) })}
                        className="w-full"
                      />
                    </label>
                  </div>
                )}
              </div>
            ))}
          </div>

          <button
            type="button"
            disabled={exporting}
            onClick={() => void handleExportPng()}
            className="sp-btn-primary min-h-[44px] w-full text-[13px]"
          >
            <Download className="h-4 w-4" />
            {exporting ? '正在合成 PNG...' : `下載 PNG（${exportPreset}）`}
          </button>
        </section>

        {/* Live CSS Preview */}
        <section className="sp-card flex flex-col justify-between p-4 sm:p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <span className="text-[13px] font-semibold text-ink">即時預覽（CSS 模擬，匯出才繪製 2x Canvas）</span>
            {isExpertView && (
              <span className="mono-metric text-[11px] text-ink-subtle">
                MAGIC_BYTES: ON · MAX 10MB / 40MP · CANVAS ONLY
              </span>
            )}
          </div>

          <div
            className="relative flex min-h-[360px] flex-col rounded-sm border border-hairline p-5 sm:p-7"
            style={{ backgroundColor: palette.backgroundHex }}
          >
            <div
              className="mono-metric text-[11px] font-semibold uppercase tracking-wider"
              style={{ color: palette.mutedHex }}
            >
              SALESPILOT OS · LOCAL CAPTURE
            </div>
            {(captionTitle.trim() || captionSubtitle.trim()) && (
              <div className="mt-1.5 mb-4">
                {captionTitle.trim() && (
                  <div
                    className="text-[20px] font-bold leading-tight"
                    style={{ color: palette.titleHex }}
                  >
                    {captionTitle.trim()}
                  </div>
                )}
                {captionSubtitle.trim() && (
                  <div className="mt-1 text-[13px]" style={{ color: palette.mutedHex }}>
                    {captionSubtitle.trim()}
                  </div>
                )}
              </div>
            )}

            <div className="relative mt-2 flex flex-1 items-center justify-center">
              {layout === 'before_after' ? (
                <div className="grid w-full grid-cols-1 gap-3 sm:grid-cols-2">
                  {[
                    { label: '改前 BEFORE', img: slotA },
                    { label: '改後 AFTER', img: slotB },
                  ].map((col) => (
                    <div
                      key={col.label}
                      className="overflow-hidden rounded-sm border bg-canvas"
                      style={{ borderColor: palette.borderHex }}
                    >
                      <div className="mono-metric border-b border-hairline bg-surface-2 px-2.5 py-1.5 text-[10px] font-semibold text-ink-muted">
                        {col.label}
                      </div>
                      <div className="flex aspect-[4/3] items-center justify-center bg-surface-1 p-1">
                        {col.img ? (
                          <img
                            src={col.img.objectUrl}
                            alt={col.label}
                            className={`h-full w-full ${
                              fitMode === 'cover' ? 'object-cover' : 'object-contain'
                            }`}
                          />
                        ) : (
                          <span className="text-[11px] text-ink-subtle">尚未上傳圖片</span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div
                  className={`overflow-hidden rounded-sm border bg-canvas ${
                    layout === 'mobile_9_16' ? 'w-[220px]' : 'w-full'
                  }`}
                  style={{ borderColor: palette.borderHex }}
                >
                  <div className="mono-metric border-b border-hairline bg-surface-2 px-2.5 py-1.5 text-[10px] font-semibold text-ink-muted">
                    {layout === 'mobile_9_16' ? 'MOBILE 9:16' : 'DESKTOP VIEW'}
                  </div>
                  <div
                    className={`flex items-center justify-center bg-surface-1 p-1 ${
                      layout === 'mobile_9_16' ? 'aspect-[9/16]' : 'aspect-[16/10]'
                    }`}
                  >
                    {slotA ? (
                      <img
                        src={slotA.objectUrl}
                        alt="預覽截圖"
                        className={`h-full w-full ${
                          fitMode === 'cover' ? 'object-cover' : 'object-contain'
                        }`}
                      />
                    ) : (
                      <span className="text-[12px] text-ink-subtle">
                        請由左側上傳 PNG、JPG 或 WebP 截圖
                      </span>
                    )}
                  </div>
                </div>
              )}

              {/* Live Callout Pins */}
              {pins
                .filter((p) => p.enabled)
                .map((pin) => (
                  <span
                    key={pin.id}
                    className="mono-metric pointer-events-none absolute flex h-7 w-7 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full text-[12px] font-bold"
                    style={{
                      left: `${pin.xPct}%`,
                      top: `${pin.yPct}%`,
                      backgroundColor: palette.badgeBgHex,
                      color: palette.badgeTextHex,
                    }}
                  >
                    {pin.id}
                  </span>
                ))}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
