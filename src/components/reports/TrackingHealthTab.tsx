import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Save,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { useViewMode } from '../../contexts/ViewModeContext';
import type { LiveDispatchResult } from '../../services/supabaseAdapter';
import {
  buildEngineerChecklistText,
  buildGoogleOfflinePayloadTemplate,
  buildMetaCapiPayloadTemplate,
  createDefaultTrackingConfig,
  TRACKING_CHECKLIST,
  validateTrackingConfig,
  validateTrackingIdentifier,
} from '../../services/trackingHealth';
import type {
  Tenant,
  TrackingConfig,
  TrackingHealthStatus,
  TrackingIdentifiers,
} from '../../types/salespilot';

interface TrackingHealthTabProps {
  tenant: Tenant;
  isLiveMode: boolean;
  loadConfig: (
    tenantKey: string,
  ) => Promise<{ ok: boolean; config: TrackingConfig | null; error?: string }>;
  saveConfig: (config: TrackingConfig) => Promise<LiveDispatchResult>;
}

const STATUS_DOT: Record<TrackingHealthStatus, string> = {
  passed: '#16A34A',
  failed: '#DC2626',
  pending: '#71717A',
};

export function TrackingHealthTab({
  tenant,
  isLiveMode,
  loadConfig,
  saveConfig,
}: TrackingHealthTabProps) {
  const { isExpertView } = useViewMode();
  const tenantKey = tenant.tenantKey ?? tenant.id;

  const [config, setConfig] = useState<TrackingConfig>(() =>
    createDefaultTrackingConfig(tenantKey),
  );
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveNotice, setSaveNotice] = useState<LiveDispatchResult | null>(null);
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [copiedTarget, setCopiedTarget] = useState<'meta' | 'google' | 'checklist' | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError(null);
    setSaveNotice(null);
    setSubmitAttempted(false);
    void loadConfig(tenantKey).then((res) => {
      if (!active) return;
      if (!res.ok) {
        setLoadError(
          res.error ??
            '讀取追蹤設定失敗，可能是尚未執行資料庫升級，請先執行 docs/wave4-migration.sql 後重試。',
        );
        setConfig(createDefaultTrackingConfig(tenantKey));
      } else {
        setConfig(res.config ?? createDefaultTrackingConfig(tenantKey));
      }
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [tenantKey, isLiveMode, loadConfig]);

  const liveFieldChecks = useMemo(() => {
    const map: Partial<Record<keyof TrackingIdentifiers, { ok: boolean; isSuspectedSecret: boolean; error?: string }>> = {};
    for (const field of TRACKING_CHECKLIST.publicIdFields) {
      map[field.key] = validateTrackingIdentifier(field.key, config.identifiers[field.key]);
    }
    return map;
  }, [config.identifiers]);

  const validation = useMemo(() => validateTrackingConfig(config), [config]);

  const summaryCounts = useMemo(() => {
    let passed = 0;
    let failed = 0;
    let pending = 0;
    for (const item of TRACKING_CHECKLIST.checklist) {
      const s = config.healthChecks[item.id]?.status ?? 'pending';
      if (s === 'passed') passed += 1;
      else if (s === 'failed') failed += 1;
      else pending += 1;
    }
    return { passed, failed, pending };
  }, [config.healthChecks]);

  const handleIdentifierChange = (key: keyof TrackingIdentifiers, value: string) => {
    setSaveNotice(null);
    setConfig((prev) => ({
      ...prev,
      identifiers: {
        ...prev.identifiers,
        [key]: value,
      },
    }));
  };

  const handleStatusChange = (id: string, status: TrackingHealthStatus) => {
    setSaveNotice(null);
    const today = new Date().toISOString().slice(0, 10);
    setConfig((prev) => ({
      ...prev,
      healthChecks: {
        ...prev.healthChecks,
        [id]: {
          status,
          measuredValue: prev.healthChecks[id]?.measuredValue ?? '',
          checkedAt: status === 'pending' ? '' : today,
        },
      },
    }));
  };

  const handleNoteChange = (id: string, measuredValue: string) => {
    setSaveNotice(null);
    const today = new Date().toISOString().slice(0, 10);
    setConfig((prev) => {
      const current = prev.healthChecks[id] ?? {
        status: 'pending' as TrackingHealthStatus,
        measuredValue: '',
        checkedAt: '',
      };
      return {
        ...prev,
        healthChecks: {
          ...prev.healthChecks,
          [id]: {
            ...current,
            measuredValue,
            checkedAt: current.status === 'pending' ? current.checkedAt : current.checkedAt || today,
          },
        },
      };
    });
  };

  const handleSave = async () => {
    setSubmitAttempted(true);
    setSaveNotice(null);
    const check = validateTrackingConfig(config);
    if (!check.ok) {
      setSaveNotice({
        ok: false,
        message: check.hasSuspectedSecret
          ? '儲存已攔截：偵測到疑似密鑰或非公開格式，請移除 Token 後再儲存。'
          : '儲存已攔截：尚有格式錯誤或未填查核備註的項目，請修正紅框欄位後重試。',
      });
      return;
    }

    setSaving(true);
    const res = await saveConfig({
      ...config,
      tenantKey,
    });
    setSaving(false);
    setSaveNotice(res);
  };

  const handleCopy = async (kind: 'meta' | 'google' | 'checklist', content: string) => {
    try {
      await navigator.clipboard.writeText(content);
      setCopiedTarget(kind);
      window.setTimeout(() => setCopiedTarget(null), 2000);
    } catch {
      setSaveNotice({
        ok: false,
        message: '複製失敗，瀏覽器未允許存取剪貼簿，請手動選取內容複製。',
      });
    }
  };

  const metaPayloadText = useMemo(
    () => buildMetaCapiPayloadTemplate(config.identifiers),
    [config.identifiers],
  );
  const googlePayloadText = useMemo(
    () => buildGoogleOfflinePayloadTemplate(config.identifiers),
    [config.identifiers],
  );
  const engineerChecklistText = useMemo(
    () => buildEngineerChecklistText(tenant.name, config),
    [tenant.name, config],
  );

  return (
    <div className="space-y-5">
      {/* Header & Honest Status */}
      <div className="flex flex-wrap items-start justify-between gap-3 rounded-md border border-hairline bg-canvas p-4">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="sp-badge border border-hairline-strong bg-surface-1 text-ink-muted">
              {TRACKING_CHECKLIST.honestStatusBanner}
            </span>
            {isExpertView && (
              <span className="mono-metric text-[11px] uppercase tracking-wider text-ink-subtle">
                {isLiveMode
                  ? `SRC: SUPABASE tenant_tracking_configs · ${tenantKey}`
                  : `SRC: LOCALSTORAGE salespilot_tracking_demo_v1:${tenantKey}`}
              </span>
            )}
          </div>
          <h2 className="text-[16px] font-semibold text-ink">
            {isExpertView ? '追蹤公開識別碼與 6 項歸因健康檢查' : '追蹤碼健康度檢查'}
          </h2>
          <p className="text-[13px] text-ink-muted">
            {isExpertView
              ? '僅儲存公開 ID 與人工健檢紀錄，嚴禁貼入 Access Token、Developer Token 或 OAuth 密鑰。未接通平台 API 前預設皆為待實測。'
              : '確認廣告與網站有沒有把訂單記清楚。這裡只登記公開編號與人工檢查結果，不需要也不可以填寫任何密碼或金鑰。'}
          </p>
        </div>

        <button
          type="button"
          disabled={saving || loading || validation.hasSuspectedSecret}
          aria-disabled={saving || loading || validation.hasSuspectedSecret}
          onClick={() => void handleSave()}
          className="sp-btn-primary min-h-[44px] shrink-0 disabled:opacity-50 md:min-h-[36px]"
        >
          <Save className="h-3.5 w-3.5" />
          {saving ? '正在儲存健檢...' : '儲存追蹤健檢設定'}
        </button>
      </div>

      {/* Security reminder bar */}
      <div className="flex items-start gap-2 rounded-sm border border-hairline-strong bg-surface-1 px-3.5 py-2.5 text-[12px] text-ink-muted">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-ink" />
        <span>
          資安邊界：未來自動回傳所需之平台授權憑證一律存放後端環境，不會出現在本頁面或資料庫此表。
        </span>
      </div>

      {/* Wave 6B Backend Auto-Relay Honest Status Card */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-sm border border-dashed border-hairline-strong bg-canvas px-4 py-3 text-[12px]">
        <div className="min-w-0">
          <div className="font-semibold text-ink">後端自動回傳狀態</div>
          <div className="mt-0.5 text-ink-muted">
            後端秘鑰未設定 · 尚未自動回傳（待波次 6B 部署 Edge Function 並完成煙霧測試後啟用）
          </div>
        </div>
        <span className="sp-badge shrink-0 border border-semantic-warning/30 bg-semantic-warning-bg text-semantic-warning">
          DRY_RUN 待機中
        </span>
      </div>

      {/* Summary Counts */}
      <div className="grid grid-cols-3 gap-3">
        {[
          { label: '已達標（人工核對）', count: summaryCounts.passed, color: '#16A34A' },
          { label: '未達標（待修正）', count: summaryCounts.failed, color: '#DC2626' },
          { label: '待實測', count: summaryCounts.pending, color: '#71717A' },
        ].map((stat) => (
          <div key={stat.label} className="sp-card p-3.5">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-ink-muted">
              <span
                className="h-2 w-2 shrink-0 rounded-full"
                style={{ backgroundColor: stat.color }}
              />
              <span className="truncate">{stat.label}</span>
            </div>
            <div className="mono-metric mt-1 text-[22px] font-semibold text-ink">
              {stat.count}
              <span className="ml-1 text-[12px] font-normal text-ink-subtle">/ 6</span>
            </div>
          </div>
        ))}
      </div>

      {loadError && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-sm border border-semantic-error-border bg-semantic-error-bg px-3.5 py-3 text-[12px] text-semantic-error"
        >
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{loadError}</span>
        </div>
      )}

      {saveNotice && (
        <div
          role={saveNotice.ok ? 'status' : 'alert'}
          className={`flex items-start gap-2 rounded-sm border px-3.5 py-2.5 text-[12px] font-medium ${
            saveNotice.ok
              ? 'border-semantic-success/30 bg-semantic-success-bg text-semantic-success'
              : 'border-semantic-error-border bg-semantic-error-bg text-semantic-error'
          }`}
        >
          {saveNotice.ok ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          ) : (
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
          )}
          <span>{saveNotice.message}</span>
        </div>
      )}

      {loading ? (
        <div className="space-y-3" aria-busy="true" aria-label="載入追蹤與歸因健檢">
          <div className="h-32 animate-pulse rounded-md border border-hairline bg-surface-2" />
          <div className="h-48 animate-pulse rounded-md border border-hairline bg-surface-2" />
        </div>
      ) : (
        <>
          {/* Section 1: Public Identifiers (with strict allowlist + secret pattern warning) */}
          {isExpertView ? (
            <section aria-label="公開追蹤識別碼" className="sp-card p-4 sm:p-5">
              <div className="border-b border-hairline pb-3">
                <h3 className="text-[15px] font-semibold text-ink">
                  一、公開追蹤識別碼（正向白名單驗證）
                </h3>
                <p className="mt-0.5 text-[12px] text-ink-muted">
                  僅接受公開格式或留空；系統會自動攔截疑似 Token（如 EAA、ya29.、sb_secret_、sk- 或 32 位以上十六進位字串）。
                </p>
              </div>
              <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
                {TRACKING_CHECKLIST.publicIdFields.map((field) => {
                  const val = config.identifiers[field.key];
                  const check = liveFieldChecks[field.key];
                  const showErr = Boolean(check && !check.ok && (val !== '' || submitAttempted));
                  return (
                    <div key={field.key}>
                      <label
                        htmlFor={`trk-${field.key}`}
                        className="mb-1 flex items-center justify-between gap-2 text-[12px] font-medium text-ink"
                      >
                        <span>
                          {field.bossLabel}{' '}
                          <span className="mono-metric font-normal text-ink-subtle">
                            ({field.expertLabel})
                          </span>
                        </span>
                      </label>
                      <input
                        id={`trk-${field.key}`}
                        type="text"
                        autoComplete="off"
                        spellCheck={false}
                        value={val}
                        onChange={(e) => handleIdentifierChange(field.key, e.target.value)}
                        placeholder={field.placeholder}
                        aria-invalid={showErr}
                        className={`mono-metric min-h-[44px] w-full rounded-sm border bg-canvas px-3 text-[16px] text-ink placeholder:text-ink-subtle md:min-h-[38px] md:text-[13px] ${
                          showErr
                            ? 'border-semantic-error ring-1 ring-semantic-error'
                            : 'border-hairline-strong'
                        }`}
                      />
                      {showErr ? (
                        <p
                          role="alert"
                          className="mt-1 flex items-start gap-1 text-[11px] font-medium text-semantic-error"
                        >
                          <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                          <span>{check?.error}</span>
                        </p>
                      ) : (
                        <p className="mt-1 text-[11px] text-ink-subtle">
                          {field.formatHint}（選填）
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          ) : (
            <section aria-label="公開追蹤編號狀態摘要" className="sp-card p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-[14px] font-semibold text-ink">一、追蹤編號設定狀態</h3>
                  <p className="mt-0.5 text-[12px] text-ink-muted">
                    已填寫{' '}
                    <span className="mono-metric font-semibold text-ink">
                      {
                        TRACKING_CHECKLIST.publicIdFields.filter(
                          (f) => config.identifiers[f.key].trim().length > 0,
                        ).length
                      }
                    </span>{' '}
                    / {TRACKING_CHECKLIST.publicIdFields.length} 組公開追蹤編號。如需修改代碼或複製給工程師，請切換右上角「專家稽核」。
                  </p>
                </div>
              </div>
            </section>
          )}

          {/* Section 2: 6 Health Checklist Items */}
          <section aria-label="6 項追蹤健康檢查" className="sp-card p-4 sm:p-5">
            <div className="border-b border-hairline pb-3">
              <h3 className="text-[15px] font-semibold text-ink">
                {isExpertView ? '二、6 項歸因與事件健檢清單' : '二、6 項追蹤健康檢查'}
              </h3>
              <p className="mt-0.5 text-[12px] text-ink-muted">
                切為「已達標」或「未達標」時，必須填寫實際量測值或查核備註（防範未測先亮綠燈）。
              </p>
            </div>

            <div className="mt-2 divide-y divide-hairline">
              {TRACKING_CHECKLIST.checklist.map((item) => {
                const rec = config.healthChecks[item.id] ?? {
                  status: 'pending' as TrackingHealthStatus,
                  measuredValue: '',
                  checkedAt: '',
                };
                const err = submitAttempted ? validation.checkErrors[item.id] : undefined;
                return (
                  <article key={item.id} className="space-y-3 py-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-full"
                            style={{ backgroundColor: STATUS_DOT[rec.status] }}
                          />
                          <h4 className="text-[14px] font-semibold text-ink">
                            {isExpertView ? item.expertTitle : item.bossTitle}
                          </h4>
                          {isExpertView && (
                            <span className="mono-metric rounded-xs border border-hairline bg-surface-1 px-1.5 py-0.5 text-[11px] text-ink-muted">
                              {item.expertThreshold}
                            </span>
                          )}
                        </div>
                        <p className="mt-1 text-[12px] text-ink-muted">
                          {isExpertView ? item.howToCheck : item.bossDescription}
                        </p>
                        {rec.checkedAt && (
                          <div className="mono-metric mt-1 text-[11px] text-ink-subtle">
                            查核日期：{rec.checkedAt}
                          </div>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        {(
                          [
                            { id: 'pending', label: '待實測' },
                            { id: 'passed', label: '已達標' },
                            { id: 'failed', label: '未達標' },
                          ] as const
                        ).map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            aria-pressed={rec.status === opt.id}
                            onClick={() => handleStatusChange(item.id, opt.id)}
                            className={`min-h-[44px] rounded-sm border px-3 text-[12px] font-medium transition-colors active:scale-[0.98] md:min-h-[32px] ${
                              rec.status === opt.id
                                ? 'border-primary bg-primary text-canvas'
                                : 'border-hairline-strong bg-canvas text-ink hover:bg-surface-1'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <input
                        type="text"
                        value={rec.measuredValue}
                        onChange={(e) => handleNoteChange(item.id, e.target.value)}
                        placeholder={
                          rec.status === 'pending'
                            ? '量測值或查核備註（選填）'
                            : isExpertView
                              ? '必填：輸入量測值或查核依據（例如：實測 8.3 / 截圖核對完成）'
                              : '必填：請簡短記下檢查結果或看到的數字'
                        }
                        aria-invalid={Boolean(err)}
                        className={`min-h-[44px] w-full rounded-sm border bg-surface-1 px-3 text-[16px] text-ink placeholder:text-ink-subtle md:min-h-[36px] md:text-[12px] ${
                          err
                            ? 'border-semantic-error ring-1 ring-semantic-error'
                            : 'border-hairline'
                        }`}
                      />
                      {err && (
                        <p role="alert" className="mt-1 text-[11px] font-medium text-semantic-error">
                          {err}
                        </p>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          </section>

          {/* Section 3: Expert-only Payload Templates & Engineer Checklist */}
          {isExpertView && (
            <section aria-label="回傳格式範本與工程師清單" className="space-y-4">
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <article className="sp-card p-4">
                  <div className="flex items-center justify-between gap-2 border-b border-hairline pb-2.5">
                    <div>
                      <h3 className="text-[14px] font-semibold text-ink">
                        Meta CAPI 範本（尚未自動回傳）
                      </h3>
                      <p className="mono-metric text-[10px] text-ink-subtle">
                        TEMPLATE ONLY · SHA256 PLACEHOLDER · ZERO PII
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleCopy('meta', metaPayloadText)}
                      className="sp-btn-secondary min-h-[36px] px-2.5 text-[11px]"
                    >
                      {copiedTarget === 'meta' ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-semantic-success" />
                          已複製
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          複製範本
                        </>
                      )}
                    </button>
                  </div>
                  <pre className="mono-metric mt-3 max-h-[260px] overflow-auto rounded-sm border border-hairline bg-surface-1 p-3 text-[11px] leading-relaxed text-ink">
                    {metaPayloadText}
                  </pre>
                </article>

                <article className="sp-card p-4">
                  <div className="flex items-center justify-between gap-2 border-b border-hairline pb-2.5">
                    <div>
                      <h3 className="text-[14px] font-semibold text-ink">
                        Google 離線轉換範本（尚未自動回傳）
                      </h3>
                      <p className="mono-metric text-[10px] text-ink-subtle">
                        TEMPLATE ONLY · GCLID + SHA256 · ZERO PII
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleCopy('google', googlePayloadText)}
                      className="sp-btn-secondary min-h-[36px] px-2.5 text-[11px]"
                    >
                      {copiedTarget === 'google' ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-semantic-success" />
                          已複製
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          複製範本
                        </>
                      )}
                    </button>
                  </div>
                  <pre className="mono-metric mt-3 max-h-[260px] overflow-auto rounded-sm border border-hairline bg-surface-1 p-3 text-[11px] leading-relaxed text-ink">
                    {googlePayloadText}
                  </pre>
                </article>
              </div>

              <article className="sp-card p-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline pb-2.5">
                  <div>
                    <h3 className="text-[14px] font-semibold text-ink">
                      工程師安裝／健檢清單（純文字）
                    </h3>
                    <p className="text-[12px] text-ink-muted">
                      自動彙整已填公開代碼與目前尚未達標的項目，可直接交給網站工程師核對。
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleCopy('checklist', engineerChecklistText)}
                    className="sp-btn-primary min-h-[36px] px-3 text-[12px]"
                  >
                    {copiedTarget === 'checklist' ? (
                      <>
                        <Check className="h-3.5 w-3.5" />
                        已複製清單
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        複製工程師清單
                      </>
                    )}
                  </button>
                </div>
                <pre className="mono-metric mt-3 max-h-[240px] overflow-auto whitespace-pre-wrap rounded-sm border border-hairline bg-surface-1 p-3 text-[11px] leading-relaxed text-ink">
                  {engineerChecklistText}
                </pre>
              </article>
            </section>
          )}
        </>
      )}
    </div>
  );
}
