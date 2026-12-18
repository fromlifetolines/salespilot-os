import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  FileText,
  Globe,
  Loader2,
  MessageSquareText,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import type { CompanyBrain, Tenant } from '../../types/salespilot';
import { parseRawCompanyInput, type ParsedBrainResult } from '../../utils/brainParser';

type IngestTab = 'url' | 'file' | 'narrative';

interface BrainIngestPanelProps {
  tenant: Tenant;
  brain: CompanyBrain;
  onApplyParsedResult: (
    result: ParsedBrainResult,
    websiteOverride?: string,
  ) => void;
}

const DEMO_URLS = [
  {
    label: '示範官網 A：醫美專科診所（觸發高風險）',
    url: 'https://lumiere-med.example.tw/thermage-clinic',
    simulatedText:
      '台北光采皮膚專科醫美診所主打原廠鳳凰電波 900 發與蜂巢皮秒雷射，參考價格帶 NT$8,800 – NT$95,000。全院由皮膚科專科醫師親自評估，術前當面拆封掃描原廠防偽 QR Code，單次透明收費不強迫推銷包套。客人最常問會不會被顧問關小房間推銷、打到水貨探頭怎麼辦，以及術後修復期幾天可以上妝。',
  },
  {
    label: '示範官網 B：CNC 自動化設備（B2B 服務）',
    url: 'https://jufeng-cnc.example.tw/robot-loader-r600',
    simulatedText:
      '鉅鋒精密自動化設備位於台中精密園區，主力產品為 JF-R600 CNC 自動上下料標準模組，價格區間 NT$185萬 – NT$260萬。與同業最大差異是免大改發那科控制器，廠內先預組 90%，僅需週末 2 天停機對接，快換夾爪 15 分鐘完成換線。廠長最常問少量多樣換線會不會太慢、停機太久怎麼辦、大概幾個月能回本。',
  },
] as const;

const NARRATIVE_TEMPLATE =
  '我們在台北與桃園做「商業空間與牙醫診所無障礙裝修」，平均案量 NT$250萬 – NT$550萬。跟一般室內設計公司不同的是，我們熟悉醫療消防安檢與給排水管線法規，圖面一次過審率達 96%，並提供每週五工地攝影進度表。屋主與院長最常問工期會不會延誤影響開幕、報價單會不會事後亂追加費用。';

const PARSE_STEPS = [
  '步驟 1：偵測商業型態（6 大類型自動分類）與讀取產品結構',
  '步驟 2：萃取差異化優勢與 VOC 客戶抗拒痛點',
  '步驟 3：建立 GEO 品牌實體中心（Entity Hub）與 5 大 AI 提問情境',
  '步驟 4：掛載台灣產業合規字典（醫療／保健／金融自動標記高風險）',
] as const;

