import { useEffect, useMemo, useState } from 'react';
import { Save, ShieldAlert, ShieldCheck } from 'lucide-react';
import { useViewMode } from '../../contexts/ViewModeContext';
import {
  DEFAULT_AUTOMATION_CONTROLS,
  evaluateSixGates,
  type AutomationControlConfig,
  type TouchLogStatus,
} from '../../lib/automationGates';

const DEMO_CTRL_PREFIX = 'salespilot_automation_ctrl_demo_v1:';

function loadDemoControls(tenantKey: string): AutomationControlConfig {
  try {
    const raw = window.localStorage.getItem(`${DEMO_CTRL_PREFIX}${tenantKey}`);
    if (!raw) return { tenantKey, ...DEFAULT_AUTOMATION_CONTROLS };
    const p = JSON.parse(raw) as Partial<AutomationControlConfig>;
    return {
      tenantKey,
      emergencyPause: p.emergencyPause ?? true,
      liveSendEnabled: p.liveSendEnabled ?? false,
      dailyTouchCapPerLead: Math.max(1, Math.min(5, Number(p.dailyTouchCapPerLead) || 1)),
      quietHoursEnabled: p.quietHoursEnabled ?? true,
      quietHoursStart: typeof p.quietHoursStart === 'string' ? p.quietHoursStart : '21:00',
      quietHoursEnd: typeof p.quietHoursEnd === 'string' ? p.quietHoursEnd : '09:00',
      timezone: typeof p.timezone === 'string' ? p.timezone : 'Asia/Taipei',
    };
  } catch {
    return { tenantKey, ...DEFAULT_AUTOMATION_CONTROLS };
  }
}

interface AutomationSafetyPanelProps {
  tenantKey: string;
  dataMode: 'mock' | 'supabase';
}

