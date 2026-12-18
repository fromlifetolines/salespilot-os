import { useEffect, useId, useRef } from 'react';
import { AlertOctagon, ShieldCheck, X } from 'lucide-react';

interface KillSwitchDialogProps {
  open: boolean;
  isCurrentlyActive: boolean;
  tenantName: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export function KillSwitchDialog({
  open,
  isCurrentlyActive,
  tenantName,
  onConfirm,
  onCancel,
}: KillSwitchDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  const handleClose = () => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const choice = dialog.returnValue;
    dialog.returnValue = '';
    if (choice === 'confirm') {
      onConfirm();
    } else {
      onCancel();
    }
  };

  const activating = !isCurrentlyActive;

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-describedby={descId}
      onClose={handleClose}
      className="w-[min(460px,calc(100vw-32px))] p-0"
    >
      <div className="p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div
              className={
                activating
                  ? 'mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-semantic-error-border bg-semantic-error-bg text-semantic-error'
                  : 'mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-hairline bg-semantic-success-bg text-semantic-success'
              }
            >
              {activating ? <AlertOctagon className="h-5 w-5" /> : <ShieldCheck className="h-5 w-5" />}
            </div>
            <div>
              <h1 id={titleId} className="text-[16px] font-semibold leading-snug text-ink">
                {activating ? '確認啟動全局 Kill Switch？' : '確認解除全局 Kill Switch？'}
              </h1>
              <p className="mt-1 text-xs text-ink-muted">
                作用範圍：全站所有租戶（目前檢視：{tenantName}）
              </p>
            </div>
          </div>

          <form method="dialog">
            <button
              type="submit"
              value="cancel"
              aria-label="關閉確認視窗"
              className="flex h-8 w-8 items-center justify-center rounded-sm text-ink-subtle transition-colors hover:bg-surface-1 hover:text-ink"
            >
              <X className="h-4 w-4" />
            </button>
          </form>
        </div>

        <div
          id={descId}
          className="mt-4 rounded-md border border-hairline bg-surface-1 p-3.5 text-[13px] leading-relaxed text-ink-muted"
        >
          {activating ? (
            <ul className="space-y-1.5">
              <li>• 立即凍結 A01–A05 所有對外 LINE 回覆、Email 培育與草稿排程。</li>
              <li>• 全站介面邊框轉為警戒紅，直到您再次手動確認解除。</li>
              <li>• 已進線的客戶對話紀錄與審批清單會完整保留，不會遺失。</li>
            </ul>
          ) : (
            <ul className="space-y-1.5">
              <li>• 解除後，已啟用的 AI 虛擬員工將恢復依「實習生／正職」規則運行。</li>
              <li>• 高風險產業（如醫療）禁語硬鎖與 LINE 輕用量 80% 告警仍維持生效。</li>
            </ul>
          )}
        </div>

        <form method="dialog" className="mt-5 flex items-center justify-end gap-2.5">
          <button
            type="submit"
            value="cancel"
            autoFocus
            className="sp-btn-secondary"
          >
            取消，維持現狀
          </button>
          <button
            type="submit"
            value="confirm"
            className={activating ? 'sp-btn-danger font-semibold' : 'sp-btn-primary'}
          >
            {activating ? '確認立即煞車' : '確認恢復運行'}
          </button>
        </form>
      </div>
    </dialog>
  );
}
