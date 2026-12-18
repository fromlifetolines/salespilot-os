import { useEffect, useId, useRef, useState } from 'react';
import { Lock, LogIn, ShieldCheck, X } from 'lucide-react';
import {
  signInWithEmailPassword,
  type SupabaseAuthSession,
} from '../services/supabaseAuth';

interface AuthLoginDialogProps {
  open: boolean;
  canAuthenticate: boolean;
  configError: string | null;
  onSuccess: (session: SupabaseAuthSession) => void;
  onClose: () => void;
}

export function AuthLoginDialog({
  open,
  canAuthenticate,
  configError,
  onSuccess,
  onClose,
}: AuthLoginDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const emailId = useId();
  const passwordId = useId();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      setErrorMessage(configError);
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open, configError]);

  const handleClose = () => {
    const dialog = dialogRef.current;
    if (dialog) dialog.returnValue = '';
    setPassword('');
    setErrorMessage(null);
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setErrorMessage(null);
    setSubmitting(true);

    const result = await signInWithEmailPassword(email, password);
    setSubmitting(false);

    if (!result.ok || !result.session) {
      setErrorMessage(
        result.errorMessage ?? '登入失敗，無法完成身分驗證，請稍後重試。',
      );
      return;
    }

    setPassword('');
    onSuccess(result.session);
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
      className="w-[min(420px,calc(100vw-32px))] p-0"
    >
      <div className="p-6">
        <div className="flex items-start justify-between gap-3 border-b border-hairline pb-4">
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-hairline bg-surface-1 text-ink">
              <Lock className="h-4 w-4" />
            </div>
            <div>
              <h1 id={titleId} className="text-[16px] font-semibold text-ink">
                老闆登入（切換至 LIVE 真實營運）
              </h1>
              <p className="mt-1 text-[12px] text-ink-muted">
                僅開放受授權管理帳號登入，系統不開放外部訪客註冊。
              </p>
            </div>
          </div>

          <form method="dialog">
            <button
              type="submit"
              aria-label="關閉登入視窗"
              className="flex h-8 w-8 items-center justify-center rounded-sm text-ink-subtle transition-transform active:scale-[0.98] hover:bg-surface-1 hover:text-ink"
            >
              <X className="h-4 w-4" />
            </button>
          </form>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {!canAuthenticate && (
            <div
              role="alert"
              className="rounded-sm border border-semantic-warning/30 bg-semantic-warning-bg px-3 py-2.5 text-[12px] leading-relaxed text-semantic-warning"
            >
              {configError ??
                '無法切換至 LIVE 模式，目前部署環境未配置 Supabase 公開連線變數，系統維持安全的 DEMO 展示模式。'}
            </div>
          )}

          <div>
            <label
              htmlFor={emailId}
              className="mb-1.5 block text-[12px] font-medium text-ink"
            >
              管理員電子信箱
            </label>
            <input
              id={emailId}
              type="email"
              autoComplete="username"
              required
              disabled={!canAuthenticate || submitting}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="boss@your-company.com"
              className="h-[44px] w-full rounded-sm border border-hairline-strong bg-canvas px-3 text-[14px] text-ink disabled:cursor-not-allowed disabled:opacity-50 md:h-[38px] md:text-[13px]"
            />
          </div>

          <div>
            <label
              htmlFor={passwordId}
              className="mb-1.5 block text-[12px] font-medium text-ink"
            >
              登入密碼
            </label>
            <input
              id={passwordId}
              type="password"
              autoComplete="current-password"
              required
              disabled={!canAuthenticate || submitting}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="請輸入密碼"
              className="h-[44px] w-full rounded-sm border border-hairline-strong bg-canvas px-3 text-[14px] text-ink disabled:cursor-not-allowed disabled:opacity-50 md:h-[38px] md:text-[13px]"
            />
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="rounded-sm border border-semantic-error-border bg-semantic-error-bg px-3 py-2.5 text-[12px] font-medium leading-relaxed text-semantic-error"
            >
              {errorMessage}
            </div>
          )}

          <div className="rounded-sm border border-hairline bg-surface-1 px-3 py-2 text-[11px] leading-relaxed text-ink-muted">
            <span className="inline-flex items-center gap-1 font-medium text-ink">
              <ShieldCheck className="h-3.5 w-3.5 text-semantic-success" />
              權限隔離保護：
            </span>{' '}
            未登入時所有畫面僅載入本機 DEMO 範例資料；登入後才透過 Supabase Auth 存取真實租戶資料。
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={handleClose}
              className="sp-btn-secondary min-h-[44px] md:min-h-[36px]"
            >
              返回 DEMO 展示
            </button>
            <button
              type="submit"
              disabled={!canAuthenticate || submitting}
              aria-disabled={!canAuthenticate || submitting}
              className="sp-btn-primary min-h-[44px] md:min-h-[36px]"
            >
              <LogIn className="h-3.5 w-3.5" />
              {submitting ? '正在驗證身分...' : '登入 LIVE 營運'}
            </button>
          </div>
        </form>
      </div>
    </dialog>
  );
}
