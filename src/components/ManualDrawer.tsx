import { useEffect, useId, useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Check,
  Download,
  FileCode2,
  X,
} from 'lucide-react';
import type { RouteTabId } from '../types/salespilot';
import { triggerBlobDownload } from '../utils/brainExport';
import {
  generateManualHtml,
  generateManualMarkdown,
  getManualPagesOverview,
  QUICK_START_STEPS,
} from '../utils/manualContent';

interface ManualDrawerProps {
  open: boolean;
  isAdmin?: boolean;
  onClose: () => void;
  onNavigate: (tab: RouteTabId) => void;
}

export function ManualDrawer({
  open,
  isAdmin = false,
  onClose,
  onNavigate,
}: ManualDrawerProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [downloadNotice, setDownloadNotice] = useState<string | null>(null);
  const visiblePages = getManualPagesOverview(isAdmin);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      setDownloadNotice(null);
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  const handleClose = () => {
    const dialog = dialogRef.current;
    if (dialog) dialog.returnValue = '';
    onClose();
  };

  const handleDownloadHtml = () => {
    triggerBlobDownload(
      'SalesPilot-OS-操作手冊與功能介紹.html',
      generateManualHtml({ isAdmin }),
      'text/html;charset=utf-8',
    );
    setDownloadNotice('已下載 SalesPilot-OS-操作手冊與功能介紹.html（可用瀏覽器開啟並另存 PDF）');
  };

  const handleDownloadMd = () => {
    triggerBlobDownload(
      'SalesPilot-OS-操作手冊與功能介紹.md',
      generateManualMarkdown({ isAdmin }),
      'text/markdown;charset=utf-8',
    );
    setDownloadNotice('已下載 SalesPilot-OS-操作手冊與功能介紹.md');
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onClose={handleClose}
      onClick={(e) => {
        if (e.target === dialogRef.current) {
          handleClose();
        }
      }}
      className="sp-drawer-dialog w-[min(560px,100vw)] border-l border-hairline-strong bg-canvas p-0 shadow-modal"
    >
      <div className="flex h-full flex-col">
        {/* Drawer Header */}
        <div className="flex items-center justify-between border-b border-hairline px-5 py-4">
          <div className="flex items-center gap-2">
            <BookOpen className="h-4 w-4 text-ink" />
            <h1 id={titleId} className="text-[16px] font-semibold text-ink">
              SalesPilot OS 操作手冊與功能介紹
            </h1>
          </div>
          <form method="dialog">
            <button
              type="submit"
              aria-label="關閉操作手冊"
              className="flex h-8 w-8 items-center justify-center rounded-sm text-ink-subtle hover:bg-surface-1 hover:text-ink"
            >
              <X className="h-4 w-4" />
            </button>
          </form>
        </div>

        {/* Download Bar */}
        <div className="border-b border-hairline bg-surface-1 px-5 py-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadHtml}
              className="sp-btn-primary h-[34px] text-[12px]"
            >
              <Download className="h-3.5 w-3.5" />
              下載 HTML 手冊（可列印存 PDF）
            </button>
            <button
              type="button"
              onClick={handleDownloadMd}
              className="sp-btn-secondary h-[34px] text-[12px]"
            >
              <FileCode2 className="h-3.5 w-3.5" />
              下載 Markdown 版
            </button>
          </div>
          {downloadNotice && (
            <p
              role="status"
              className="mt-2 flex items-center gap-1.5 text-[12px] font-medium text-semantic-success"
            >
              <Check className="h-3.5 w-3.5 shrink-0" />
              <span>{downloadNotice}</span>
            </p>
          )}
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4 text-[13px]">
          {/* Plain-Language Overview */}
          <section>
            <h2 className="text-[14px] font-semibold text-ink">一、白話系統總覽</h2>
            <p className="mt-1.5 leading-relaxed text-ink-muted">
              SalesPilot OS 是企業的「AI 虛擬行銷業務部」：先用第 0 層企業大腦讀懂產品、價格與禁語，再讓 AI 在 2 分鐘內擬好 LINE／Email 回覆草稿由您把關批准，最後用白話月報算清楚每個月省下多少業務薪資與 LINE 推播費。
            </p>
            <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div className="rounded-md border border-hairline bg-surface-1 p-3">
                <div className="text-[12px] font-semibold text-ink">DEMO 展示模式（預設）</div>
                <p className="mt-1 text-[12px] text-ink-muted">
                  未登入時自動載入本機範例資料，零真實資料庫查詢，確保公開網址無個資風險。
                </p>
              </div>
              <div className="rounded-md border border-hairline bg-surface-1 p-3">
                <div className="text-[12px] font-semibold text-ink">LIVE 真實營運（登入解鎖）</div>
                <p className="mt-1 text-[12px] text-ink-muted">
                  透過 Supabase Auth 登入後讀寫真實租戶資料，管理員信箱另行解鎖代理商管理中心。
                </p>
              </div>
              <div className="rounded-md border border-hairline bg-surface-1 p-3 sm:col-span-2">
                <div className="text-[12px] font-semibold text-ink">雙視圖切換：老闆極簡 ／ 專家稽核</div>
                <p className="mt-1 text-[12px] text-ink-muted">
                  頂部工具列可切換顯示密度。「老闆極簡」突出大數字、起飛前 5 燈與下一步動作；「專家稽核」展開資料來源浮水印、8 項追蹤門檻與各構面權重分數。
                </p>
              </div>
            </div>
          </section>

          {/* 3-Minute Quick Start */}
          <section>
            <h2 className="text-[14px] font-semibold text-ink">二、3 分鐘上手路線</h2>
            <div className="mt-2 space-y-2">
              {QUICK_START_STEPS.map((step) => (
                <div
                  key={step.stepNo}
                  className="flex flex-col justify-between gap-2 rounded-md border border-hairline bg-surface-1 p-3 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="mono-metric text-[11px] font-semibold text-accent-action">
                        {step.stepNo} {step.minute}
                      </span>
                      <span className="font-semibold text-ink">{step.title}</span>
                    </div>
                    <p className="mt-1 text-[12px] leading-relaxed text-ink-muted">
                      {step.action}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onNavigate(step.targetTab);
                      handleClose();
                    }}
                    className="inline-flex h-[30px] shrink-0 items-center gap-1 rounded-sm border border-hairline bg-canvas px-2.5 text-[12px] font-medium text-ink hover:bg-surface-2"
                  >
                    前往
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </section>

          {/* 4-Pillar + Admin Plain Explanation Table */}
          <section>
            <h2 className="text-[14px] font-semibold text-ink">
              {isAdmin ? '三、四大核心支柱與管理專區說明表' : '三、四大核心功能說明表'}
            </h2>
            <div className="mt-2 overflow-hidden rounded-md border border-hairline">
              <table className="w-full border-collapse text-left text-[12px]">
                <thead>
                  <tr className="border-b border-hairline bg-surface-1 text-ink-muted">
                    <th className="px-3 py-2 font-semibold">分頁</th>
                    <th className="px-3 py-2 font-semibold">人話說明</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-hairline">
                  {visiblePages.map((row) => (
                    <tr key={row.index} className="align-top">
                      <td className="px-3 py-2.5 font-medium text-ink">
                        <div>
                          <span className="mono-metric mr-1 text-ink-subtle">{row.index}.</span>
                          {row.name.split('（')[0]}
                        </div>
                        <span
                          className={`mt-1 inline-block rounded-xs px-1.5 py-0.5 text-[10px] font-medium ${
                            row.bossVisible
                              ? 'bg-semantic-success-bg text-semantic-success'
                              : 'bg-surface-1 text-ink-subtle'
                          }`}
                        >
                          {row.bossVisible ? '老闆可用' : '僅授權管理員'}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 leading-relaxed text-ink-muted">
                        <div>{row.plainPurpose}</div>
                        <div className="mt-1 text-[11px] text-ink-subtle">
                          時機：{row.whenToUse}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      </div>
    </dialog>
  );
}
