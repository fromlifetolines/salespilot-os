import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Download,
  FileText,
  Presentation,
  Save,
  Upload,
} from 'lucide-react';
import { useViewMode } from '../../contexts/ViewModeContext';
import {
  buildOnePagerHtml,
  buildProposalDeckHtml,
  buildProposalDeckSlides,
  EMPTY_ADVISOR_CONFIG,
  loadAdvisorConfig,
  OBJECTION_HANDLER_CARDS,
  resolveSalesKitTheme,
  saveAdvisorConfig,
  type AdvisorConfig,
} from '../../services/salesKitExport';
import type { RouteTabId, Tenant } from '../../types/salespilot';
import { triggerBlobDownload } from '../../utils/brainExport';

interface SalesKitTabProps {
  tenants: Tenant[];
  isLiveMode: boolean;
  onNavigate?: (tab: RouteTabId) => void;
}

export function SalesKitTab({ tenants, isLiveMode, onNavigate }: SalesKitTabProps) {
  const { isExpertView } = useViewMode();

  // Strictly defaults to SalesPilot OS monochrome (#171717 / #FAFAFA)
  const [themeSource, setThemeSource] = useState<'default' | string>('default');
  const [advisor, setAdvisor] = useState<AdvisorConfig>(() => loadAdvisorConfig());
  const [activePreview, setActivePreview] = useState<'onepager' | 'deck'>('onepager');
  const [slideIdx, setSlideIdx] = useState(0);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [onePagerOverflow, setOnePagerOverflow] = useState(false);

  const onePagerPreviewRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const selectedTenant = useMemo(
    () =>
      themeSource === 'default'
        ? null
        : tenants.find((t) => (t.tenantKey ?? t.id) === themeSource || t.id === themeSource) ??
          null,
    [themeSource, tenants],
  );

  const theme = useMemo(
    () => resolveSalesKitTheme(themeSource, selectedTenant),
    [themeSource, selectedTenant],
  );

  const slides = useMemo(() => buildProposalDeckSlides(advisor), [advisor]);
  const currentSlide = slides[slideIdx] ?? slides[0];

  // Live A4 single-page overflow detection on One-Pager preview (~1123px at 96dpi for 297mm, conservative box check)
  useEffect(() => {
    if (activePreview !== 'onepager') return;
    const el = onePagerPreviewRef.current;
    if (!el) return;
    const measure = () => {
      // Conservative visual threshold aligned with printable A4 portrait density
      setOnePagerOverflow(el.scrollHeight > 780);
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [activePreview, advisor, theme]);

  const handleField = <K extends keyof AdvisorConfig>(key: K, value: AdvisorConfig[K]) => {
    setAdvisor((prev) => ({ ...prev, [key]: value }));
  };

  const handleSaveAdvisor = () => {
    saveAdvisorConfig(advisor);
    setNotice({
      ok: true,
      text: '已將顧問名片設定儲存至本機瀏覽器（未上傳雲端，亦未讀取管理員信箱）。',
    });
  };

  const handleExportAdvisorJson = () => {
    triggerBlobDownload(
      'salespilot-advisor-config.json',
      JSON.stringify(advisor, null, 2),
      'application/json;charset=utf-8',
    );
    setNotice({ ok: true, text: '已匯出顧問名片備份檔 salespilot-advisor-config.json。' });
  };

  const handleImportAdvisorJson = (file: File | undefined) => {
    if (!file) return;
    if (file.size > 512 * 1024) {
      setNotice({
        ok: false,
        text: '匯入失敗，設定檔超過 512KB 上限，請確認為有效之顧問名片 JSON 備份檔。',
      });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result ?? '{}')) as Partial<AdvisorConfig>;
        const next: AdvisorConfig = {
          name: typeof parsed.name === 'string' ? parsed.name : '',
          title: typeof parsed.title === 'string' ? parsed.title : '',
          publicEmail: typeof parsed.publicEmail === 'string' ? parsed.publicEmail : '',
          lineId: typeof parsed.lineId === 'string' ? parsed.lineId : '',
          websiteUrl: typeof parsed.websiteUrl === 'string' ? parsed.websiteUrl : '',
          tagline:
            typeof parsed.tagline === 'string' ? parsed.tagline : EMPTY_ADVISOR_CONFIG.tagline,
          onboardingTimeline:
            typeof parsed.onboardingTimeline === 'string'
              ? parsed.onboardingTimeline
              : EMPTY_ADVISOR_CONFIG.onboardingTimeline,
          planSummary:
            typeof parsed.planSummary === 'string'
              ? parsed.planSummary
              : EMPTY_ADVISOR_CONFIG.planSummary,
        };
        setAdvisor(next);
        saveAdvisorConfig(next);
        setNotice({ ok: true, text: '已成功匯入並儲存顧問名片設定。' });
      } catch {
        setNotice({
          ok: false,
          text: '匯入失敗，JSON 格式不正確，請確認檔案未損毀後重新選擇。',
        });
      }
    };
    reader.readAsText(file, 'utf-8');
  };

  const handleDownloadOnePager = () => {
    const html = buildOnePagerHtml(advisor, theme);
    triggerBlobDownload('SalesPilot-OS-One-Pager.html', html, 'text/html;charset=utf-8');
    setNotice({
      ok: true,
      text: '已匯出 SalesPilot-OS-One-Pager.html（零 script 純 HTML，開啟即可列印存 A4 PDF）。',
    });
  };

  const handleDownloadDeck = () => {
    const html = buildProposalDeckHtml(advisor, theme);
    triggerBlobDownload('SalesPilot-OS-11頁提案簡報.html', html, 'text/html;charset=utf-8');
    setNotice({
      ok: true,
      text: '已匯出 SalesPilot-OS-11頁提案簡報.html（0 script、16:9 跨頁設定僅第 1–10 頁）。',
    });
  };

  return (
    <div className="space-y-6">
      {/* Live Mode Projection Warning */}
      {isLiveMode && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-md border border-semantic-warning/40 bg-semantic-warning-bg px-4 py-3 text-[12px] text-ink"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-semantic-warning" />
          <div>
            <strong className="font-semibold">目前為 LIVE 真實營運模式。</strong>
            <span className="ml-1 text-ink-muted">
              若準備向潛在客戶投影展示系統，建議先登出切回 DEMO 展示模式，或於多租戶管理開啟信箱遮罩，避免曝光客戶資料。
            </span>
          </div>
        </div>
      )}

      {/* Theme Source Selector + Export Actions */}
      <section className="sp-card p-5">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-hairline pb-4">
          <div className="min-w-[240px] flex-1">
            {isExpertView && (
              <div className="mono-metric mb-1 text-[11px] uppercase tracking-wider text-ink-subtle">
                THEME ISOLATION · ZERO SCRIPT HTML EXPORT
              </div>
            )}
            <label
              htmlFor="saleskit-theme-select"
              className="mb-1.5 block text-[12px] font-semibold text-ink"
            >
              匯出套色來源（預設鎖定 SalesPilot OS 黑白）
            </label>
            <select
              id="saleskit-theme-select"
              value={themeSource}
              onChange={(e) => setThemeSource(e.target.value)}
              className="min-h-[44px] w-full max-w-[420px] rounded-sm border border-hairline-strong bg-canvas px-3 text-[16px] text-ink md:min-h-[38px] md:text-[13px]"
            >
              <option value="default">SalesPilot OS 預設黑白（#171717 / #FAFAFA）</option>
              {tenants.map((t) => {
                const key = t.tenantKey ?? t.id;
                return (
                  <option key={key} value={key}>
                    套用客戶品牌：{t.name}（{key}）
                  </option>
                );
              })}
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadOnePager}
              className="sp-btn-primary min-h-[44px] text-[12px] md:min-h-[36px]"
            >
              <FileText className="h-3.5 w-3.5" />
              匯出 30 秒 One-Pager HTML
            </button>
            <button
              type="button"
              onClick={handleDownloadDeck}
              className="sp-btn-secondary min-h-[44px] text-[12px] md:min-h-[36px]"
            >
              <Presentation className="h-3.5 w-3.5" />
              匯出 11 頁提案簡報 HTML
            </button>
          </div>
        </div>

        {notice && (
          <div
            role="status"
            className={`mt-3 rounded-sm border px-3 py-2 text-[12px] font-medium ${
              notice.ok
                ? 'border-semantic-success/30 bg-semantic-success-bg text-semantic-success'
                : 'border-semantic-error-border bg-semantic-error-bg text-semantic-error'
            }`}
          >
            {notice.text}
          </div>
        )}

        {/* Advisor Personal Card (LOCAL_ADVISOR_CONFIG) */}
        <div className="mt-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-[15px] font-semibold text-ink">顧問個人名片與導入說明</h2>
              <p className="text-[12px] text-ink-muted">
                僅保存於本機瀏覽器，絕不自動讀取管理員信箱，亦不預設假 Email。
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {isExpertView && (
                <span className="mono-metric rounded-xs border border-hairline bg-surface-1 px-2 py-1 text-[11px] text-ink-subtle">
                  LOCAL_ADVISOR_CONFIG
                </span>
              )}
              <button
                type="button"
                onClick={handleExportAdvisorJson}
                className="sp-btn-secondary min-h-[44px] text-[12px] md:min-h-[32px]"
              >
                <Download className="h-3.5 w-3.5" />
                匯出備份
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="sp-btn-secondary min-h-[44px] text-[12px] md:min-h-[32px]"
              >
                <Upload className="h-3.5 w-3.5" />
                匯入備份
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                className="hidden"
                onChange={(e) => {
                  handleImportAdvisorJson(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                onClick={handleSaveAdvisor}
                className="sp-btn-primary min-h-[44px] text-[12px] md:min-h-[32px]"
              >
                <Save className="h-3.5 w-3.5" />
                儲存名片
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <div>
              <label htmlFor="adv-name" className="mb-1 block text-[12px] font-medium text-ink">
                顧問姓名（選填）
              </label>
              <input
                id="adv-name"
                type="text"
                value={advisor.name}
                onChange={(e) => handleField('name', e.target.value)}
                placeholder="輸入您的稱呼"
                className="min-h-[44px] w-full rounded-sm border border-hairline-strong bg-canvas px-3 text-[16px] text-ink md:min-h-[36px] md:text-[13px]"
              />
            </div>
            <div>
              <label htmlFor="adv-title" className="mb-1 block text-[12px] font-medium text-ink">
                職稱（選填）
              </label>
              <input
                id="adv-title"
                type="text"
                value={advisor.title}
                onChange={(e) => handleField('title', e.target.value)}
                placeholder="例如：導入顧問"
                className="min-h-[44px] w-full rounded-sm border border-hairline-strong bg-canvas px-3 text-[16px] text-ink md:min-h-[36px] md:text-[13px]"
              />
            </div>
            <div>
              <label htmlFor="adv-email" className="mb-1 block text-[12px] font-medium text-ink">
                公開聯絡信箱（選填）
              </label>
              <input
                id="adv-email"
                type="email"
                value={advisor.publicEmail}
                onChange={(e) => handleField('publicEmail', e.target.value)}
                placeholder="留下對外商務聯絡信箱"
                className="min-h-[44px] w-full rounded-sm border border-hairline-strong bg-canvas px-3 text-[16px] text-ink md:min-h-[36px] md:text-[13px]"
              />
            </div>
            <div>
              <label htmlFor="adv-line" className="mb-1 block text-[12px] font-medium text-ink">
                公開 LINE ID（選填）
              </label>
              <input
                id="adv-line"
                type="text"
                value={advisor.lineId}
                onChange={(e) => handleField('lineId', e.target.value)}
                placeholder="輸入官方或商務 LINE ID"
                className="min-h-[44px] w-full rounded-sm border border-hairline-strong bg-canvas px-3 text-[16px] text-ink md:min-h-[36px] md:text-[13px]"
              />
            </div>
            <div className="md:col-span-2">
              <label htmlFor="adv-site" className="mb-1 block text-[12px] font-medium text-ink">
                網站連結（選填，僅允許 https:// 或 http://）
              </label>
              <input
                id="adv-site"
                type="url"
                value={advisor.websiteUrl}
                onChange={(e) => handleField('websiteUrl', e.target.value)}
                placeholder="https://"
                className="min-h-[44px] w-full rounded-sm border border-hairline-strong bg-canvas px-3 text-[16px] text-ink md:min-h-[36px] md:text-[13px]"
              />
            </div>
            <div className="md:col-span-3">
              <label htmlFor="adv-tagline" className="mb-1 block text-[12px] font-medium text-ink">
                品牌標語（用於 One-Pager 與封面）
              </label>
              <input
                id="adv-tagline"
                type="text"
                value={advisor.tagline}
                onChange={(e) => handleField('tagline', e.target.value)}
                className="min-h-[44px] w-full rounded-sm border border-hairline-strong bg-canvas px-3 text-[16px] text-ink md:min-h-[36px] md:text-[13px]"
              />
            </div>
            <div className="md:col-span-2">
              <label htmlFor="adv-timeline" className="mb-1 block text-[12px] font-medium text-ink">
                預計導入週期說明
              </label>
              <input
                id="adv-timeline"
                type="text"
                value={advisor.onboardingTimeline}
                onChange={(e) => handleField('onboardingTimeline', e.target.value)}
                className="min-h-[44px] w-full rounded-sm border border-hairline-strong bg-canvas px-3 text-[16px] text-ink md:min-h-[36px] md:text-[13px]"
              />
            </div>
            <div>
              <label htmlFor="adv-plan" className="mb-1 block text-[12px] font-medium text-ink">
                方案文字說明（不放假價格）
              </label>
              <input
                id="adv-plan"
                type="text"
                value={advisor.planSummary}
                onChange={(e) => handleField('planSummary', e.target.value)}
                className="min-h-[44px] w-full rounded-sm border border-hairline-strong bg-canvas px-3 text-[16px] text-ink md:min-h-[36px] md:text-[13px]"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Live Preview Switcher: One-Pager vs 11-Slide Proposal Deck */}
      <section className="sp-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline pb-3">
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => setActivePreview('onepager')}
              className={`min-h-[44px] border-b-2 px-1 text-[13px] font-semibold md:min-h-[36px] ${
                activePreview === 'onepager'
                  ? 'border-primary text-ink'
                  : 'border-transparent text-ink-muted hover:text-ink'
              }`}
            >
              One-Pager A4 單頁預覽
            </button>
            <button
              type="button"
              onClick={() => setActivePreview('deck')}
              className={`min-h-[44px] border-b-2 px-1 text-[13px] font-semibold md:min-h-[36px] ${
                activePreview === 'deck'
                  ? 'border-primary text-ink'
                  : 'border-transparent text-ink-muted hover:text-ink'
              }`}
            >
              11 頁提案簡報預覽
            </button>
          </div>

          {activePreview === 'deck' && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={slideIdx === 0}
                onClick={() => setSlideIdx((i) => Math.max(0, i - 1))}
                aria-label="上一頁簡報"
                className="sp-btn-secondary min-h-[44px] px-2.5 disabled:opacity-40 md:min-h-[32px]"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="mono-metric text-[12px] font-semibold text-ink">
                {slideIdx + 1} / {slides.length}
              </span>
              <button
                type="button"
                disabled={slideIdx === slides.length - 1}
                onClick={() => setSlideIdx((i) => Math.min(slides.length - 1, i + 1))}
                aria-label="下一頁簡報"
                className="sp-btn-secondary min-h-[44px] px-2.5 disabled:opacity-40 md:min-h-[32px]"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>

        {activePreview === 'onepager' ? (
          <div className="mt-4 space-y-3">
            {onePagerOverflow && (
              <div
                role="alert"
                className="flex items-center gap-2 rounded-sm border border-semantic-warning/40 bg-semantic-warning-bg px-3 py-2 text-[12px] text-ink"
              >
                <AlertTriangle className="h-4 w-4 shrink-0 text-semantic-warning" />
                <span>
                  內容高度接近或超過 A4 單頁範圍，列印成 PDF 時可能會跨至第二頁，建議精簡標語或導入說明文字。
                </span>
              </div>
            )}
            <div
              ref={onePagerPreviewRef}
              className="mx-auto max-w-[794px] rounded-sm border border-hairline bg-canvas p-6 sm:p-8"
              style={{ fontFamily: theme.bodyFont }}
            >
              <div
                className="flex items-center justify-between gap-3 border-b-2 pb-4"
                style={{ borderColor: theme.safeDividerHex }}
              >
                <div className="flex items-center gap-2.5">
                  {theme.logoDataUrl ? (
                    <img
                      src={theme.logoDataUrl}
                      alt="品牌標誌"
                      className="max-h-8 max-w-[120px] object-contain"
                    />
                  ) : (
                    <>
                      <span
                        className="inline-flex h-7 w-7 items-center justify-center font-mono text-[11px] font-bold"
                        style={{
                          backgroundColor: theme.primaryHex,
                          color: theme.buttonTextHex,
                        }}
                      >
                        SP
                      </span>
                      <span
                        className="text-[15px] font-bold"
                        style={{ color: theme.safeTextHex, fontFamily: theme.headingFont }}
                      >
                        SalesPilot OS
                      </span>
                    </>
                  )}
                </div>
                <span className="mono-metric text-[11px] uppercase text-ink-subtle">
                  ONE-PAGER PREVIEW
                </span>
              </div>

              <div className="mt-5 border-b border-hairline pb-4">
                <h3
                  className="text-[20px] font-bold leading-snug"
                  style={{ color: theme.safeTextHex, fontFamily: theme.headingFont }}
                >
                  把重複的業務與行銷苦工交給 AI，關鍵判斷永遠留在人手上
                </h3>
                <p className="mt-1.5 text-[13px] text-ink-muted">
                  {advisor.tagline || EMPTY_ADVISOR_CONFIG.tagline}
                </p>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-xs border border-hairline bg-surface-1 p-3">
                  <div className="text-[13px] font-semibold text-ink">01｜解決什麼問題</div>
                  <p className="mt-1 text-[12px] text-ink-muted">
                    消除高意圖詢價漏接、廣告禁語風險與平台報表混入總計列的對帳誤差。
                  </p>
                </div>
                <div className="rounded-xs border border-hairline bg-surface-1 p-3">
                  <div className="text-[13px] font-semibold text-ink">02｜四大支柱與雙軌對帳</div>
                  <p className="mt-1 text-[12px] text-ink-muted">
                    企業大腦、業務指揮台、廣告彈藥庫與真實戰報（CSV 與 CRM 實收分離）。
                  </p>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-3 border-t border-hairline pt-4 sm:grid-cols-2">
                <div className="text-[12px] text-ink-muted">
                  <div className="font-semibold text-ink">03｜導入節奏與方案</div>
                  <p className="mt-1">
                    {advisor.onboardingTimeline || EMPTY_ADVISOR_CONFIG.onboardingTimeline}
                  </p>
                  <p className="mt-1">{advisor.planSummary || EMPTY_ADVISOR_CONFIG.planSummary}</p>
                </div>
                <div className="rounded-xs border border-hairline bg-surface-1 p-3 text-[12px] text-ink-muted">
                  <div className="font-semibold text-ink">顧問聯繫窗口</div>
                  <div className="mt-1 space-y-0.5">
                    {advisor.name.trim() && (
                      <div>
                        {advisor.name.trim()}
                        {advisor.title.trim() ? ` · ${advisor.title.trim()}` : ''}
                      </div>
                    )}
                    {advisor.publicEmail.trim() && <div>Email：{advisor.publicEmail.trim()}</div>}
                    {advisor.lineId.trim() && <div>LINE：{advisor.lineId.trim()}</div>}
                    {!advisor.name.trim() &&
                      !advisor.publicEmail.trim() &&
                      !advisor.lineId.trim() && <div>尚未填寫顧問聯絡資訊</div>}
                  </div>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="mt-4">
            <article
              className="mx-auto flex aspect-[16/9] max-w-[960px] flex-col justify-between rounded-sm border border-hairline bg-canvas p-5 sm:p-10"
              style={{ fontFamily: theme.bodyFont }}
            >
              <div className="flex items-center justify-between border-b border-hairline pb-3">
                <span
                  className="text-[12px] font-bold"
                  style={{ color: theme.safeTextHex, fontFamily: theme.headingFont }}
                >
                  SalesPilot OS
                </span>
                <span className="mono-metric text-[11px] uppercase text-ink-subtle">
                  {currentSlide.kicker}
                </span>
              </div>

              <div className="my-auto py-4">
                <h3
                  className="text-[20px] font-bold leading-tight sm:text-[28px]"
                  style={{ color: theme.safeTextHex, fontFamily: theme.headingFont }}
                >
                  {currentSlide.title}
                </h3>
                <p className="mt-2 text-[13px] text-ink-muted sm:text-[15px]">
                  {currentSlide.subtitle}
                </p>
                <ul className="mt-4 list-disc space-y-1.5 pl-5 text-[12px] text-ink sm:text-[14px]">
                  {currentSlide.bullets.map((b) => (
                    <li key={b}>{b}</li>
                  ))}
                </ul>
                {currentSlide.callout && (
                  <div
                    className="mt-4 border border-hairline border-l-2 bg-surface-1 px-3 py-2 text-[12px] font-medium text-ink"
                    style={{ borderLeftColor: theme.safeDividerHex }}
                  >
                    {currentSlide.callout}
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between border-t border-hairline pt-2.5 font-mono text-[11px] text-ink-subtle">
                <span>
                  {isExpertView
                    ? 'EXPORT: 0 <script> · break-after slides 1–10'
                    : '誠實邊界 · 預設 PAUSED'}
                </span>
                <span>
                  {currentSlide.index} / {slides.length}
                </span>
              </div>
            </article>
          </div>
        )}
      </section>

      {/* 6 Objection Handler Cards */}
      <section aria-label="6 大異議即時拆解卡" className="sp-card p-5">
        <div className="border-b border-hairline pb-3">
          <h2 className="text-[16px] font-semibold text-ink">6 大常見異議應答卡</h2>
          <p className="mt-0.5 text-[12px] text-ink-muted">
            現場討論遇到顧慮時快速對應，並一鍵跳轉至對應展示頁面（LIVE 模式下會保留資安提醒）。
          </p>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {OBJECTION_HANDLER_CARDS.map((card) => (
            <article
              key={card.id}
              className="flex flex-col justify-between gap-3 rounded-md border border-hairline bg-canvas p-4"
            >
              <div>
                <span className="sp-badge border border-hairline bg-surface-1 text-[11px] text-ink-muted">
                  {card.category}
                </span>
                <h3 className="mt-2 text-[14px] font-semibold text-ink">{card.question}</h3>
                <p className="mt-1.5 text-[12px] leading-relaxed text-ink-muted">
                  {card.response}
                </p>
              </div>
              <div className="border-t border-hairline pt-2.5">
                {card.triggersOnePagerHint ? (
                  <button
                    type="button"
                    onClick={handleDownloadOnePager}
                    className="inline-flex min-h-[44px] items-center gap-1.5 text-[12px] font-medium text-ink hover:underline md:min-h-[30px]"
                  >
                    <Download className="h-3.5 w-3.5" />
                    直接匯出 One-Pager 給老闆看
                  </button>
                ) : (
                  <div className="space-y-1.5">
                    {isLiveMode && (
                      <div className="text-[11px] font-medium text-semantic-warning">
                        提醒：目前在 LIVE 環境，投影前請先確認切回 DEMO 或遮罩客戶資料。
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => onNavigate?.(card.targetTab)}
                      className="inline-flex min-h-[44px] items-center gap-1.5 text-[12px] font-medium text-ink hover:underline md:min-h-[30px]"
                    >
                      <span>{card.targetLabel}</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
