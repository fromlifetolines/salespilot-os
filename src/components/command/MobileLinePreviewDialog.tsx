import { useEffect, useId, useRef } from 'react';
import {
  CheckCircle2,
  Lock,
  Smartphone,
  UserRoundCheck,
  Wand2,
  X,
  XCircle,
} from 'lucide-react';
import type { ApprovalTask, Tenant } from '../../types/salespilot';
import type { ComplianceScanOutput } from '../../services/complianceEngine';

interface MobileLinePreviewDialogProps {
  open: boolean;
  tenant: Tenant;
  task: ApprovalTask | null;
  scan: ComplianceScanOutput | null;
  killSwitchActive: boolean;
  onApprove: (taskId: string) => void;
  onApplySafeRewrite: (taskId: string, safeText: string) => void;
  onReject: (taskId: string) => void;
  onHandoff: (taskId: string) => void;
  onClose: () => void;
}

export function MobileLinePreviewDialog({
  open,
  tenant,
  task,
  scan,
  killSwitchActive,
  onApprove,
  onApplySafeRewrite,
  onReject,
  onHandoff,
  onClose,
}: MobileLinePreviewDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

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
    if (dialog) dialog.returnValue = '';
    onClose();
  };

  const isHardLocked =
    Boolean(scan && scan.status === 'hard_locked' && !task?.liabilityAcknowledged);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onClose={handleClose}
      className="w-[min(420px,calc(100vw-24px))] p-0"
    >
      <div className="p-4">
        <div className="flex items-center justify-between border-b border-hairline pb-3">
          <div className="flex items-center gap-2">
            <Smartphone className="h-4 w-4 text-ink" />
            <h1 id={titleId} className="text-[14px] font-semibold text-ink">
              老闆手機 LINE 核准卡片預覽
            </h1>
          </div>
          <form method="dialog">
            <button
              type="submit"
              aria-label="關閉預覽"
              className="flex h-7 w-7 items-center justify-center rounded-sm text-ink-subtle hover:bg-surface-1 hover:text-ink"
            >
              <X className="h-4 w-4" />
            </button>
          </form>
        </div>

        {!task || !scan ? (
          <div className="py-8 text-center text-[13px] text-ink-muted">
            目前沒有待審批草稿可預覽。
          </div>
        ) : (
          <div className="mt-4 rounded-lg border border-hairline-strong bg-surface-1 p-3">
            {/* Simulated Phone Status Header */}
            <div className="mb-2.5 flex items-center justify-between text-[11px] text-ink-subtle mono-metric">
              <span>LINE Notify · SalesPilot 審批官</span>
              <span>{task.createdAt.slice(-5)}</span>
            </div>

            {/* LINE Flex Card */}
            <div className="overflow-hidden rounded-md border border-hairline bg-canvas">
              <div className="border-b border-hairline bg-primary px-3.5 py-2.5 text-on-primary">
                <div className="flex items-center justify-between text-[11px] opacity-80 mono-metric">
                  <span>{tenant.shortName}</span>
                  <span>{task.costLabel}</span>
                </div>
                <div className="mt-0.5 text-[13px] font-semibold">
                  [{task.agentCode}] 擬回覆：{task.leadName}
                </div>
              </div>

              <div className="space-y-2.5 p-3.5 text-[12px]">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="sp-badge border border-hairline bg-surface-1 text-ink-muted">
                    {task.channel}
                  </span>
                  <span
                    className={`sp-badge border mono-metric ${
                      scan.status === 'hard_locked'
                        ? 'border-semantic-error-border bg-semantic-error-bg text-semantic-error'
                        : scan.status === 'warning'
                          ? 'border-semantic-warning/30 bg-semantic-warning-bg text-semantic-warning'
                          : 'border-semantic-success/30 bg-semantic-success-bg text-semantic-success'
                    }`}
                  >
                    {scan.status === 'hard_locked'
                      ? `法規紅線攔截 (${scan.flaggedTerms.length})`
                      : scan.status === 'warning'
                        ? '建議微調用語'
                        : '合規掃描通過'}
                  </span>
                </div>

                <p className="rounded-sm border border-hairline bg-surface-1 p-2.5 text-[12px] leading-relaxed text-ink">
                  {task.content}
                </p>

                {isHardLocked && (
                  <button
                    type="button"
                    onClick={() => onApplySafeRewrite(task.id, scan.rewrittenSafeText)}
                    className="flex h-[34px] w-full items-center justify-center gap-1.5 rounded-sm border border-accent-action/30 bg-canvas text-[12px] font-medium text-accent-action hover:bg-surface-1"
                  >
                    <Wand2 className="h-3.5 w-3.5" />
                    一鍵套用合規安全詞解鎖
                  </button>
                )}

                <div className="grid grid-cols-1 gap-1.5 pt-1">
                  <button
                    type="button"
                    disabled={isHardLocked || killSwitchActive || task.status !== 'pending'}
                    onClick={() => {
                      onApprove(task.id);
                      onClose();
                    }}
                    className="sp-btn-primary w-full disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    {isHardLocked ? (
                      <>
                        <Lock className="h-3.5 w-3.5" />
                        高風險禁語鎖定中
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        一鍵批准發送
                      </>
                    )}
                  </button>

                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      disabled={task.status !== 'pending'}
                      onClick={() => {
                        onHandoff(task.id);
                        onClose();
                      }}
                      className="sp-btn-secondary w-full text-[12px] disabled:opacity-45"
                    >
                      <UserRoundCheck className="h-3.5 w-3.5" />
                      轉派真人
                    </button>
                    <button
                      type="button"
                      disabled={task.status !== 'pending'}
                      onClick={() => {
                        onReject(task.id);
                        onClose();
                      }}
                      className="sp-btn-danger w-full text-[12px] disabled:opacity-45"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      駁回草稿
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </dialog>
  );
}
