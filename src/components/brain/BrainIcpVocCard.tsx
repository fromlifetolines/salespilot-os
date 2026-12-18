import { useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import type { CompanyBrain, VocPainPoint } from '../../types/salespilot';

interface BrainIcpVocCardProps {
  brain: CompanyBrain;
  onUpdateBrain: (patch: Partial<CompanyBrain>) => void;
}

export function BrainIcpVocCard({ brain, onUpdateBrain }: BrainIcpVocCardProps) {
  const [newTrigger, setNewTrigger] = useState('');
  const [showAddVoc, setShowAddVoc] = useState(false);
  const [newPain, setNewPain] = useState('');
  const [newQuote, setNewQuote] = useState('');
  const [newHandler, setNewHandler] = useState('');

  const updateIcpField = (
    field: 'decisionMaker' | 'profile' | 'budgetRangeNtd' | 'decisionCycle',
    value: string,
  ) => {
    onUpdateBrain({
      icp: {
        ...brain.icp,
        [field]: value,
      },
    });
  };

  const handleAddTrigger = () => {
    const trimmed = newTrigger.trim();
    if (!trimmed) return;
    if (!brain.icp.buyingTriggers.includes(trimmed)) {
      onUpdateBrain({
        icp: {
          ...brain.icp,
          buyingTriggers: [...brain.icp.buyingTriggers, trimmed],
        },
      });
    }
    setNewTrigger('');
  };

  const handleRemoveTrigger = (target: string) => {
    onUpdateBrain({
      icp: {
        ...brain.icp,
        buyingTriggers: brain.icp.buyingTriggers.filter((item) => item !== target),
      },
    });
  };

  const handleUpdateVoc = (
    id: string,
    field: keyof Pick<VocPainPoint, 'painPoint' | 'customerQuote' | 'standardObjectionHandler'>,
    value: string,
  ) => {
    onUpdateBrain({
      vocPainPoints: brain.vocPainPoints.map((item) =>
        item.id === id ? { ...item, [field]: value } : item,
      ),
    });
  };

  const handleAddVoc = () => {
    if (!newPain.trim()) return;
    const created: VocPainPoint = {
      id: `voc-${Date.now()}`,
      painPoint: newPain.trim(),
      customerQuote: newQuote.trim() || `「${newPain.trim()}」`,
      standardObjectionHandler:
        newHandler.trim() || '以具體案例與透明流程回應，並提供低門檻初次評估。',
    };
    onUpdateBrain({ vocPainPoints: [...brain.vocPainPoints, created] });
    setNewPain('');
    setNewQuote('');
    setNewHandler('');
    setShowAddVoc(false);
  };

  const handleDeleteVoc = (id: string) => {
    onUpdateBrain({
      vocPainPoints: brain.vocPainPoints.filter((item) => item.id !== id),
    });
  };

  return (
    <article className="sp-card flex flex-col p-5">
      <div className="border-b border-hairline pb-3">
        <span className="mono-metric text-[11px] font-semibold text-ink-subtle">CARD 02</span>
        <h3 className="text-[16px] font-semibold text-ink">目標受眾 ICP 與 VOC 異議庫</h3>
      </div>

      <div className="mt-4 space-y-4">
        {/* ICP Grid */}
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-[12px] font-medium text-ink-muted">
              關鍵決策者畫像
            </label>
            <input
              type="text"
              value={brain.icp.decisionMaker}
              onChange={(e) => updateIcpField('decisionMaker', e.target.value)}
              className="h-[34px] w-full rounded-sm border border-hairline-strong bg-canvas px-2.5 text-[13px] text-ink"
            />
          </div>
          <div>
            <label className="mb-1 block text-[12px] font-medium text-ink-muted">
              預算區間
            </label>
            <input
              type="text"
              value={brain.icp.budgetRangeNtd}
              onChange={(e) => updateIcpField('budgetRangeNtd', e.target.value)}
              className="h-[34px] w-full rounded-sm border border-hairline-strong bg-canvas px-2.5 text-[13px] text-ink mono-metric"
            />
          </div>
          <div>
            <label className="mb-1 block text-[12px] font-medium text-ink-muted">
              典型成交週期
            </label>
            <input
              type="text"
              value={brain.icp.decisionCycle}
              onChange={(e) => updateIcpField('decisionCycle', e.target.value)}
              className="h-[34px] w-full rounded-sm border border-hairline-strong bg-canvas px-2.5 text-[13px] text-ink"
            />
          </div>
          <div>
            <label className="mb-1 block text-[12px] font-medium text-ink-muted">
              受眾核心顧慮特徵
            </label>
            <input
              type="text"
              value={brain.icp.profile}
              onChange={(e) => updateIcpField('profile', e.target.value)}
              className="h-[34px] w-full rounded-sm border border-hairline-strong bg-canvas px-2.5 text-[13px] text-ink"
            />
          </div>
        </div>

        {/* Buying Trigger Tags */}
        <div>
          <span className="text-[12px] font-medium text-ink-muted">購買觸發時機標籤</span>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {brain.icp.buyingTriggers.map((trigger) => (
              <span
                key={trigger}
                className="inline-flex items-center gap-1 rounded-xs border border-hairline bg-surface-1 px-2 py-1 text-[12px] text-ink"
              >
                {trigger}
                <button
                  type="button"
                  aria-label={`移除觸發時機 ${trigger}`}
                  onClick={() => handleRemoveTrigger(trigger)}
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
              value={newTrigger}
              onChange={(e) => setNewTrigger(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddTrigger();
                }
              }}
              placeholder="新增觸發時機（按 Enter 加入，如：剛交屋、旺季前 1 個月）"
              className="h-[32px] flex-1 rounded-sm border border-hairline-strong bg-canvas px-2.5 text-[12px]"
            />
            <button
              type="button"
              onClick={handleAddTrigger}
              className="h-[32px] rounded-sm border border-hairline bg-surface-1 px-3 text-[12px] font-medium text-ink hover:bg-surface-2"
            >
              新增
            </button>
          </div>
        </div>

        {/* VOC Objection Handlers */}
        <div>
          <div className="mb-2 flex items-center justify-between">
            <span className="text-[12px] font-semibold text-ink">
              VOC 常見抗拒與破冰話術（{brain.vocPainPoints.length}）
            </span>
            <button
              type="button"
              onClick={() => setShowAddVoc((prev) => !prev)}
              className="inline-flex items-center gap-1 text-[12px] font-medium text-accent-action hover:underline"
            >
              <Plus className="h-3.5 w-3.5" />
              新增異議話術
            </button>
          </div>

          {showAddVoc && (
            <div className="mb-2.5 space-y-2 rounded-md border border-hairline-strong bg-surface-1 p-3">
              <input
                type="text"
                value={newPain}
                onChange={(e) => setNewPain(e.target.value)}
                placeholder="客戶抗拒點（例如：覺得報價比坊間貴、怕沒效果）"
                className="h-[32px] w-full rounded-sm border border-hairline-strong bg-canvas px-2.5 text-[12px]"
              />
              <input
                type="text"
                value={newQuote}
                onChange={(e) => setNewQuote(e.target.value)}
                placeholder="客戶常見原話（選填）"
                className="h-[32px] w-full rounded-sm border border-hairline-strong bg-canvas px-2.5 text-[12px]"
              />
              <textarea
                rows={2}
                value={newHandler}
                onChange={(e) => setNewHandler(e.target.value)}
                placeholder="AI 標準破冰與實證回應話術"
                className="w-full rounded-sm border border-hairline-strong bg-canvas p-2 text-[12px]"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddVoc(false)}
                  className="h-[28px] rounded-sm border border-hairline bg-canvas px-2.5 text-[12px] text-ink-muted"
                >
                  取消
                </button>
                <button
                  type="button"
                  onClick={handleAddVoc}
                  className="h-[28px] rounded-sm bg-primary px-3 text-[12px] font-medium text-on-primary"
                >
                  加入異議庫
                </button>
              </div>
            </div>
          )}

          <div className="space-y-2">
            {brain.vocPainPoints.map((voc) => (
              <div
                key={voc.id}
                className="rounded-md border border-hairline bg-surface-1/60 p-3 space-y-1.5"
              >
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    aria-label="客戶抗拒痛點"
                    value={voc.painPoint}
                    onChange={(e) => handleUpdateVoc(voc.id, 'painPoint', e.target.value)}
                    className="h-[30px] flex-1 rounded-xs border border-hairline bg-canvas px-2 text-[13px] font-medium text-ink"
                  />
                  <button
                    type="button"
                    aria-label={`刪除異議 ${voc.painPoint}`}
                    onClick={() => handleDeleteVoc(voc.id)}
                    className="flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-xs text-ink-subtle hover:bg-semantic-error-bg hover:text-semantic-error"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
                <input
                  type="text"
                  aria-label="客戶原話"
                  value={voc.customerQuote}
                  onChange={(e) => handleUpdateVoc(voc.id, 'customerQuote', e.target.value)}
                  className="h-[28px] w-full rounded-xs border border-hairline bg-canvas px-2 text-[12px] text-ink-subtle"
                />
                <textarea
                  rows={2}
                  aria-label="標準破冰話術"
                  value={voc.standardObjectionHandler}
                  onChange={(e) =>
                    handleUpdateVoc(voc.id, 'standardObjectionHandler', e.target.value)
                  }
                  className="w-full rounded-xs border border-hairline bg-canvas p-2 text-[12px] leading-snug text-ink-muted"
                />
              </div>
            ))}
          </div>
        </div>
      </div>
    </article>
  );
}
