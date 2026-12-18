import { useState } from 'react';
import { Check, ChevronDown, ChevronUp, Download, FileCode2, FileText } from 'lucide-react';
import type { CompanyBrain, Tenant } from '../../types/salespilot';
import {
  generateBrandProfileJson,
  generateProductMarketingMarkdown,
  triggerBlobDownload,
} from '../../utils/brainExport';

interface BrainExportCardProps {
  tenant: Tenant;
  brain: CompanyBrain;
}

export function BrainExportCard({ tenant, brain }: BrainExportCardProps) {
  const [previewMode, setPreviewMode] = useState<'closed' | 'md' | 'json'>('closed');
  const [downloadedNotice, setDownloadedNotice] = useState<string | null>(null);

  const markdownContent = generateProductMarketingMarkdown(tenant, brain);
  const jsonContent = generateBrandProfileJson(tenant, brain);

  const handleDownloadMarkdown = () => {
    triggerBlobDownload(
      'product-marketing.md',
      markdownContent,
      'text/markdown;charset=utf-8',
    );
    setDownloadedNotice('已下載 .agents/product-marketing.md（product-marketing.md）');
  };

  const handleDownloadJson = () => {
    triggerBlobDownload(
      'brand-profile.json',
      jsonContent,
      'application/json;charset=utf-8',
    );
    setDownloadedNotice('已下載 brand-profile.json');
  };

  return (
    <article className="sp-card flex flex-col p-5 xl:col-span-2">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-hairline pb-3">
        <div>
          <span className="mono-metric text-[11px] font-semibold text-ink-subtle">CARD 06</span>
          <h3 className="text-[16px] font-semibold text-ink">標準知識檔匯出</h3>
          <p className="mt-0.5 text-[13px] text-ink-muted">
            匯出可供 Make.com、Cursor / Antigravity Agent 或內部業務手冊直接讀取的標準知識檔。
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleDownloadMarkdown}
            className="sp-btn-primary"
          >
            <Download className="h-3.5 w-3.5" />
            下載 .agents/product-marketing.md
          </button>

          <button
            type="button"
            onClick={handleDownloadJson}
            className="sp-btn-secondary"
          >
            <FileCode2 className="h-3.5 w-3.5" />
            下載 brand-profile.json
          </button>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 text-[12px] text-ink-muted">
          <span>
            完整度：<strong className="mono-metric text-ink">{brain.readinessScore}%</strong>
          </span>
          <span>
            產品數：<strong className="mono-metric text-ink">{brain.coreProducts.length}</strong>
          </span>
          <span>
            GEO 問句：
            <strong className="mono-metric text-ink">
              {brain.geoProfile.promptScenarios.length}
            </strong>
          </span>
          <span>
            禁用詞：
            <strong className="mono-metric text-ink">
              {brain.brandVoice.forbiddenWords.length}
            </strong>
          </span>
        </div>

        <div className="flex items-center gap-2">
          {downloadedNotice && (
            <span
              role="status"
              className="inline-flex items-center gap-1 text-[12px] font-medium text-semantic-success"
            >
              <Check className="h-3.5 w-3.5" />
              {downloadedNotice}
            </span>
          )}

          <button
            type="button"
            onClick={() =>
              setPreviewMode((prev) => (prev === 'closed' ? 'md' : 'closed'))
            }
            className="inline-flex h-[30px] items-center gap-1 rounded-sm border border-hairline bg-surface-1 px-2.5 text-[12px] font-medium text-ink-muted hover:bg-surface-2 hover:text-ink"
          >
            <FileText className="h-3.5 w-3.5" />
            {previewMode === 'closed' ? '預覽匯出內容' : '收合預覽'}
            {previewMode === 'closed' ? (
              <ChevronDown className="h-3.5 w-3.5" />
            ) : (
              <ChevronUp className="h-3.5 w-3.5" />
            )}
          </button>
        </div>
      </div>

      {previewMode !== 'closed' && (
        <div className="mt-3 rounded-md border border-hairline bg-surface-1 p-3">
          <div className="mb-2 flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setPreviewMode('md')}
              className={`h-[26px] rounded-xs px-2.5 text-[12px] font-medium mono-metric ${
                previewMode === 'md'
                  ? 'bg-primary text-on-primary'
                  : 'border border-hairline bg-canvas text-ink-muted'
              }`}
            >
              .agents/product-marketing.md
            </button>
            <button
              type="button"
              onClick={() => setPreviewMode('json')}
              className={`h-[26px] rounded-xs px-2.5 text-[12px] font-medium mono-metric ${
                previewMode === 'json'
                  ? 'bg-primary text-on-primary'
                  : 'border border-hairline bg-canvas text-ink-muted'
              }`}
            >
              brand-profile.json
            </button>
          </div>

          <pre className="max-h-[280px] overflow-auto rounded-sm border border-hairline bg-canvas p-3 text-[12px] leading-relaxed text-ink mono-metric">
            {previewMode === 'md' ? markdownContent : jsonContent}
          </pre>
        </div>
      )}
    </article>
  );
}
