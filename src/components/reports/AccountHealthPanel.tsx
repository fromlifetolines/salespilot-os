import { useMemo, useState } from 'react';
import { BookmarkPlus, CheckCircle2, Save } from 'lucide-react';
import { useViewMode } from '../../contexts/ViewModeContext';
import {
  computeAuditScore,
  getStatusDotColor,
  getStatusLabelZh,
  GOOGLE_ADS_AUDIT_DEFINITIONS,
  META_ADS_AUDIT_DEFINITIONS,
  validateAuditCheckUpdate,
} from '../../services/healthAudit';
import type { LiveDispatchResult } from '../../services/supabaseAdapter';
import type {
  AuditCheckStatus,
  AuditChecksMap,
  AuditSnapshot,
  AuditType,
  Tenant,
} from '../../types/salespilot';

interface AccountHealthPanelProps {
  tenant: Tenant;
  auditSnapshots: AuditSnapshot[];
  isLiveMode: boolean;
  saving?: boolean;
  onSaveAuditChecks: (nextChecks: AuditChecksMap) => Promise<LiveDispatchResult>;
  onCreateAuditSnapshot: (
    snapshot: Omit<AuditSnapshot, 'id' | 'tenantKey' | 'createdAt'>,
  ) => Promise<LiveDispatchResult>;
}

