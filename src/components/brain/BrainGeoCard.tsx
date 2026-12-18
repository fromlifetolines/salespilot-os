import { useState } from 'react';
import {
  ArrowRight,
  Check,
  Plus,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import type {
  CompanyBrain,
  GeoPromptCategory,
  GeoPromptScenario,
  RouteTabId,
} from '../../types/salespilot';

interface BrainGeoCardProps {
  brain: CompanyBrain;
  sentScenarioIds: Record<string, boolean>;
  onUpdateBrain: (patch: Partial<CompanyBrain>) => void;
  onSendGeoToApproval: (scenario: GeoPromptScenario) => void;
  onNavigate: (tab: RouteTabId) => void;
}

const CATEGORY_META: Record<
  GeoPromptCategory,
  { label: string; badgeClass: string }
> = {
  informational: {
    label: '資訊型',
    badgeClass: 'border-hairline bg-surface-1 text-ink-muted',
  },
  comparison: {
    label: '比較型',
    badgeClass: 'border-accent-action/30 bg-canvas text-accent-action',
  },
  recommendation: {
    label: '推薦型',
    badgeClass: 'border-semantic-success/30 bg-semantic-success-bg text-semantic-success',
  },
  tutorial: {
    label: '教學型',
    badgeClass: 'border-hairline-strong bg-surface-2 text-ink',
  },
  decision: {
    label: '決策型',
    badgeClass: 'border-semantic-warning/30 bg-semantic-warning-bg text-semantic-warning',
  },
};

const CATEGORIES: GeoPromptCategory[] = [
  'informational',
  'comparison',
  'recommendation',
  'tutorial',
  'decision',
];

export function BrainGeoCard({
  brain,
  sentScenarioIds,
  onUpdateBrain,
  onSendGeoToApproval,
  onNavigate,
}: BrainGeoCardProps) {
  const [newCluster, setNewCluster] = useState('');
  const [showAddPrompt, setShowAddPrompt] = useState(false);
  const [newCategory, setNewCategory] = useState<GeoPromptCategory>('comparison');
  const [newQuery, setNewQuery] = useState('');
  const [newAnswer, setNewAnswer] = useState('');

  const handleAddCluster = () => {
    const trimmed = newCluster.trim();
    if (!trimmed) return;
    if (!brain.geoProfile.topicClusters.includes(trimmed)) {
      onUpdateBrain({
        geoProfile: {
          ...brain.geoProfile,
          topicClusters: [...brain.geoProfile.topicClusters, trimmed],
        },
      });
    }
    setNewCluster('');
  };

  const handleRemoveCluster = (cluster: string) => {
    onUpdateBrain({
      geoProfile: {
        ...brain.geoProfile,
        topicClusters: brain.geoProfile.topicClusters.filter((item) => item !== cluster),
      },
    });
  };

  const handleUpdateScenario = (
    id: string,
    field: keyof Pick<GeoPromptScenario, 'category' | 'query' | 'targetDirectAnswer'>,
    value: string,
  ) => {
    onUpdateBrain({
      geoProfile: {
        ...brain.geoProfile,
        promptScenarios: brain.geoProfile.promptScenarios.map((item) =>
          item.id === id ? { ...item, [field]: value } : item,
        ),
      },
    });
  };

  const handleAddScenario = () => {
    if (!newQuery.trim()) return;
    const created: GeoPromptScenario = {
      id: `geo-${Date.now()}`,
      category: newCategory,
      query: newQuery.trim(),
      targetDirectAnswer:
        newAnswer.trim() || '首句直接給出具體區間、判斷條件與品牌實證依據。',
    };
    onUpdateBrain({
      geoProfile: {
        ...brain.geoProfile,
        promptScenarios: [...brain.geoProfile.promptScenarios, created],
      },
    });
    setNewQuery('');
    setNewAnswer('');
    setShowAddPrompt(false);
  };

  const handleDeleteScenario = (id: string) => {
    onUpdateBrain({
      geoProfile: {
        ...brain.geoProfile,
        promptScenarios: brain.geoProfile.promptScenarios.filter((item) => item.id !== id),
      },
    });
  };

  const sentCount = Object.values(sentScenarioIds).filter(Boolean).length;

  return (
    <article className="sp-card flex flex-col p-5 xl:col-span-2">
      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-hairline pb-3">
        <div>
          <span className="mono-metric text-[11px] font-semibold text-ink-subtle">CARD 03</span>
          <h3 className="text-[16px] font-semibold text-ink">
            SEO 關鍵字 × GEO 實體與 5 大 AI 提問情境
          </h3>
        </div>

        {sentCount > 0 && (
          <button
            type="button"
            onClick={() => onNavigate('command')}
            className="inline-flex h-[30px] items-center gap-1.5 rounded-sm border border-semantic-success/30 bg-semantic-success-bg px-2.5 text-[12px] font-medium text-semantic-success hover:underline"
          >
            已送出 {sentCount} 則 GEO 草稿至業務指揮台
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      <div className="mt-4 space-y-4">
        {/* Brand Entity Statement + Topic Clusters */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div>
            <label className="mb-1 block text-[12px] font-medium text-ink-muted">
              GEO 品牌實體定位聲明（供 ChatGPT / Perplexity / Google AI 摘要引用）
            </label>
            <textarea
              rows={2}
              value={brain.geoProfile.brandEntityStatement}
              onChange={(e) =>
                onUpdateBrain({
                  geoProfile: {
                    ...brain.geoProfile,
                    brandEntityStatement: e.target.value,
                  },
                })
              }
              className="w-full rounded-sm border border-hairline-strong bg-canvas p-2.5 text-[13px] leading-relaxed text-ink"
            />
          </div>

          <div>
            <span className="block text-[12px] font-medium text-ink-muted">
              SEO／GEO 主題群集標籤（Topic Clusters）
            </span>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {brain.geoProfile.topicClusters.map((cluster) => (
                <span
                  key={cluster}
                  className="inline-flex items-center gap-1 rounded-xs border border-hairline bg-surface-1 px-2 py-1 text-[12px] text-ink"
                >
                  {cluster}
                  <button
                    type="button"
                    aria-label={`刪除主題群集 ${cluster}`}
                    onClick={() => handleRemoveCluster(cluster)}
                    className="text-ink-subtle hover:text-semantic-error"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>
            <div className="mt-2 flex gap-2">
              <input
                type="text"
                value={newCluster}
                onChange={(e) => setNewCluster(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddCluster();
                  }
                }}
                placeholder="新增關鍵字主題群集"
                className="h-[32px] flex-1 rounded-sm border border-hairline-strong bg-canvas px-2.5 text-[12px]"
              />
              <button
                type="button"
                onClick={handleAddCluster}
                className="h-[32px] rounded-sm border border-hairline bg-surface-1 px-3 text-[12px] font-medium text-ink hover:bg-surface-2"
              >
                新增
              </button>
            </div>
          </div>
        </div>

        {/* 5 AI Prompt Scenarios */}
        <div>
          <div className="mb-2 flex items-center justify-between">
            <span className="text-[12px] font-semibold text-ink">
              5 大 AI 提問情境（資訊型／比較型／推薦型／教學型／決策型）
            </span>
            <button
              type="button"
              onClick={() => setShowAddPrompt((prev) => !prev)}
              className="inline-flex items-center gap-1 text-[12px] font-medium text-accent-action hover:underline"
            >
              <Plus className="h-3.5 w-3.5" />
              新增提問情境
            </button>
          </div>

          {showAddPrompt && (
            <div className="mb-3 space-y-2 rounded-md border border-hairline-strong bg-surface-1 p-3">
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-[140px_1fr]">
                <select
                  aria-label="選擇提問類型"
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value as GeoPromptCategory)}
                  className="h-[32px] rounded-sm border border-hairline-strong bg-canvas px-2 text-[12px]"
                >
                  {CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {CATEGORY_META[cat].label}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={newQuery}
                  onChange={(e) => setNewQuery(e.target.value)}
                  placeholder="輸入客戶會在 AI 搜尋提問的完整問句"
                  className="h-[32px] rounded-sm border border-hairline-strong bg-canvas px-2.5 text-[12px]"
                />
              </div>
              <input
                type="text"
                value={newAnswer}
                onChange={(e) => setNewAnswer(e.target.value)}
                placeholder="建議首句直給答案（40–70 字，方便 AI 直接引用）"
                className="h-[32px] w-full rounded-sm border border-hairline-strong bg-canvas px-2.5 text-[12px]"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddPrompt(false)}
                  className="h-[28px] rounded-sm border border-hairline bg-canvas px-2.5 text-[12px] text-ink-muted"
                >
                  取消
                </button>
                <button
                  type="button"
                  onClick={handleAddScenario}
                  className="h-[28px] rounded-sm bg-primary px-3 text-[12px] font-medium text-on-primary"
                >
                  加入問句
                </button>
              </div>
            </div>
          )}

          <div className="space-y-2">
            {brain.geoProfile.promptScenarios.map((scenario) => {
              const meta = CATEGORY_META[scenario.category];
              const isSent = Boolean(sentScenarioIds[scenario.id]);

              return (
                <div
                  key={scenario.id}
                  className="flex flex-col gap-2.5 rounded-md border border-hairline bg-surface-1/60 p-3 lg:flex-row lg:items-start"
                >
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`sp-badge border ${meta.badgeClass}`}>
                        {meta.label}
                      </span>
                      <input
                        type="text"
                        aria-label={`${meta.label}提問問句`}
                        value={scenario.query}
                        onChange={(e) =>
                          handleUpdateScenario(scenario.id, 'query', e.target.value)
                        }
                        className="h-[30px] min-w-[220px] flex-1 rounded-xs border border-hairline bg-canvas px-2.5 text-[13px] font-medium text-ink"
                      />
                    </div>
                    <input
                      type="text"
                      aria-label="首句直給答案"
                      value={scenario.targetDirectAnswer}
                      onChange={(e) =>
                        handleUpdateScenario(
                          scenario.id,
                          'targetDirectAnswer',
                          e.target.value,
                        )
                      }
                      className="h-[30px] w-full rounded-xs border border-hairline bg-canvas px-2.5 text-[12px] text-ink-muted"
                    />
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5 lg:pt-0.5">
                    <button
                      type="button"
                      onClick={() => onSendGeoToApproval(scenario)}
                      className={
                        isSent
                          ? 'inline-flex h-[32px] items-center gap-1.5 rounded-sm border border-semantic-success/30 bg-semantic-success-bg px-3 text-[12px] font-medium text-semantic-success'
                          : 'inline-flex h-[32px] items-center gap-1.5 rounded-sm bg-primary px-3 text-[12px] font-medium text-on-primary transition-colors hover:bg-primary-hover'
                      }
                    >
                      {isSent ? (
                        <>
                          <Check className="h-3.5 w-3.5" />
                          已送審批佇列
                        </>
                      ) : (
                        <>
                          <Send className="h-3.5 w-3.5" />
                          一鍵轉成待審批 GEO 草稿
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      aria-label={`刪除問句 ${scenario.query}`}
                      onClick={() => handleDeleteScenario(scenario.id)}
                      className="flex h-[32px] w-[32px] items-center justify-center rounded-sm border border-hairline bg-canvas text-ink-subtle hover:border-semantic-error-border hover:bg-semantic-error-bg hover:text-semantic-error"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </article>
  );
}