export function BrainIngestPanel({
  tenant,
  brain,
  onApplyParsedResult,
}: BrainIngestPanelProps) {
  const [activeTab, setActiveTab] = useState<IngestTab>('narrative');
  const [urlInput, setUrlInput] = useState(tenant.website);
  const [urlSimulatedBody, setUrlSimulatedBody] = useState('');

  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [uploadedFileContent, setUploadedFileContent] = useState('');
  const [uploadedFileMeta, setUploadedFileMeta] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const [narrativeText, setNarrativeText] = useState('');

  const [isParsing, setIsParsing] = useState(false);
  const [parseStepIndex, setParseStepIndex] = useState(-1);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [lastResultLog, setLastResultLog] = useState<string[] | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const timersRef = useRef<number[]>([]);

  useEffect(() => {
    setUrlInput(tenant.website);
    setUrlSimulatedBody('');
    setUploadedFileName(null);
    setUploadedFileContent('');
    setUploadedFileMeta(null);
    setNarrativeText('');
    setErrorMessage(null);
    setLastResultLog(null);
    setIsParsing(false);
    setParseStepIndex(-1);
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  }, [tenant.id, tenant.website]);

  useEffect(() => {
    return () => {
      timersRef.current.forEach((id) => window.clearTimeout(id));
    };
  }, []);

  const handleFileObject = (file: File) => {
    setErrorMessage(null);
    const lowerName = file.name.toLowerCase();
    const isTextLike =
      lowerName.endsWith('.txt') ||
      lowerName.endsWith('.md') ||
      lowerName.endsWith('.csv');
    const isPdf = lowerName.endsWith('.pdf');

    if (!isTextLike && !isPdf) {
      setErrorMessage('僅支援 .txt、.md、.csv 或 .pdf 公司簡介與產品型錄檔案。');
      return;
    }

    const sizeKb = Math.max(1, Math.round(file.size / 1024));

    if (isPdf) {
      const baseTitle = file.name.replace(/\.pdf$/i, '').replace(/[_-]+/g, ' ');
      const simulatedPdfText = `${baseTitle} 產品型錄與公司簡介：提供客製化核心方案（參考價帶 NT$38,000 – NT$280,000），主打流程透明、專人售後追蹤與明確交付標準。客戶常問價格差異、交付時間與售後保固方式。`;
      setUploadedFileName(file.name);
      setUploadedFileContent(simulatedPdfText);
      setUploadedFileMeta(`PDF 檔名解析模式 · ${sizeKb} KB`);
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result.trim() : '';
      if (!content) {
        setErrorMessage(`檔案「${file.name}」內容為空，請選擇有文字資料的檔案。`);
        return;
      }
      setUploadedFileName(file.name);
      setUploadedFileContent(content);
      setUploadedFileMeta(`FileReader 實讀成功 · ${sizeKb} KB · ${content.length} 字`);
    };
    reader.onerror = () => {
      setErrorMessage(`讀取檔案「${file.name}」失敗，請確認檔案權限後重試。`);
    };
    reader.readAsText(file, 'UTF-8');
  };

  const handleStartParse = () => {
    setErrorMessage(null);
    setLastResultLog(null);

    let sourceLabel = '';
    let rawText = '';
    let websiteOverride: string | undefined;

    if (activeTab === 'url') {
      const trimmedUrl = urlInput.trim();
      if (!trimmedUrl || !/^https?:\/\//i.test(trimmedUrl)) {
        setErrorMessage('請輸入有效的官網網址（需包含 https:// 或 http://），或點選上方示範網址。');
        return;
      }
      sourceLabel = `官網掃描：${trimmedUrl}`;
      websiteOverride = trimmedUrl;
      rawText =
        urlSimulatedBody ||
        `官網 ${trimmedUrl} 掃描內容：${tenant.name}（${tenant.industry}），主打透明報價與專業顧問服務，解決客戶擔心踩雷與溝通耗時的痛點。`;
    } else if (activeTab === 'file') {
      if (!uploadedFileName || !uploadedFileContent.trim()) {
        setErrorMessage('請先拖拉或選擇一份 .txt / .md / .csv / .pdf 公司簡介檔案。');
        return;
      }
      sourceLabel = `檔案匯入：${uploadedFileName}`;
      rawText = uploadedFileContent;
    } else {
      if (narrativeText.trim().length < 12) {
        setErrorMessage('請在白話口述區輸入至少 12 個字（例如賣什麼、客人常問什麼、比同業強在哪）。');
        return;
      }
      sourceLabel = '白話口述匯入';
      rawText = narrativeText.trim();
    }

    setIsParsing(true);
    setParseStepIndex(0);

    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];

    const stepDurationMs = 750; // 4 steps x 750ms = 3.0s

    timersRef.current.push(
      window.setTimeout(() => setParseStepIndex(1), stepDurationMs),
      window.setTimeout(() => setParseStepIndex(2), stepDurationMs * 2),
      window.setTimeout(() => setParseStepIndex(3), stepDurationMs * 3),
      window.setTimeout(() => {
        const parsed = parseRawCompanyInput({
          sourceLabel,
          rawText,
          currentTenant: tenant,
          currentBrain: brain,
        });
        onApplyParsedResult(parsed, websiteOverride);
        setLastResultLog(parsed.extractedSummaryLog);
        setIsParsing(false);
        setParseStepIndex(4);
      }, stepDurationMs * 4),
    );
  };

  const progressPct =
    parseStepIndex < 0 ? 0 : Math.min(100, Math.round(((parseStepIndex + 1) / 4) * 100));

  return (
    <section aria-label="多源資料匯入區" className="sp-card p-5">
      <div className="flex flex-col justify-between gap-3 border-b border-hairline pb-3.5 lg:flex-row lg:items-center">
        <div className="min-w-0">
          <h2 className="text-[16px] font-semibold text-ink">多源資料匯入建檔</h2>
          <p className="mt-0.5 text-[13px] text-ink-muted">
            不懂行銷術語也沒關係：貼網址、丟簡介檔或直接用白話描述，系統 3 秒整理成結構化企業大腦。
          </p>
        </div>

        {/* 3 Intake Mode Selector Tabs */}
        <div
          role="tablist"
          aria-label="資料匯入方式"
          className="inline-flex max-w-full shrink-0 flex-nowrap overflow-x-auto rounded-sm border border-hairline bg-surface-1 p-0.5"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'url'}
            onClick={() => {
              setActiveTab('url');
              setErrorMessage(null);
            }}
            className={`inline-flex h-[30px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xs px-2.5 text-[12px] font-medium transition-colors ${
              activeTab === 'url'
                ? 'bg-canvas text-ink shadow-[inset_0_0_0_1px_var(--color-hairline)]'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            <Globe className="h-3.5 w-3.5 shrink-0" />
            入口 A 官網掃描
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'file'}
            onClick={() => {
              setActiveTab('file');
              setErrorMessage(null);
            }}
            className={`inline-flex h-[30px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xs px-2.5 text-[12px] font-medium transition-colors ${
              activeTab === 'file'
                ? 'bg-canvas text-ink shadow-[inset_0_0_0_1px_var(--color-hairline)]'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            <Upload className="h-3.5 w-3.5 shrink-0" />
            入口 B 檔案匯入
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'narrative'}
            onClick={() => {
              setActiveTab('narrative');
              setErrorMessage(null);
            }}
            className={`inline-flex h-[30px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xs px-2.5 text-[12px] font-medium transition-colors ${
              activeTab === 'narrative'
                ? 'bg-canvas text-ink shadow-[inset_0_0_0_1px_var(--color-hairline)]'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            <MessageSquareText className="h-3.5 w-3.5 shrink-0" />
            入口 C 白話口述
          </button>
        </div>
      </div>

      {/* Active Intake Input Body */}
      <div className="mt-4">
        {activeTab === 'url' && (
          <div className="space-y-3">
            <label htmlFor="brain-url-input" className="block text-[12px] font-medium text-ink">
              輸入公司官網或主力產品頁網址
            </label>
            <input
              id="brain-url-input"
              type="url"
              value={urlInput}
              onChange={(e) => {
                setUrlInput(e.target.value);
                setUrlSimulatedBody('');
              }}
              placeholder="https://your-company.com.tw"
              className="h-[38px] w-full rounded-sm border border-hairline-strong bg-canvas px-3 text-[13px] text-ink mono-metric"
            />
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[12px] text-ink-subtle">快速測試：</span>
              {DEMO_URLS.map((demo) => (
                <button
                  key={demo.url}
                  type="button"
                  onClick={() => {
                    setUrlInput(demo.url);
                    setUrlSimulatedBody(demo.simulatedText);
                    setErrorMessage(null);
                  }}
                  className="inline-flex h-[30px] items-center rounded-sm border border-hairline bg-surface-1 px-2.5 text-[12px] font-medium text-ink-muted transition-colors hover:border-hairline-strong hover:bg-surface-2 hover:text-ink"
                >
                  {demo.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'file' && (
          <div className="space-y-3">
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                const dropped = e.dataTransfer.files[0];
                if (dropped) handleFileObject(dropped);
              }}
              className={`flex flex-col items-center justify-center rounded-md border border-dashed p-6 text-center transition-colors ${
                isDragging
                  ? 'border-accent-action bg-surface-1'
                  : 'border-hairline-strong bg-surface-1/60 hover:bg-surface-1'
              }`}
            >
              <FileText className="h-6 w-6 text-ink-muted" />
              <p className="mt-2 text-[13px] font-medium text-ink">
                拖拉公司簡介或產品型錄到此處，或點擊選擇電腦檔案
              </p>
              <p className="mt-1 text-[12px] text-ink-subtle">
                支援 .txt / .md / .csv（FileReader 實讀文字）與 .pdf（讀取檔名結構化萃取）
              </p>
              <input
                ref={fileInputRef}
                type="file"
                accept=".txt,.md,.csv,.pdf,text/plain,text/markdown,text/csv,application/pdf"
                aria-label="選擇公司簡介檔案"
                onChange={(e) => {
                  const selected = e.target.files?.[0];
                  if (selected) handleFileObject(selected);
                  e.target.value = '';
                }}
                className="sr-only"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="sp-btn-secondary mt-3"
              >
                <Upload className="h-3.5 w-3.5" />
                選擇電腦檔案
              </button>
            </div>

            {uploadedFileName && (
              <div className="rounded-md border border-hairline bg-canvas p-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <span className="text-[13px] font-semibold text-ink">{uploadedFileName}</span>
                    {uploadedFileMeta && (
                      <span className="mono-metric ml-2 text-[11px] text-semantic-success">
                        {uploadedFileMeta}
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    aria-label="移除已上傳檔案"
                    onClick={() => {
                      setUploadedFileName(null);
                      setUploadedFileContent('');
                      setUploadedFileMeta(null);
                    }}
                    className="flex h-7 w-7 items-center justify-center rounded-sm text-ink-subtle hover:bg-surface-1 hover:text-ink"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
                <p className="mt-2 line-clamp-3 rounded-xs bg-surface-1 p-2.5 text-[12px] leading-relaxed text-ink-muted">
                  {uploadedFileContent}
                </p>
              </div>
            )}
          </div>
        )}

        {activeTab === 'narrative' && (
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="brain-narrative-input" className="text-[12px] font-medium text-ink">
                用白話貼上：你們賣什麼、價格帶、客人常問什麼、比同業強在哪？
              </label>
              <button
                type="button"
                onClick={() => {
                  setNarrativeText(NARRATIVE_TEMPLATE);
                  setErrorMessage(null);
                }}
                className="text-[12px] font-medium text-accent-action hover:underline"
              >
                填入白話口述示範
              </button>
            </div>
            <textarea
              id="brain-narrative-input"
              rows={4}
              value={narrativeText}
              onChange={(e) => setNarrativeText(e.target.value)}
              placeholder="例如：我們在台中賣中小企業專用 CNC 自動上下料設備，一套約 180–260 萬。客戶最常擔心少量多樣換線太慢、裝機要停工很久。我們的優勢是週末 2 天就裝好、換線只要 15 分鐘..."
              className="w-full rounded-sm border border-hairline-strong bg-canvas p-3 text-[13px] leading-relaxed text-ink"
            />
          </div>
        )}
      </div>

      {/* Validation Error Banner */}
      {errorMessage && (
        <div
          role="alert"
          className="mt-3 flex items-center gap-2 rounded-sm border border-semantic-error-border bg-semantic-error-bg px-3 py-2 text-[12px] font-medium text-semantic-error"
        >
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Action Footer */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <span className="text-[12px] text-ink-subtle">
          解析結果會直接寫入當前租戶（{tenant.shortName}）的企業大腦並自動存檔。
        </span>

        <button
          type="button"
          disabled={isParsing}
          onClick={handleStartParse}
          className="sp-btn-primary disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isParsing ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              AI 深度建檔解析中...
            </>
          ) : (
            <>
              <Sparkles className="h-4 w-4" />
              啟動 AI 深度建檔解析
            </>
          )}
        </button>
      </div>

      {/* 3-Second 4-Step Parsing Progress Panel */}
      {(isParsing || parseStepIndex >= 0) && (
        <div
          aria-live="polite"
          className="mt-4 rounded-md border border-hairline bg-surface-1 p-4"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12px] font-semibold text-ink">
              {isParsing ? '正在解析企業知識結構（約 3 秒）' : '企業大腦解析完成，已更新至下方 6 張知識卡片'}
            </span>
            <span className="mono-metric text-[12px] font-semibold text-accent-action">
              {progressPct}%
            </span>
          </div>

          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-hairline">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                isParsing ? 'bg-accent-action' : 'bg-semantic-success'
              }`}
              style={{ width: `${progressPct}%` }}
            />
          </div>

          <ol className="mt-3 space-y-1.5">
            {PARSE_STEPS.map((label, idx) => {
              const isDone = parseStepIndex > idx || (!isParsing && parseStepIndex >= 4);
              const isCurrent = isParsing && parseStepIndex === idx;
              return (
                <li
                  key={label}
                  className={`flex items-center gap-2 text-[12px] ${
                    isDone
                      ? 'font-medium text-ink'
                      : isCurrent
                        ? 'font-semibold text-accent-action'
                        : 'text-ink-subtle'
                  }`}
                >
                  {isDone ? (
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-semantic-success" />
                  ) : isCurrent ? (
                    <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-accent-action" />
                  ) : (
                    <span className="h-3.5 w-3.5 shrink-0 rounded-full border border-hairline-strong" />
                  )}
                  <span>{label}</span>
                </li>
              );
            })}
          </ol>

          {!isParsing && lastResultLog && (
            <div className="mt-3 rounded-sm border border-semantic-success/30 bg-semantic-success-bg px-3 py-2 text-[12px] text-semantic-success">
              <div className="font-semibold">本次萃取摘要：</div>
              <ul className="mt-1 space-y-0.5">
                {lastResultLog.map((item) => (
                  <li key={item}>• {item}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
