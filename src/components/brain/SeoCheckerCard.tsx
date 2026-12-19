import { useState } from 'react';
import { ExternalLink, Search } from 'lucide-react';
import {
  runSeoAudit,
  type SeoAuditFinding,
  type SeoAuditOutput,
} from '../../services/seoChecker';

function getDotColor(status: SeoAuditFinding['status']): string {
  switch (status) {
    case 'pass':
      return '#16A34A';
    case 'warn':
      return '#D97706';
    case 'fail':
      return '#DC2626';
    default:
      return '#71717A';
  }
}

function getStatusLabel(status: SeoAuditFinding['status']): string {
  switch (status) {
    case 'pass':
      return '通過';
    case 'warn':
      return '待優化';
    case 'fail':
      return '缺漏';
    default:
      return '無法自動檢測';
  }
}

export function SeoCheckerCard() {
  const [urlInput, setUrlInput] = useState('');
  const [draftInput, setDraftInput] = useState('');
  const [result, setResult] = useState<SeoAuditOutput | null>(null);

  const handleRunCheck = (e: React.FormEvent) => {
    e.preventDefault();
    setResult(runSeoAudit(urlInput, draftInput));
  };

  const renderFindings = (title: string, items: SeoAuditFinding[]) => (
    <div className="space-y-2">
      <h3 className="text-[13px] font-semibold text-ink">{title}</h3>
      <div className="divide-y divide-hairline rounded-sm border border-hairline bg-canvas">
        {items.map((item) => (
          <div
            key={item.id}
            className="flex flex-wrap items-start justify-between gap-2 px-3.5 py-2.5 text-[12px]"
          >
            <div className="min-w-0 flex-1">
              <div className="font-medium text-ink">{item.label}</div>
              <div className="mt-0.5 text-ink-muted">{item.detail}</div>
            </div>
            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-hairline bg-surface-1 px-2.5 py-0.5 text-[11px] font-medium text-ink whitespace-nowrap">
              <span
                className="h-1.5 w-1.5 rounded-full"
                style={{ backgroundColor: getDotColor(item.status) }}
              />
              {getStatusLabel(item.status)}
            </span>
          </div>
        ))}
      </div>
    </div>
  );

  return (
    <section aria-label="內容與搜尋安檢器" className="sp-card p-5 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-hairline pb-3">
        <div>
          <h2 className="text-[16px] font-semibold text-ink">
            內容與搜尋安檢器
          </h2>
          <p className="mt-0.5 text-[12px] text-ink-muted">
            純瀏覽器端檢查網址與 HTML／文案草稿結構，不打虛榮總分。外部網域權重與排名請以 Google Search Console 實測為準。
          </p>
        </div>

        <a
          href="./lp/"
          target="_blank"
          rel="noopener noreferrer"
          className="sp-btn-secondary min-h-[44px] md:min-h-[34px] no-underline"
        >
          <ExternalLink className="h-3.5 w-3.5" />
          預覽公開官網門面（./lp/）
        </a>
      </div>

      <form onSubmit={handleRunCheck} className="space-y-4">
        <div>
          <label
            htmlFor="seo-url-input"
            className="mb-1.5 block text-[12px] font-medium text-ink"
          >
            輸入 A｜預計上線網址（選填）
          </label>
          <input
            id="seo-url-input"
            type="text"
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            placeholder="例如：https://yourdomain.com/for/b2b-consulting/"
            className="min-h-[44px] w-full rounded-sm border border-hairline-strong bg-canvas px-3 text-[16px] mono-metric md:min-h-[38px] md:text-[13px]"
          />
        </div>

        <div>
          <label
            htmlFor="seo-draft-input"
            className="mb-1.5 block text-[12px] font-medium text-ink"
          >
            輸入 B｜貼上 HTML 片段或文案草稿（選填）
          </label>
          <textarea
            id="seo-draft-input"
            rows={6}
            value={draftInput}
            onChange={(e) => setDraftInput(e.target.value)}
            placeholder="貼上 <h1>...</h1>、<meta name='description' ...>、<script type='application/ld+json'>... 或純文字草稿"
            className="w-full rounded-sm border border-hairline-strong bg-canvas p-3 text-[16px] leading-relaxed md:text-[13px]"
          />
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            className="sp-btn-primary min-h-[44px] md:min-h-[36px]"
          >
            <Search className="h-3.5 w-3.5" />
            執行結構安檢
          </button>
        </div>
      </form>

      {result && (
        <div className="space-y-4 border-t border-hairline pt-4">
          {renderFindings('網址結構檢核', result.urlFindings)}
          {renderFindings('技術結構與內容轉換檢核', result.htmlFindings)}
        </div>
      )}
    </section>
  );
}
