import { useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Save,
  ShieldAlert,
} from 'lucide-react';
import { useViewMode } from '../../contexts/ViewModeContext';
import { AutomationSafetyPanel } from './AutomationSafetyPanel';
import {
  buildLifecycleSequencePrompt,
  createEmptyLifecycleConfig,
  LIFECYCLE_BLUEPRINTS,
} from '../../services/lifecycle';
import type { LiveDispatchResult } from '../../services/supabaseAdapter';
import type {
  CompanyBrain,
  LifecycleConfig,
  Tenant,
} from '../../types/salespilot';

interface LifecycleBlueprintTabProps {
  tenant: Tenant;
  brain: CompanyBrain;
  dataMode: 'mock' | 'supabase';
  sourceSchemaReady?: boolean;
  sourceCoveredCount?: number;
  tagsSchemaReady?: boolean;
  taggedLeadsCount?: number;
  loadConfig: (
    tenantKey: string,
  ) => Promise<{ ok: boolean; config: LifecycleConfig | null; error?: string }>;
  saveConfig: (config: LifecycleConfig) => Promise<LiveDispatchResult>;
}

export function LifecycleBlueprintTab({
  tenant,
  brain,
  dataMode,
  sourceSchemaReady = true,
  sourceCoveredCount = 0,
  tagsSchemaReady = true,
  taggedLeadsCount = 0,
  loadConfig,
  saveConfig,
}: LifecycleBlueprintTabProps) {
  const { isExpertView } = useViewMode();
  const tenantKey = tenant.tenantKey ?? tenant.id;

  const [config, setConfig] = useState<LifecycleConfig>(() =>
    createEmptyLifecycleConfig(tenantKey),
  );
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveNotice, setSaveNotice] = useState<LiveDispatchResult | null>(null);
  const [copiedSeqId, setCopiedSeqId] = useState<string | null>(null);
  const [expandedSeqId, setExpandedSeqId] = useState<string>(
    LIFECYCLE_BLUEPRINTS.sequences[0]?.id ?? 'welcome',
  );

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError(null);
    setSaveNotice(null);
    void loadConfig(tenantKey).then((res) => {
      if (!active) return;
      if (!res.ok) {
        setLoadError(
          res.error ??
            '讀取培育藍圖失敗，可能是尚未執行資料庫升級，請先執行 docs/wave3-migration.sql 後重試。',
        );
        setConfig(createEmptyLifecycleConfig(tenantKey));
      } else {
        setConfig(res.config ?? createEmptyLifecycleConfig(tenantKey));
      }
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [tenantKey, dataMode, loadConfig]);

  const handleToggleSequence = (seqId: string) => {
    setConfig((prev) => ({
      ...prev,
      enabledSequences: {
        ...prev.enabledSequences,
        [seqId]: !prev.enabledSequences[seqId],
      },
    }));
  };

  const handleToggleSla = (id: string) => {
    const today = new Date().toISOString().slice(0, 10);
    setConfig((prev) => {
      const current = prev.handoffSla[id];
      return {
        ...prev,
        handoffSla: {
          ...prev.handoffSla,
          [id]: {
            checked: !current?.checked,
            note: current?.note ?? '',
            updatedAt: today,
          },
        },
      };
    });
  };

  const handleSlaNoteChange = (id: string, note: string) => {
    setConfig((prev) => ({
      ...prev,
      handoffSla: {
        ...prev.handoffSla,
        [id]: {
          checked: Boolean(prev.handoffSla[id]?.checked),
          note,
          updatedAt: new Date().toISOString().slice(0, 10),
        },
      },
    }));
  };

  const handleSegmentNoteChange = (dimId: string, note: string) => {
    setConfig((prev) => ({
      ...prev,
      segmentNotes: {
        ...prev.segmentNotes,
        [dimId]: note,
      },
    }));
  };

  const handleToggleHygiene = (id: string) => {
    const today = new Date().toISOString().slice(0, 10);
    setConfig((prev) => {
      const current = prev.hygieneChecks[id];
      return {
        ...prev,
        hygieneChecks: {
          ...prev.hygieneChecks,
          [id]: {
            checked: !current?.checked,
            checkedAt: !current?.checked ? today : current?.checkedAt ?? today,
            note: current?.note ?? '',
          },
        },
      };
    });
  };

  const handleHygieneNoteChange = (id: string, note: string) => {
    setConfig((prev) => ({
      ...prev,
      hygieneChecks: {
        ...prev.hygieneChecks,
        [id]: {
          checked: Boolean(prev.hygieneChecks[id]?.checked),
          checkedAt: prev.hygieneChecks[id]?.checkedAt ?? new Date().toISOString().slice(0, 10),
          note,
        },
      },
    }));
  };

  const handleSave = async () => {
    if (saving) return;
    setSaving(true);
    setSaveNotice(null);
    const res = await saveConfig({
      ...config,
      tenantKey,
    });
    setSaving(false);
    setSaveNotice(res);
  };

  const handleCopyPrompt = async (seqId: string) => {
    const sequence = LIFECYCLE_BLUEPRINTS.sequences.find((s) => s.id === seqId);
    if (!sequence) return;
    const text = buildLifecycleSequencePrompt({
      companyName: tenant.name,
      positioning: brain.positioning,
      complianceLevel: tenant.complianceLevel,
      forbiddenWords: brain.brandVoice.forbiddenWords,
      brandKit: tenant.brandKit,
      sequence,
    });
    try {
      await navigator.clipboard.writeText(text);
      setCopiedSeqId(seqId);
      window.setTimeout(() => setCopiedSeqId(null), 2000);
    } catch {
      setSaveNotice({
        ok: false,
        message: '複製失敗，瀏覽器未允許存取剪貼簿，請手動切換至安全連線或檢查權限後重試。',
      });
    }
  };

  return (
    <div className="space-y-5">
      {/* Honest Status Banner + Save Action */}
      <div className="flex flex-wrap items-start justify-between gap-3 rounded-md border border-hairline bg-canvas p-4">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="sp-badge border border-semantic-warning/30 bg-semantic-warning-bg text-semantic-warning">
              {LIFECYCLE_BLUEPRINTS.honestStatusBanner}
            </span>
            {isExpertView && (
              <span className="mono-metric text-[11px] uppercase tracking-wider text-ink-subtle">
                {dataMode === 'supabase'
                  ? `SRC: SUPABASE tenant_lifecycle_configs · ${tenantKey}`
                  : `SRC: LOCALSTORAGE salespilot_lifecycle_demo_v1:${tenantKey}`}
              </span>
            )}
          </div>
          <h2 className="text-[16px] font-semibold text-ink">
            {isExpertView ? '生命週期培育序列、分眾矩陣與交接 SOP' : '客戶跟進劇本與分群規劃'}
          </h2>
          <p className="text-[13px] text-ink-muted">
            {isExpertView
              ? '目前僅保存 SOP 規劃、勾選紀錄與 AI 寫稿指令；尚未串接 Email／LINE 排程自動發送。複製指令時會自動帶入禁語黑名單與品牌避免詞。'
              : '先規劃好新客人、陌生客與差一點成交的跟進節奏。目前為規劃草稿，不會自動寄信給客戶。'}
          </p>
        </div>
        <button
          type="button"
          disabled={saving || loading}
          aria-disabled={saving || loading}
          onClick={() => void handleSave()}
          className="sp-btn-primary min-h-[44px] shrink-0 md:min-h-[36px]"
        >
          <Save className="h-3.5 w-3.5" />
          {saving ? '正在儲存規劃...' : '儲存培育與分眾規劃'}
        </button>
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
          role="status"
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
        <div className="space-y-3" aria-busy="true" aria-label="載入培育與分眾藍圖">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-24 animate-pulse rounded-md border border-hairline bg-surface-2" />
          ))}
        </div>
      ) : (
        <>
          {/* Section 1: 3 Lifecycle Sequences */}
          <section aria-label="3 組培育序列藍圖" className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-[15px] font-semibold text-ink">
                {isExpertView ? '一、3 組生命週期培育序列' : '一、3 種常見跟進節奏'}
              </h3>
              <span className="text-[12px] text-ink-subtle">
                {isExpertView
                  ? 'Prompt 已連動 forbiddenWords ＋ avoidedTerms'
                  : '一鍵複製文字可直接貼給 AI 協助起草'}
              </span>
            </div>

            <div className="space-y-3">
              {LIFECYCLE_BLUEPRINTS.sequences.map((seq) => {
                const enabled = Boolean(config.enabledSequences[seq.id]);
                const expanded = expandedSeqId === seq.id;
                return (
                  <article key={seq.id} className="sp-card overflow-hidden">
                    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-hairline p-4">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setExpandedSeqId(expanded ? '' : seq.id)}
                            className="text-left text-[15px] font-semibold text-ink hover:underline"
                          >
                            {seq.name}
                          </button>
                          <span className="sp-badge border border-hairline bg-surface-1 text-ink-muted mono-metric">
                            {seq.steps.length} 封規劃
                          </span>
                          <span
                            className={`sp-badge border text-[11px] ${
                              enabled
                                ? 'border-semantic-success/30 bg-semantic-success-bg text-semantic-success'
                                : 'border-hairline bg-canvas text-ink-subtle'
                            }`}
                          >
                            {enabled ? '已列入規劃' : '未啟用'}
                          </span>
                        </div>
                        <p className="mt-1 text-[13px] text-ink-muted">{seq.bossSummary}</p>
                        {isExpertView && (
                          <div className="mt-2 space-y-1 rounded-sm border border-hairline bg-surface-1 p-2.5 text-[11px] text-ink-muted">
                            <div>
                              <span className="font-semibold text-ink">觸發條件：</span>
                              {seq.triggerRule}
                            </div>
                            <div>
                              <span className="font-semibold text-ink">退出條件：</span>
                              {seq.exitCondition}
                            </div>
                            <div>
                              <span className="font-semibold text-ink">建議通路：</span>
                              {seq.channelPlan}
                            </div>
                          </div>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleToggleSequence(seq.id)}
                          aria-pressed={enabled}
                          className={`min-h-[44px] rounded-sm border px-3 text-[12px] font-medium transition-colors active:scale-[0.98] md:min-h-[34px] ${
                            enabled
                              ? 'border-primary bg-primary text-canvas'
                              : 'border-hairline-strong bg-canvas text-ink hover:bg-surface-1'
                          }`}
                        >
                          {enabled ? '已加入規劃' : '加入本租戶規劃'}
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleCopyPrompt(seq.id)}
                          className="sp-btn-secondary min-h-[44px] text-[12px] md:min-h-[34px]"
                        >
                          {copiedSeqId === seq.id ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-semantic-success" />
                              已複製起草指令
                            </>
                          ) : (
                            <>
                              <Copy className="h-3.5 w-3.5" />
                              {isExpertView ? '複製完整序列 Prompt' : '一鍵複製 AI 寫稿指令'}
                            </>
                          )}
                        </button>
                      </div>
                    </div>

                    {expanded && (
                      <div className="overflow-x-auto">
                        <table className="w-full min-w-[600px] border-collapse text-left text-[12px]">
                          <thead>
                            <tr className="border-b border-hairline bg-surface-1 text-ink-muted">
                              <th className="w-[120px] px-4 py-2 font-semibold">節奏</th>
                              <th className="w-[180px] px-4 py-2 font-semibold">重點步驟</th>
                              <th className="px-4 py-2 font-semibold">目的與內容方向</th>
                              {isExpertView && (
                                <th className="w-[210px] px-4 py-2 font-semibold">退出提示</th>
                              )}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-hairline">
                            {seq.steps.map((step) => (
                              <tr key={`${seq.id}-${step.dayLabel}`} className="align-top">
                                <td className="mono-metric whitespace-nowrap px-4 py-2.5 font-semibold text-ink">
                                  {step.dayLabel}
                                </td>
                                <td className="px-4 py-2.5 font-medium text-ink">
                                  {step.bossStep}
                                </td>
                                <td className="px-4 py-2.5 text-ink-muted">
                                  <div className="font-medium text-ink">{step.goal}</div>
                                  <div className="mt-0.5">{step.contentFocus}</div>
                                </td>
                                {isExpertView && (
                                  <td className="px-4 py-2.5 text-ink-subtle">{step.exitHint}</td>
                                )}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          </section>

          {/* Section 2: 6-Dimension Segmentation Matrix */}
          <section aria-label="6 維度分眾矩陣" className="sp-card p-4 sm:p-5">
            <div className="border-b border-hairline pb-3">
              <h3 className="text-[15px] font-semibold text-ink">
                {isExpertView ? '二、6 維度客戶分眾矩陣' : '二、把客戶分成 6 類好管理'}
              </h3>
              <p className="mt-0.5 text-[12px] text-ink-muted">
                {isExpertView
                  ? '對齊實際資料庫欄位狀態；尚未自動寫入之欄位誠實標註「待接通來源寫入」或「規劃中（尚未建表）」。'
                  : '在右側記下您的補充規則，之後整理名單或寫文案都能直接參考。'}
              </p>
            </div>
            <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
              {LIFECYCLE_BLUEPRINTS.segmentationDimensions.map((dim) => {
                let badgeLabel = isExpertView
                  ? dim.statusLabel
                  : dim.status === 'live'
                    ? '可使用'
                    : '後續補齊';
                let badgeTone =
                  dim.status === 'live'
                    ? 'border-semantic-success/30 bg-semantic-success-bg text-semantic-success'
                    : 'border-semantic-warning/30 bg-semantic-warning-bg text-semantic-warning';

                if (dim.id === 'source') {
                  if (dataMode === 'supabase' && !sourceSchemaReady) {
                    badgeLabel = '待執行 6A 建表腳本';
                  } else if (sourceCoveredCount > 0) {
                    badgeLabel = `已覆蓋 ${sourceCoveredCount} 筆`;
                    badgeTone =
                      'border-semantic-success/30 bg-semantic-success-bg text-semantic-success';
                  } else {
                    badgeLabel = isExpertView ? '欄位就緒 · 待接通寫入' : '待接通寫入';
                  }
                } else if (dim.id === 'topic_interest') {
                  if (dataMode === 'supabase' && !tagsSchemaReady) {
                    badgeLabel = '待執行 6A 建表腳本';
                  } else if (taggedLeadsCount > 0) {
                    badgeLabel = `已標記 ${taggedLeadsCount} 筆`;
                    badgeTone =
                      'border-semantic-success/30 bg-semantic-success-bg text-semantic-success';
                  } else {
                    badgeLabel = isExpertView ? '欄位就緒 · 待接通寫入' : '可使用（0 筆）';
                  }
                }

                return (
                <article
                  key={dim.id}
                  className="flex flex-col justify-between gap-2.5 rounded-md border border-hairline bg-canvas p-3.5"
                >
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h4 className="text-[13px] font-semibold text-ink">{dim.label}</h4>
                      <span className={`sp-badge border text-[11px] ${badgeTone}`}>
                        {badgeLabel}
                      </span>
                    </div>
                    <p className="mt-1 text-[12px] text-ink-muted">{dim.bossDefinition}</p>
                    <ul className="mt-2 list-disc space-y-0.5 pl-4 text-[12px] text-ink-subtle">
                      {dim.exampleSegments.map((seg) => (
                        <li key={seg}>{seg}</li>
                      ))}
                    </ul>
                    {isExpertView && (
                      <div className="mono-metric mt-2 rounded-xs border border-hairline bg-surface-1 px-2 py-1 text-[11px] text-ink-subtle">
                        {dim.fieldMapping}
                      </div>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor={`seg-note-${dim.id}`}
                      className="mb-1 block text-[11px] font-medium text-ink-muted"
                    >
                      本租戶分群備註（選填）
                    </label>
                    <input
                      id={`seg-note-${dim.id}`}
                      type="text"
                      value={config.segmentNotes[dim.id] ?? ''}
                      onChange={(e) => handleSegmentNoteChange(dim.id, e.target.value)}
                      placeholder="輸入自家分類規則，例如：優先追蹤 3 萬元以上詢問"
                      className="min-h-[44px] w-full rounded-sm border border-hairline-strong bg-canvas px-3 text-[16px] text-ink placeholder:text-ink-subtle md:min-h-[36px] md:text-[13px]"
                    />
                  </div>
                </article>
                );
              })}
            </div>
          </section>

          {/* Section 3 & 4: Handoff SLA & Quarterly Hygiene Checklists */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <section aria-label="行銷轉業務交接 SLA 檢核表" className="sp-card p-4 sm:p-5">
              <div className="border-b border-hairline pb-3">
                <h3 className="text-[15px] font-semibold text-ink">
                  {isExpertView ? '三、行銷轉業務交接 SLA 檢核表' : '三、AI 轉交真人的配合標準'}
                </h3>
                <p className="mt-0.5 text-[12px] text-ink-muted">
                  逐項確認團隊已有共識，減少高意圖詢價漏接。
                </p>
              </div>
              <div className="mt-3 divide-y divide-hairline">
                {LIFECYCLE_BLUEPRINTS.handoffSlaChecklist.map((item) => {
                  const rec = config.handoffSla[item.id];
                  return (
                    <div key={item.id} className="space-y-2 py-3">
                      <label className="flex min-h-[44px] cursor-pointer items-start gap-2.5 md:min-h-0">
                        <input
                          type="checkbox"
                          checked={Boolean(rec?.checked)}
                          onChange={() => handleToggleSla(item.id)}
                          className="mt-1 h-4 w-4 shrink-0 rounded-xs border-hairline-strong accent-[#171717]"
                        />
                        <div className="min-w-0">
                          <div className="text-[13px] font-medium text-ink">
                            {isExpertView ? item.expertLabel : item.bossLabel}
                          </div>
                          <div className="text-[11px] text-ink-subtle">
                            參考標準：{item.targetText}
                            {rec?.updatedAt ? ` · 更新於 ${rec.updatedAt}` : ''}
                          </div>
                        </div>
                      </label>
                      <input
                        type="text"
                        value={rec?.note ?? ''}
                        onChange={(e) => handleSlaNoteChange(item.id, e.target.value)}
                        placeholder="負責人或補充備註（選填）"
                        className="min-h-[44px] w-full rounded-sm border border-hairline bg-surface-1 px-3 text-[16px] text-ink placeholder:text-ink-subtle md:min-h-[34px] md:text-[12px]"
                      />
                    </div>
                  );
                })}
              </div>
            </section>

            <section aria-label="季度名單清理檢核表" className="sp-card p-4 sm:p-5">
              <div className="border-b border-hairline pb-3">
                <h3 className="text-[15px] font-semibold text-ink">
                  {isExpertView ? '四、季度名單清理檢核表' : '四、每季整理名單檢查表'}
                </h3>
                <p className="mt-0.5 text-[12px] text-ink-muted">
                  維持名單乾淨、合規與退訂紀錄正確，避免浪費額度。
                </p>
              </div>
              <div className="mt-3 divide-y divide-hairline">
                {LIFECYCLE_BLUEPRINTS.listHygieneChecklist.map((item) => {
                  const rec = config.hygieneChecks[item.id];
                  return (
                    <div key={item.id} className="space-y-2 py-3">
                      <label className="flex min-h-[44px] cursor-pointer items-start gap-2.5 md:min-h-0">
                        <input
                          type="checkbox"
                          checked={Boolean(rec?.checked)}
                          onChange={() => handleToggleHygiene(item.id)}
                          className="mt-1 h-4 w-4 shrink-0 rounded-xs border-hairline-strong accent-[#171717]"
                        />
                        <div className="min-w-0">
                          <div className="text-[13px] font-medium text-ink">
                            {isExpertView ? item.expertLabel : item.bossLabel}
                          </div>
                          <div className="text-[11px] text-ink-subtle">
                            頻率：{item.cadence}
                            {rec?.checkedAt ? ` · 上次查核 ${rec.checkedAt}` : ''}
                          </div>
                        </div>
                      </label>
                      <input
                        type="text"
                        value={rec?.note ?? ''}
                        onChange={(e) => handleHygieneNoteChange(item.id, e.target.value)}
                        placeholder="查核日期或處理備註（選填）"
                        className="min-h-[44px] w-full rounded-sm border border-hairline bg-surface-1 px-3 text-[16px] text-ink placeholder:text-ink-subtle md:min-h-[34px] md:text-[12px]"
                      />
                    </div>
                  );
                })}
              </div>
            </section>
          </div>

          <AutomationSafetyPanel tenantKey={tenantKey} dataMode={dataMode} />
        </>
      )}
    </div>
  );
}
