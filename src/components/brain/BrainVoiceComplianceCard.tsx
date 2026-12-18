import { useState } from 'react';
import { ShieldAlert, ShieldCheck, X } from 'lucide-react';
import type { CompanyBrain, ComplianceLevel, Tenant } from '../../types/salespilot';
import {
  ANTI_AI_SLOP_WORDS,
  MEDICAL_FORBIDDEN_WORDS,
} from '../../utils/brainParser';

interface BrainVoiceComplianceCardProps {
  tenant: Tenant;
  brain: CompanyBrain;
  onUpdateBrain: (patch: Partial<CompanyBrain>) => void;
  onUpdateComplianceLevel: (level: ComplianceLevel) => void;
}

const FORMALITY_LABELS = ['親切口語', '溫和友善', '平衡務實', '專業沉穩', '嚴謹權威'] as const;
const EVIDENCE_LABELS = ['情感故事', '情境引導', '案例為主', '條理實證', '純數據導向'] as const;

export function BrainVoiceComplianceCard({
  tenant,
  brain,
  onUpdateBrain,
  onUpdateComplianceLevel,
}: BrainVoiceComplianceCardProps) {
  const [newWord, setNewWord] = useState('');

  const formality = brain.brandVoice.toneScale?.formality ?? 4;
  const evidenceFocus = brain.brandVoice.toneScale?.evidenceFocus ?? 4;
  const isHighRisk = tenant.complianceLevel === 'high-risk';

  const handleScaleChange = (field: 'formality' | 'evidenceFocus', value: number) => {
    onUpdateBrain({
      brandVoice: {
        ...brain.brandVoice,
        toneScale: {
          formality,
          evidenceFocus,
          [field]: value,
        },
      },
    });
  };

  const handleAddForbiddenWord = () => {
    const trimmed = newWord.trim();
    if (!trimmed) return;
    if (!brain.brandVoice.forbiddenWords.includes(trimmed)) {
      onUpdateBrain({
        brandVoice: {
          ...brain.brandVoice,
          forbiddenWords: [...brain.brandVoice.forbiddenWords, trimmed],
        },
      });
    }
    setNewWord('');
  };

  const handleRemoveForbiddenWord = (word: string) => {
    onUpdateBrain({
      brandVoice: {
        ...brain.brandVoice,
        forbiddenWords: brain.brandVoice.forbiddenWords.filter((item) => item !== word),
      },
    });
  };

  const handleAppendPreset = (presetWords: string[]) => {
    const merged = Array.from(
      new Set([...brain.brandVoice.forbiddenWords, ...presetWords]),
    );
    onUpdateBrain({
      brandVoice: {
        ...brain.brandVoice,
        forbiddenWords: merged,
      },
    });
  };

  return (
    <article className="sp-card flex flex-col p-5">
      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-hairline pb-3">
        <div>
          <span className="mono-metric text-[11px] font-semibold text-ink-subtle">CARD 04</span>
          <h3 className="text-[16px] font-semibold text-ink">
            品牌語氣、去 AI 味護欄與台灣合規等級
          </h3>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={isHighRisk}
          onClick={() => onUpdateComplianceLevel(isHighRisk ? 'normal' : 'high-risk')}
          className={`inline-flex h-[30px] items-center gap-1.5 rounded-sm border px-2.5 text-[12px] font-medium transition-colors ${
            isHighRisk
              ? 'border-semantic-error-border bg-semantic-error-bg text-semantic-error'
              : 'border-hairline bg-surface-1 text-ink-muted hover:bg-surface-2'
          }`}
        >
          {isHighRisk ? (
            <>
              <ShieldAlert className="h-3.5 w-3.5" />
              高風險產業硬鎖：開
            </>
          ) : (
            <>
              <ShieldCheck className="h-3.5 w-3.5 text-semantic-success" />
              一般商業合規
            </>
          )}
        </button>
      </div>

      <div className="mt-4 space-y-4">
        {/* Compliance notice */}
        <div
          className={`rounded-sm border px-3 py-2 text-[12px] ${
            isHighRisk
              ? 'border-semantic-error-border bg-semantic-error-bg text-semantic-error'
              : 'border-hairline bg-surface-1 text-ink-muted'
          }`}
        >
          {tenant.complianceNote}
        </div>

        {/* Tone Scales */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="rounded-md border border-hairline bg-surface-1/60 p-3">
            <div className="flex items-center justify-between text-[12px]">
              <span className="font-medium text-ink">語氣正式度</span>
              <span className="mono-metric font-semibold text-accent-action">
                {formality}/5 · {FORMALITY_LABELS[formality - 1]}
              </span>
            </div>
            <div className="mt-2 grid grid-cols-5 gap-1">
              {[1, 2, 3, 4, 5].map((level) => (
                <button
                  key={level}
                  type="button"
                  onClick={() => handleScaleChange('formality', level)}
                  className={`h-[28px] rounded-xs border text-[12px] font-medium mono-metric transition-colors ${
                    formality === level
                      ? 'border-primary bg-primary text-on-primary'
                      : 'border-hairline bg-canvas text-ink-muted hover:bg-surface-2'
                  }`}
                >
                  {level}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-md border border-hairline bg-surface-1/60 p-3">
            <div className="flex items-center justify-between text-[12px]">
              <span className="font-medium text-ink">說服證據傾向</span>
              <span className="mono-metric font-semibold text-accent-action">
                {evidenceFocus}/5 · {EVIDENCE_LABELS[evidenceFocus - 1]}
              </span>
            </div>
            <div className="mt-2 grid grid-cols-5 gap-1">
              {[1, 2, 3, 4, 5].map((level) => (
                <button
                  key={level}
                  type="button"
                  onClick={() => handleScaleChange('evidenceFocus', level)}
                  className={`h-[28px] rounded-xs border text-[12px] font-medium mono-metric transition-colors ${
                    evidenceFocus === level
                      ? 'border-primary bg-primary text-on-primary'
                      : 'border-hairline bg-canvas text-ink-muted hover:bg-surface-2'
                  }`}
                >
                  {level}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Tone Guide Text */}
        <div>
          <label className="mb-1 block text-[12px] font-medium text-ink-muted">
            品牌口吻說明（寫入 Prompt 系統指令）
          </label>
          <textarea
            rows={2}
            value={brain.brandVoice.tone}
            onChange={(e) =>
              onUpdateBrain({
                brandVoice: {
                  ...brain.brandVoice,
                  tone: e.target.value,
                },
              })
            }
            className="w-full rounded-sm border border-hairline-strong bg-canvas p-2.5 text-[13px] text-ink"
          />
        </div>

        {/* Forbidden Words */}
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[12px] font-semibold text-ink">
              禁用誇大詞與去 AI 味清單（{brain.brandVoice.forbiddenWords.length}）
            </span>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => handleAppendPreset(ANTI_AI_SLOP_WORDS)}
                className="text-[11px] font-medium text-accent-action hover:underline"
              >
                + 補入去 AI 味禁用詞
              </button>
              <button
                type="button"
                onClick={() => handleAppendPreset(MEDICAL_FORBIDDEN_WORDS)}
                className="text-[11px] font-medium text-semantic-error hover:underline"
              >
                + 補入醫療法規禁語
              </button>
            </div>
          </div>

          <div className="mt-2 flex flex-wrap gap-1.5">
            {brain.brandVoice.forbiddenWords.map((word) => (
              <span
                key={word}
                className="inline-flex items-center gap-1 rounded-xs border border-semantic-error-border bg-semantic-error-bg px-2 py-0.5 text-[12px] font-medium text-semantic-error"
              >
                {word}
                <button
                  type="button"
                  aria-label={`刪除禁用詞 ${word}`}
                  onClick={() => handleRemoveForbiddenWord(word)}
                  className="hover:text-ink"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
          </div>

          <div className="mt-2 flex gap-2">
            <input
              type="text"
              value={newWord}
              onChange={(e) => setNewWord(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddForbiddenWord();
                }
              }}
              placeholder="新增禁用詞彙（例如：保證見效、全自動放著不管）"
              className="h-[32px] flex-1 rounded-sm border border-hairline-strong bg-canvas px-2.5 text-[12px]"
            />
            <button
              type="button"
              onClick={handleAddForbiddenWord}
              className="h-[32px] rounded-sm border border-hairline bg-surface-1 px-3 text-[12px] font-medium text-ink hover:bg-surface-2"
            >
              加入
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
