import { useState } from 'react';
import { OctagonAlert, Plus, X } from 'lucide-react';
import type { CompanyBrain } from '../../types/salespilot';

interface BrainRedlineCardProps {
  brain: CompanyBrain;
  onUpdateBrain: (patch: Partial<CompanyBrain>) => void;
}

const COMMON_REDLINES = [
  '涉及客製化專案報價或特殊規格修改',
  '客戶要求特批折扣、團購價或分期條件',
  '出現複雜異議、客訴情緒或法務合約審閱',
] as const;

export function BrainRedlineCard({ brain, onUpdateBrain }: BrainRedlineCardProps) {
  const [newRule, setNewRule] = useState('');

  const handleAddCondition = (ruleText?: string) => {
    const trimmed = (ruleText ?? newRule).trim();
    if (!trimmed) return;
    if (!brain.quoteHandoffRedline.mustHandoffConditions.includes(trimmed)) {
      onUpdateBrain({
        quoteHandoffRedline: {
          ...brain.quoteHandoffRedline,
          mustHandoffConditions: [
            ...brain.quoteHandoffRedline.mustHandoffConditions,
            trimmed,
          ],
        },
      });
    }
    if (!ruleText) setNewRule('');
  };

  const handleRemoveCondition = (target: string) => {
    onUpdateBrain({
      quoteHandoffRedline: {
        ...brain.quoteHandoffRedline,
        mustHandoffConditions: brain.quoteHandoffRedline.mustHandoffConditions.filter(
          (item) => item !== target,
        ),
      },
    });
  };

  return (
    <article className="sp-card flex flex-col p-5">
      <div className="border-b border-hairline pb-3">
        <span className="mono-metric text-[11px] font-semibold text-ink-subtle">CARD 05</span>
        <h3 className="text-[16px] font-semibold text-ink">業務報價與轉真人紅線</h3>
      </div>

      <div className="mt-4 space-y-4">
        <div>
          <label className="mb-1 block text-[12px] font-medium text-ink-muted">
            AI 可自動回答與公開報價區間
          </label>
          <textarea
            rows={2}
            value={brain.quoteHandoffRedline.aiQuotableRange}
            onChange={(e) =>
              onUpdateBrain({
                quoteHandoffRedline: {
                  ...brain.quoteHandoffRedline,
                  aiQuotableRange: e.target.value,
                },
              })
            }
            className="w-full rounded-sm border border-hairline-strong bg-canvas p-2.5 text-[13px] leading-relaxed text-ink"
          />
        </div>

        <div>
          <label className="mb-1 block text-[12px] font-medium text-ink-muted">
            觸發紅線後的真人交接管道
          </label>
          <input
            type="text"
            value={brain.quoteHandoffRedline.escalationChannel}
            onChange={(e) =>
              onUpdateBrain({
                quoteHandoffRedline: {
                  ...brain.quoteHandoffRedline,
                  escalationChannel: e.target.value,
                },
              })
            }
            className="h-[34px] w-full rounded-sm border border-hairline-strong bg-canvas px-2.5 text-[13px] text-ink"
          />
        </div>

        <div>
          <div className="mb-2 flex items-center gap-1.5 text-[12px] font-semibold text-ink">
            <OctagonAlert className="h-3.5 w-3.5 text-semantic-warning" />
            必須立即轉真人的紅線條件（{brain.quoteHandoffRedline.mustHandoffConditions.length}）
          </div>

          <ul className="space-y-1.5">
            {brain.quoteHandoffRedline.mustHandoffConditions.map((rule) => (
              <li
                key={rule}
                className="flex items-center justify-between gap-2 rounded-sm border border-hairline bg-surface-1 px-2.5 py-2 text-[12px] text-ink"
              >
                <span>{rule}</span>
                <button
                  type="button"
                  aria-label={`刪除紅線條件 ${rule}`}
                  onClick={() => handleRemoveCondition(rule)}
                  className="shrink-0 text-ink-subtle hover:text-semantic-error"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </li>
            ))}
          </ul>

          <div className="mt-2.5 flex gap-2">
            <input
              type="text"
              value={newRule}
              onChange={(e) => setNewRule(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddCondition();
                }
              }}
              placeholder="新增轉真人條件（例如：要求簽署客製 NDA）"
              className="h-[32px] flex-1 rounded-sm border border-hairline-strong bg-canvas px-2.5 text-[12px]"
            />
            <button
              type="button"
              onClick={() => handleAddCondition()}
              className="h-[32px] rounded-sm border border-hairline bg-surface-1 px-3 text-[12px] font-medium text-ink hover:bg-surface-2"
            >
              加入
            </button>
          </div>

          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] text-ink-subtle">常用範本：</span>
            {COMMON_REDLINES.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => handleAddCondition(preset)}
                className="inline-flex items-center gap-1 rounded-xs border border-hairline bg-canvas px-2 py-0.5 text-[11px] text-ink-muted hover:border-hairline-strong hover:text-ink"
              >
                <Plus className="h-3 w-3" />
                {preset.slice(0, 12)}
              </button>
            ))}
          </div>
        </div>
      </div>
    </article>
  );
}
