import { useState } from 'react';
import {
  CheckCircle2,
  Eye,
  Plus,
  Trash2,
  XCircle,
} from 'lucide-react';
import type { BusinessType, CompanyBrain, CoreProduct, Tenant } from '../../types/salespilot';
import { evaluateFiveSecondHeadline } from '../../utils/brainParser';
import { BUSINESS_TYPE_LABELS } from '../../utils/format';

interface BrainPositioningCardProps {
  tenant: Tenant;
  brain: CompanyBrain;
  onUpdateBusinessType: (businessType: BusinessType) => void;
  onUpdateBrain: (patch: Partial<CompanyBrain>) => void;
}

const BUSINESS_TYPES: BusinessType[] = [
  'local_business',
  'agency_service',
  'saas',
  'ecommerce',
  'creator',
  'marketplace',
];

export function BrainPositioningCard({
  tenant,
  brain,
  onUpdateBusinessType,
  onUpdateBrain,
}: BrainPositioningCardProps) {
  const [newProductName, setNewProductName] = useState('');
  const [newProductPrice, setNewProductPrice] = useState('');
  const [newProductDiff, setNewProductDiff] = useState('');
  const [showAddProduct, setShowAddProduct] = useState(false);

  const headlineValue = brain.headlineTestText ?? brain.positioning;
  const headlineEval = evaluateFiveSecondHeadline(headlineValue);

  const handleProductField = (
    productId: string,
    field: keyof Pick<CoreProduct, 'name' | 'priceRangeNtd' | 'differentiation'>,
    value: string,
  ) => {
    const nextProducts = brain.coreProducts.map((item) =>
      item.id === productId ? { ...item, [field]: value } : item,
    );
    onUpdateBrain({ coreProducts: nextProducts });
  };

  const handleDeleteProduct = (productId: string) => {
    onUpdateBrain({
      coreProducts: brain.coreProducts.filter((item) => item.id !== productId),
    });
  };

  const handleAddProduct = () => {
    if (!newProductName.trim()) return;
    const created: CoreProduct = {
      id: `cp-${Date.now()}`,
      name: newProductName.trim(),
      priceRangeNtd: newProductPrice.trim() || '依專案評估報價',
      differentiation: newProductDiff.trim() || '請補充與同業的具體差異化做法',
      proofPoints: ['企業主手動建檔'],
    };
    onUpdateBrain({ coreProducts: [...brain.coreProducts, created] });
    setNewProductName('');
    setNewProductPrice('');
    setNewProductDiff('');
    setShowAddProduct(false);
  };

  const verdictBadgeClass =
    headlineEval.verdict === 'clear'
      ? 'bg-semantic-success-bg text-semantic-success border-semantic-success/30'
      : headlineEval.verdict === 'needs_work'
        ? 'bg-semantic-warning-bg text-semantic-warning border-semantic-warning/30'
        : 'bg-semantic-error-bg text-semantic-error border-semantic-error-border';

  return (
    <article className="sp-card flex flex-col p-5">
      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-hairline pb-3">
        <div>
          <span className="mono-metric text-[11px] font-semibold text-ink-subtle">CARD 01</span>
          <h3 className="text-[16px] font-semibold text-ink">公司定位與差異化優勢</h3>
        </div>

        <div className="flex items-center gap-1.5">
          <label htmlFor={`biz-type-${tenant.id}`} className="sr-only">
            商業型態分類
          </label>
          <select
            id={`biz-type-${tenant.id}`}
            value={tenant.businessType}
            onChange={(e) => onUpdateBusinessType(e.target.value as BusinessType)}
            className="h-[28px] rounded-xs border border-hairline-strong bg-surface-1 px-2 text-[12px] font-medium text-ink"
          >
            {BUSINESS_TYPES.map((bt) => (
              <option key={bt} value={bt}>
                {BUSINESS_TYPE_LABELS[bt]}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="mt-4 space-y-4">
        {/* Summary & Positioning */}
        <div className="space-y-2.5">
          <div>
            <label
              htmlFor={`positioning-${tenant.id}`}
              className="mb-1 block text-[12px] font-medium text-ink-muted"
            >
              一句話定位（可直接行內修改）
            </label>
            <input
              id={`positioning-${tenant.id}`}
              type="text"
              value={brain.positioning}
              onChange={(e) => onUpdateBrain({ positioning: e.target.value })}
              className="h-[34px] w-full rounded-sm border border-hairline-strong bg-canvas px-2.5 text-[13px] font-medium text-ink"
            />
          </div>

          <div>
            <label
              htmlFor={`summary-${tenant.id}`}
              className="mb-1 block text-[12px] font-medium text-ink-muted"
            >
              公司簡介（注入所有 AI 員工背景）
            </label>
            <textarea
              id={`summary-${tenant.id}`}
              rows={2}
              value={brain.summary}
              onChange={(e) => onUpdateBrain({ summary: e.target.value })}
              className="w-full rounded-sm border border-hairline-strong bg-canvas p-2.5 text-[13px] leading-relaxed text-ink"
            />
          </div>
        </div>

        {/* 5-Second Headline Clarity Check */}
        <div className="rounded-md border border-hairline bg-surface-1 p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-[12px] font-semibold text-ink">
              <Eye className="h-3.5 w-3.5 text-accent-action" />
              5 秒標題清晰度檢測
            </div>
            <span className={`sp-badge border mono-metric ${verdictBadgeClass}`}>
              {headlineEval.score} 分 · {headlineEval.label}
            </span>
          </div>

          <input
            type="text"
            aria-label="測試官網主標文字"
            value={headlineValue}
            onChange={(e) => onUpdateBrain({ headlineTestText: e.target.value })}
            placeholder="貼上官網首頁主標，測試陌生客能否 5 秒看懂"
            className="mt-2 h-[34px] w-full rounded-sm border border-hairline-strong bg-canvas px-2.5 text-[13px] text-ink"
          />

          <ul className="mt-2.5 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
            {headlineEval.checks.map((chk) => (
              <li
                key={chk.label}
                className="flex items-start gap-1.5 rounded-xs bg-canvas px-2 py-1.5 text-[11px] leading-snug text-ink-muted"
              >
                {chk.passed ? (
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-semantic-success" />
                ) : (
                  <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-semantic-warning" />
                )}
                <div>
                  <div className="font-medium text-ink">{chk.label}</div>
                  <div>{chk.hint}</div>
                </div>
              </li>
            ))}
          </ul>
        </div>

        {/* Core Products */}
        <div>
          <div className="mb-2 flex items-center justify-between">
            <span className="text-[12px] font-semibold text-ink">
              核心產品與競品差異（{brain.coreProducts.length}）
            </span>
            <button
              type="button"
              onClick={() => setShowAddProduct((prev) => !prev)}
              className="inline-flex items-center gap-1 text-[12px] font-medium text-accent-action hover:underline"
            >
              <Plus className="h-3.5 w-3.5" />
              新增產品
            </button>
          </div>

          {showAddProduct && (
            <div className="mb-2.5 space-y-2 rounded-md border border-hairline-strong bg-surface-1 p-3">
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <input
                  type="text"
                  value={newProductName}
                  onChange={(e) => setNewProductName(e.target.value)}
                  placeholder="產品／服務名稱"
                  className="h-[32px] rounded-sm border border-hairline-strong bg-canvas px-2.5 text-[12px]"
                />
                <input
                  type="text"
                  value={newProductPrice}
                  onChange={(e) => setNewProductPrice(e.target.value)}
                  placeholder="參考價格區間（如 NT$30,000）"
                  className="h-[32px] rounded-sm border border-hairline-strong bg-canvas px-2.5 text-[12px] mono-metric"
                />
              </div>
              <input
                type="text"
                value={newProductDiff}
                onChange={(e) => setNewProductDiff(e.target.value)}
                placeholder="與同業最大的差異化賣點"
                className="h-[32px] w-full rounded-sm border border-hairline-strong bg-canvas px-2.5 text-[12px]"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddProduct(false)}
                  className="h-[28px] rounded-sm border border-hairline bg-canvas px-2.5 text-[12px] text-ink-muted"
                >
                  取消
                </button>
                <button
                  type="button"
                  onClick={handleAddProduct}
                  className="h-[28px] rounded-sm bg-primary px-3 text-[12px] font-medium text-on-primary"
                >
                  確認新增
                </button>
              </div>
            </div>
          )}

          {brain.coreProducts.length === 0 ? (
            <p className="rounded-sm border border-dashed border-hairline-strong p-3 text-[12px] text-ink-subtle">
              尚無核心產品資料，請點擊上方「新增產品」或透過資料匯入區自動萃取。
            </p>
          ) : (
            <div className="space-y-2">
              {brain.coreProducts.map((product) => (
                <div
                  key={product.id}
                  className="rounded-md border border-hairline bg-surface-1/60 p-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="grid flex-1 grid-cols-1 gap-1.5 sm:grid-cols-2">
                      <input
                        type="text"
                        aria-label="產品名稱"
                        value={product.name}
                        onChange={(e) =>
                          handleProductField(product.id, 'name', e.target.value)
                        }
                        className="h-[30px] rounded-xs border border-hairline bg-canvas px-2 text-[13px] font-semibold text-ink"
                      />
                      <input
                        type="text"
                        aria-label="參考價格帶"
                        value={product.priceRangeNtd}
                        onChange={(e) =>
                          handleProductField(product.id, 'priceRangeNtd', e.target.value)
                        }
                        className="h-[30px] rounded-xs border border-hairline bg-canvas px-2 text-[12px] text-ink-muted mono-metric"
                      />
                    </div>
                    <button
                      type="button"
                      aria-label={`刪除產品 ${product.name}`}
                      onClick={() => handleDeleteProduct(product.id)}
                      className="flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-xs text-ink-subtle hover:bg-semantic-error-bg hover:text-semantic-error"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <input
                    type="text"
                    aria-label="差異化優勢"
                    value={product.differentiation}
                    onChange={(e) =>
                      handleProductField(product.id, 'differentiation', e.target.value)
                    }
                    className="mt-1.5 h-[30px] w-full rounded-xs border border-hairline bg-canvas px-2 text-[12px] text-ink-muted"
                  />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </article>
  );
}