export function AutomationSafetyPanel({ tenantKey, dataMode }: AutomationSafetyPanelProps) {
  const { isExpertView } = useViewMode();
  const [ctrl, setCtrl] = useState<AutomationControlConfig>(() =>
    dataMode === 'supabase'
      ? { tenantKey, ...DEFAULT_AUTOMATION_CONTROLS }
      : loadDemoControls(tenantKey),
  );
  const [confirmUnpause, setConfirmUnpause] = useState(false);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);

  // 6-gate simulator scenarios
  const [simLateNight, setSimLateNight] = useState(false); // 23:00 Asia/Taipei
  const [simConsent, setSimConsent] = useState(false); // consent_marketing === true
  const [simSentToday, setSimSentToday] = useState(false); // 1 prior 'sent' touch

  useEffect(() => {
    setConfirmUnpause(false);
    setSaveNotice(null);
    setCtrl(
      dataMode === 'supabase'
        ? { tenantKey, ...DEFAULT_AUTOMATION_CONTROLS }
        : loadDemoControls(tenantKey),
    );
  }, [tenantKey, dataMode]);

  const simNow = useMemo(() => {
    // 2026-12-19 23:00+08:00 (15:00Z) vs 14:00+08:00 (06:00Z)
    return new Date(simLateNight ? '2026-12-19T15:00:00.000Z' : '2026-12-19T06:00:00.000Z');
  }, [simLateNight]);

  const gateResult = useMemo(() => {
    const recent: TouchLogStatus[] = simSentToday
      ? ['sent', 'dry_run', 'blocked_quiet_hours']
      : ['dry_run'];
    return evaluateSixGates({
      now: simNow,
      authenticated: true,
      hasTenantAccess: true,
      control: ctrl,
      consentMarketing: simConsent,
      recentTouchStatusesLast24h: recent,
      liveEnvEnabled: false, // Skeleton not deployed yet
      providerSecretConfigured: false,
    });
  }, [ctrl, simConsent, simNow, simSentToday]);

  const handleToggleEmergencyPause = () => {
    if (ctrl.emergencyPause && dataMode === 'supabase' && !confirmUnpause) {
      setSaveNotice('LIVE 模式下要解除緊急暫停前，請先勾選下方人工確認框。');
      return;
    }
    setSaveNotice(null);
    setCtrl((prev) => ({ ...prev, emergencyPause: !prev.emergencyPause }));
  };

  const handleSaveLocal = () => {
    if (dataMode === 'supabase') {
      setSaveNotice('請先執行 docs/wave6b-migration.sql 建表後，於後續部署階段啟用雲端寫入。');
      return;
    }
    try {
      window.localStorage.setItem(`${DEMO_CTRL_PREFIX}${tenantKey}`, JSON.stringify(ctrl));
      setSaveNotice('已儲存本機 DEMO 飛安護欄設定。');
    } catch {
      setSaveNotice('儲存失敗，瀏覽器限制本機儲存空間。');
    }
  };

  return (
    <section aria-label="自動化飛安護欄與 6 關透視回執" className="sp-card p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-hairline pb-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="sp-badge border border-semantic-warning/30 bg-semantic-warning-bg text-semantic-warning">
              DRY_RUN 預覽中 · 尚未部署自動發送
            </span>
            {isExpertView && (
              <span className="mono-metric text-[11px] text-ink-subtle">
                {dataMode === 'supabase'
                  ? 'SCHEMA: tenant_automation_controls (待執行 wave6b-migration.sql)'
                  : `LOCAL: ${DEMO_CTRL_PREFIX}${tenantKey}`}
              </span>
            )}
          </div>
          <h3 className="text-[15px] font-semibold text-ink">
            {isExpertView ? '五、自動化飛安護欄與 6 關透視回執' : '五、發送安全鎖與模擬檢查'}
          </h3>
          <p className="text-[12px] text-ink-muted">
            預設鎖在緊急暫停與試跑模式；未來即使啟用排程，也必須逐一通過以下 6 道關卡才會真正發出訊息。
          </p>
        </div>

        <button
          type="button"
          onClick={handleSaveLocal}
          className="sp-btn-secondary min-h-[44px] shrink-0 md:min-h-[34px]"
        >
          <Save className="h-3.5 w-3.5" />
          儲存安全設定
        </button>
      </div>

      {/* Controls */}
      <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="rounded-md border border-hairline bg-surface-1 p-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[13px] font-semibold text-ink">緊急暫停總開關</span>
            <button
              type="button"
              aria-pressed={ctrl.emergencyPause}
              onClick={handleToggleEmergencyPause}
              className={`min-h-[36px] rounded-sm border px-3 text-[12px] font-medium ${
                ctrl.emergencyPause
                  ? 'border-semantic-error-border bg-semantic-error-bg text-semantic-error'
                  : 'border-semantic-success/30 bg-semantic-success-bg text-semantic-success'
              }`}
            >
              {ctrl.emergencyPause ? '暫停中' : '模擬已解除'}
            </button>
          </div>
          {dataMode === 'supabase' && ctrl.emergencyPause && (
            <label className="mt-2.5 flex items-start gap-2 text-[11px] text-ink-muted">
              <input
                type="checkbox"
                checked={confirmUnpause}
                onChange={(e) => setConfirmUnpause(e.target.checked)}
                className="mt-0.5 h-3.5 w-3.5 accent-[#171717]"
              />
              <span>我了解目前為 LIVE 環境，解除前須確認所有同意紀錄與配額無誤。</span>
            </label>
          )}
        </div>

        <div className="rounded-md border border-hairline bg-surface-1 p-3.5">
          <label
            htmlFor="wave6b-daily-cap"
            className="mb-1.5 block text-[13px] font-semibold text-ink"
          >
            單一客戶 24 小時上限（1–5 次）
          </label>
          <input
            id="wave6b-daily-cap"
            type="number"
            min={1}
            max={5}
            value={ctrl.dailyTouchCapPerLead}
            onChange={(e) =>
              setCtrl((prev) => ({
                ...prev,
                dailyTouchCapPerLead: Math.max(1, Math.min(5, Number(e.target.value) || 1)),
              }))
            }
            className="mono-metric min-h-[44px] w-full rounded-sm border border-hairline-strong bg-canvas px-3 text-[16px] text-ink md:min-h-[34px] md:text-[13px]"
          />
        </div>

        <div className="rounded-md border border-hairline bg-surface-1 p-3.5">
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <span className="text-[13px] font-semibold text-ink">靜音時段（{ctrl.timezone}）</span>
            <input
              type="checkbox"
              aria-label="啟用靜音時段"
              checked={ctrl.quietHoursEnabled}
              onChange={(e) =>
                setCtrl((prev) => ({ ...prev, quietHoursEnabled: e.target.checked }))
              }
              className="h-4 w-4 accent-[#171717]"
            />
          </div>
          <div className="flex items-center gap-2">
            <input
              type="text"
              aria-label="靜音開始時間"
              value={ctrl.quietHoursStart}
              onChange={(e) => setCtrl((prev) => ({ ...prev, quietHoursStart: e.target.value }))}
              className="mono-metric min-h-[40px] w-full rounded-sm border border-hairline-strong bg-canvas px-2 text-center text-[16px] text-ink md:min-h-[32px] md:text-[12px]"
            />
            <span className="text-ink-subtle">–</span>
            <input
              type="text"
              aria-label="靜音結束時間"
              value={ctrl.quietHoursEnd}
              onChange={(e) => setCtrl((prev) => ({ ...prev, quietHoursEnd: e.target.value }))}
              className="mono-metric min-h-[40px] w-full rounded-sm border border-hairline-strong bg-canvas px-2 text-center text-[16px] text-ink md:min-h-[32px] md:text-[12px]"
            />
          </div>
        </div>
      </div>

      {saveNotice && (
        <p role="status" className="mt-3 text-[12px] font-medium text-ink-muted">
          {saveNotice}
        </p>
      )}

      {/* 6-Gate Scenario Simulator */}
      <div className="mt-4 rounded-md border border-hairline bg-canvas p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline pb-3">
          <span className="text-[13px] font-semibold text-ink">6 關模擬情境切換</span>
          <div className="flex flex-wrap gap-2 text-[12px]">
            {[
              { label: '台灣 23:00', active: simLateNight, toggle: () => setSimLateNight((v) => !v) },
              {
                label: isExpertView ? 'consent_marketing = true' : '已勾選行銷同意',
                active: simConsent,
                toggle: () => setSimConsent((v) => !v),
              },
              { label: '24h 已送 1 次', active: simSentToday, toggle: () => setSimSentToday((v) => !v) },
            ].map((s) => (
              <button
                key={s.label}
                type="button"
                aria-pressed={s.active}
                onClick={s.toggle}
                className={`min-h-[36px] rounded-sm border px-2.5 text-[11px] font-medium md:min-h-[30px] ${
                  s.active
                    ? 'border-primary bg-primary text-canvas'
                    : 'border-hairline-strong bg-canvas text-ink hover:bg-surface-1'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>

        <ol className="mt-3 divide-y divide-hairline">
          {gateResult.receipts.map((r) => (
            <li key={r.gate} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-[12px]">
              <div className="flex min-w-0 items-center gap-2">
                {r.outcome === 'pass' ? (
                  <ShieldCheck className="h-4 w-4 shrink-0 text-semantic-success" />
                ) : (
                  <ShieldAlert
                    className={`h-4 w-4 shrink-0 ${
                      r.outcome === 'block' ? 'text-semantic-error' : 'text-semantic-warning'
                    }`}
                  />
                )}
                <span className="mono-metric font-semibold text-ink">G{r.gate}</span>
                <span className="font-medium text-ink">{r.name}</span>
                <span className="text-ink-muted">— {r.reason}</span>
              </div>
              <span
                className={`sp-badge shrink-0 border text-[11px] ${
                  r.outcome === 'pass'
                    ? 'border-semantic-success/30 bg-semantic-success-bg text-semantic-success'
                    : r.outcome === 'block'
                      ? 'border-semantic-error-border bg-semantic-error-bg text-semantic-error'
                      : 'border-semantic-warning/30 bg-semantic-warning-bg text-semantic-warning'
                }`}
              >
                {r.outcome === 'pass' ? '通過' : r.outcome === 'block' ? '阻擋' : '略過（試跑）'}
              </span>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