export function AccountHealthPanel({
  tenant,
  auditSnapshots,
  isLiveMode,
  saving = false,
  onSaveAuditChecks,
  onCreateAuditSnapshot,
}: AccountHealthPanelProps) {
  const { isExpertView } = useViewMode();
  const [platform, setPlatform] = useState<'google_ads' | 'meta_ads'>('google_ads');
  const [draftChecks, setDraftChecks] = useState<AuditChecksMap>(
    () => tenant.auditChecks ?? {},
  );
  const [rowErrors, setRowErrors] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState<LiveDispatchResult | null>(null);
  const [snapSaving, setSnapSaving] = useState(false);

  const defs =
    platform === 'google_ads'
      ? GOOGLE_ADS_AUDIT_DEFINITIONS
      : META_ADS_AUDIT_DEFINITIONS;

  const summary = useMemo(
    () => computeAuditScore(defs, draftChecks),
    [defs, draftChecks],
  );

  const updateRow = (
    id: string,
    status: AuditCheckStatus,
    evidenceNote: string,
  ) => {
    setDraftChecks((prev) => ({
      ...prev,
      [id]: {
        status,
        evidenceNote,
        checkedAt:
          status === 'unverified' ? '' : new Date().toISOString().slice(0, 10),
      },
    }));
    if (rowErrors[id]) {
      setRowErrors((prev) => {
        const copy = { ...prev };
        delete copy[id];
        return copy;
      });
    }
    if (notice) setNotice(null);
  };

  const validateCurrent = (): boolean => {
    const errors: Record<string, string> = {};
    for (const def of defs) {
      const rec = draftChecks[def.id];
      const check = validateAuditCheckUpdate(
        rec?.status ?? 'unverified',
        rec?.evidenceNote ?? '',
      );
      if (!check.ok && check.error) {
        errors[def.id] = check.error;
      }
    }
    setRowErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSaveDraft = async () => {
    if (!validateCurrent()) {
      setNotice({
        ok: false,
        message: '儲存已阻擋，請補齊已標記項目的查核依據（至少 4 字）後重試。',
      });
      return;
    }
    const res = await onSaveAuditChecks(draftChecks);
    setNotice(res);
  };

  const handleSaveSnapshot = async () => {
    if (!validateCurrent()) {
      setNotice({
        ok: false,
        message: '無法儲存快照，請補齊已標記項目的查核依據（至少 4 字）後重試。',
      });
      return;
    }
    setSnapSaving(true);
    const payload: Record<string, unknown> = {
      platform,
      checks: defs.map((d) => ({
        id: d.id,
        dimension: d.dimension,
        weight: d.weight,
        status: draftChecks[d.id]?.status ?? 'unverified',
        evidenceNote: draftChecks[d.id]?.evidenceNote ?? '',
      })),
    };
    const res = await onCreateAuditSnapshot({
      auditType: platform as AuditType,
      verifiedScore: summary.verifiedScore,
      coveragePct: summary.coveragePct,
      passCount: summary.passCount,
      warnCount: summary.warnCount,
      failCount: summary.failCount,
      unverifiedCount: summary.unverifiedCount,
      payload,
    });
    setSnapSaving(false);
    setNotice(res);
  };

  return (
    <div className="space-y-5">
      {/* Platform Switch + Dual Hero Metrics */}
      <section className="sp-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline pb-3">
          <div className="inline-flex rounded-sm border border-hairline bg-surface-1 p-0.5">
            <button
              type="button"
              aria-pressed={platform === 'google_ads'}
              onClick={() => setPlatform('google_ads')}
              className={`min-h-[38px] rounded-xs px-3 text-[13px] font-medium md:min-h-[30px] md:text-[12px] ${
                platform === 'google_ads'
                  ? 'bg-canvas text-ink ring-1 ring-hairline'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              Google Ads 核心構面
            </button>
            <button
              type="button"
              aria-pressed={platform === 'meta_ads'}
              onClick={() => setPlatform('meta_ads')}
              className={`min-h-[38px] rounded-xs px-3 text-[13px] font-medium md:min-h-[30px] md:text-[12px] ${
                platform === 'meta_ads'
                  ? 'bg-canvas text-ink ring-1 ring-hairline'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              Meta Ads 核心構面
            </button>
          </div>
          <span className="text-[11px] text-ink-subtle">
            涵蓋 Google 80 項／Meta 50 項檢核範疇之核心構面審核
          </span>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="rounded-sm border border-hairline bg-surface-1 p-4">
            <div className="text-[12px] font-medium text-ink-muted">已核對達標分（0–100）</div>
            <div className="mono-metric mt-1.5 text-[30px] font-semibold leading-none text-ink">
              {summary.verifiedScore !== null
                ? summary.verifiedScore
                : <span className="text-[16px] text-ink-subtle">覆蓋率不足，暫不計總分</span>}
            </div>
            <p className="mt-2 text-[11px] text-ink-subtle">
              僅計已填寫查核依據之項目；覆蓋率低於 50% 時不顯示假總分。
            </p>
          </div>

          <div className="rounded-sm border border-hairline bg-surface-1 p-4">
            <div className="text-[12px] font-medium text-ink-muted">檢核覆蓋率</div>
            <div className="mono-metric mt-1.5 text-[30px] font-semibold leading-none text-ink">
              {summary.coveragePct}%
            </div>
            <div className="mt-2 text-[11px] text-ink-muted">
              通過 {summary.passCount} · 警告 {summary.warnCount} · 失敗 {summary.failCount} · 待檢測{' '}
              {summary.unverifiedCount}
            </div>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSaveDraft()}
            className="sp-btn-secondary min-h-[44px] md:min-h-[36px]"
          >
            <Save className="h-3.5 w-3.5" />
            {saving ? '正在儲存草稿...' : '儲存檢核草稿'}
          </button>
          <button
            type="button"
            disabled={snapSaving}
            onClick={() => void handleSaveSnapshot()}
            className="sp-btn-primary min-h-[44px] md:min-h-[36px]"
          >
            <BookmarkPlus className="h-3.5 w-3.5" />
            {snapSaving
              ? '正在建立快照...'
              : isLiveMode
                ? '儲存本次正式體檢快照（雲端）'
                : '儲存本次體檢快照（DEMO）'}
          </button>
        </div>

        {notice && (
          <div
            role="status"
            className={`mt-3 flex items-center gap-2 rounded-sm border px-3 py-2 text-[12px] ${
              notice.ok
                ? 'border-semantic-success/30 bg-semantic-success-bg text-semantic-success'
                : 'border-semantic-error-border bg-semantic-error-bg text-semantic-error'
            }`}
          >
            {notice.ok && <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />}
            <span>{notice.message}</span>
          </div>
        )}
      </section>

      {/* Core Dimension Checklist */}
      <section className="sp-card p-5">
        <div className="divide-y divide-hairline">
          {defs.map((def) => {
            const rec = draftChecks[def.id] ?? {
              status: 'unverified' as AuditCheckStatus,
              evidenceNote: '',
              checkedAt: '',
            };
            const rowErr = rowErrors[def.id];
            return (
              <div key={def.id} className="space-y-2.5 py-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className="h-1.5 w-1.5 shrink-0 rounded-full"
                        style={{ backgroundColor: getStatusDotColor(rec.status) }}
                      />
                      <span className="text-[12px] font-medium text-ink-subtle">
                        {def.dimension}
                      </span>
                      <span className="text-[14px] font-semibold text-ink">
                        {def.label}
                      </span>
                      {isExpertView && (
                        <span className="sp-watermark">WT: {def.weight}</span>
                      )}
                    </div>
                    <p className="mt-1 text-[12px] text-ink-muted">{def.plainImpact}</p>
                    {isExpertView && (
                      <p className="mt-1 text-[11px] text-ink-subtle">
                        建議門檻：{def.threshold}｜改善動作：{def.fixGuide}
                      </p>
                    )}
                  </div>

                  <select
                    aria-label={`${def.dimension} 檢核狀態`}
                    value={rec.status}
                    onChange={(e) =>
                      updateRow(
                        def.id,
                        e.target.value as AuditCheckStatus,
                        rec.evidenceNote,
                      )
                    }
                    className="min-h-[44px] shrink-0 rounded-sm border border-hairline-strong bg-canvas px-3 text-[16px] text-ink md:min-h-[34px] md:text-[12px]"
                  >
                    <option value="unverified">待檢測</option>
                    <option value="pass">通過</option>
                    <option value="warn">警告</option>
                    <option value="fail">失敗</option>
                  </select>
                </div>

                <input
                  type="text"
                  aria-label={`${def.dimension} 查核依據`}
                  value={rec.evidenceNote}
                  onChange={(e) => updateRow(def.id, rec.status, e.target.value)}
                  placeholder="查核依據與日期（設為通過／警告／失敗時必填，至少 4 字）"
                  className={`min-h-[44px] w-full rounded-sm border bg-canvas px-3 text-[16px] text-ink md:min-h-[34px] md:text-[12px] ${
                    rowErr ? 'border-semantic-error' : 'border-hairline'
                  }`}
                />
                {rowErr && (
                  <p role="alert" className="text-[12px] text-semantic-error">
                    {rowErr}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Historical Audit Snapshots */}
      <section className="sp-card p-5">
        <div className="flex items-center justify-between border-b border-hairline pb-3">
          <h2 className="text-[15px] font-semibold text-ink">
            體檢歷史快照紀錄（{auditSnapshots.length}）
          </h2>
          {isExpertView && (
            <span className="sp-watermark">
              {isLiveMode ? 'SRC: AUDIT_SNAPSHOTS (APPEND-ONLY)' : 'SRC: DEMO_LOCAL'}
            </span>
          )}
        </div>

        {auditSnapshots.length === 0 ? (
          <p className="mt-3 text-[12px] text-ink-muted">
            尚未儲存任何體檢歷史快照。完成核對後點擊「儲存本次體檢快照」即可留痕比對前後月份變化。
          </p>
        ) : (
          <div className="mt-3 divide-y divide-hairline text-[12px]">
            {auditSnapshots.map((snap) => (
              <div
                key={snap.id}
                className="flex flex-wrap items-center justify-between gap-2 py-2.5"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="mono-metric rounded-xs border border-hairline bg-surface-1 px-2 py-0.5 font-medium text-ink">
                    {snap.auditType}
                  </span>
                  <span className="mono-metric text-ink-subtle">
                    {snap.createdAt.slice(0, 16).replace('T', ' ')}
                  </span>
                </div>
                <div className="mono-metric text-ink">
                  達標分：
                  <strong>
                    {snap.verifiedScore !== null ? `${snap.verifiedScore}` : '暫不計分'}
                  </strong>{' '}
                  · 覆蓋率 {snap.coveragePct}%（{getStatusLabelZh('pass')} {snap.passCount} /{' '}
                  {getStatusLabelZh('warn')} {snap.warnCount} / {getStatusLabelZh('fail')}{' '}
                  {snap.failCount}）
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
