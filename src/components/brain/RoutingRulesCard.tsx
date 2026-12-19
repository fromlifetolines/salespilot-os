import { useEffect, useState } from 'react';
import { CheckCircle2, Route, Save, ShieldAlert } from 'lucide-react';
import { useViewMode } from '../../contexts/ViewModeContext';
import {
  DEFAULT_ROUTING_CONFIG,
  type LiveDispatchResult,
} from '../../services/supabaseAdapter';
import type {
  RoutingConfig,
  RoutingInterceptTrigger,
  Tenant,
} from '../../types/salespilot';

interface RoutingRulesCardProps {
  tenant: Tenant;
  isLiveMode: boolean;
  killSwitchActive: boolean;
  saving: boolean;
  saveResult: LiveDispatchResult | null;
  onSaveRouting: (routingConfig: RoutingConfig, killSwitch: boolean) => Promise<void> | void;
}

const INTERCEPT_OPTIONS: ReadonlyArray<{
  id: RoutingInterceptTrigger;
  label: string;
  description: string;
}> = [
  {
    id: 'pricing_inquiry',
    label: '提及報價／費用／預算',
    description: '避免 AI 亂報客製價格或錯誤承諾折扣。',
  },
  {
    id: 'booking_or_deal',
    label: '預約／合作洽談',
    description: '高價值預約與商務合作需人工確認時段與條件。',
  },
  {
    id: 'complaint_negative',
    label: '客訴／負面字眼',
    description: '遇到不滿情緒或售後糾紛時立即攔截由真人處理。',
  },
  {
    id: 'forbidden_word_hit',
    label: '草稿踩到禁語黑名單',
    description: '草稿若命中法規或自訂禁語，強制進入審批佇列。',
  },
];

export function RoutingRulesCard({
  tenant,
  isLiveMode,
  killSwitchActive,
  saving,
  saveResult,
  onSaveRouting,
}: RoutingRulesCardProps) {
  const { isExpertView } = useViewMode();
  const initialConfig = tenant.routingConfig ?? DEFAULT_ROUTING_CONFIG;

  const [enableZeroCostReply, setEnableZeroCostReply] = useState<boolean>(
    initialConfig.enableZeroCostReply,
  );
  const [triggers, setTriggers] = useState<RoutingInterceptTrigger[]>(
    initialConfig.interceptTriggers,
  );
  const [localKillSwitch, setLocalKillSwitch] = useState<boolean>(killSwitchActive);

  useEffect(() => {
    const cfg = tenant.routingConfig ?? DEFAULT_ROUTING_CONFIG;
    setEnableZeroCostReply(cfg.enableZeroCostReply);
    setTriggers(cfg.interceptTriggers);
    setLocalKillSwitch(killSwitchActive);
  }, [tenant.id, tenant.routingConfig, killSwitchActive]);

  const toggleTrigger = (id: RoutingInterceptTrigger) => {
    setTriggers((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const handleSave = async () => {
    await onSaveRouting(
      {
        enableZeroCostReply,
        interceptTriggers: triggers,
      },
      localKillSwitch,
    );
  };

  return (
    <section aria-label="省錢分流與篩客規則" className="sp-card p-5">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-hairline pb-4">
        <div>
          {isExpertView && (
            <div className="flex items-center gap-2">
              <Route className="h-4 w-4 text-accent-action" />
              <span className="mono-metric text-[11px] font-semibold text-ink-subtle">
                SMART ROUTING &amp; SAFETY
              </span>
            </div>
          )}
          <h2 className="mt-1 text-[17px] font-semibold text-ink">
            省錢分流與自動篩客規則
          </h2>
          <p className="mt-0.5 text-[13px] text-ink-muted">
            {isExpertView
              ? '控制一般常見問題是否直接走 0 元 LINE Reply API 秒回，以及哪些高價值／高風險情境必須攔截進人工審批。'
              : '設定哪些問題由 AI 直接免費回覆，哪些重要詢價要先給您看過再發送。'}
          </p>
        </div>
      </div>

      <div className="mt-4 space-y-4">
        {/* Toggle 1: 0-cost Reply API */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-hairline bg-surface-1 p-4">
          <div className="min-w-0 flex-1">
            <div className="text-[14px] font-semibold text-ink">
              {isExpertView
                ? '一般常見問題啟用 0 元 Reply API 秒回（省 80% 推播費）'
                : '一般常見問題：免費即時回覆（省 80% 推播費）'}
            </div>
            <p className="mt-1 text-[12px] text-ink-muted">
              {isExpertView
                ? '未命中下方攔截條件的基礎問答（如營業時間、地址、標準介紹）於 30 秒內走免費 Reply Token 回覆，大幅省下 LINE Push 額度。'
                : '營業時間、地址、基本介紹等簡單問題，可直接免費回覆，不扣群發額度。'}
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={enableZeroCostReply}
            aria-label="切換一般常見問題啟用 0 元 Reply API 秒回"
            onClick={() => setEnableZeroCostReply((prev) => !prev)}
            className={`relative inline-flex h-[26px] w-[48px] shrink-0 cursor-pointer items-center rounded-full border transition-colors ${
              enableZeroCostReply
                ? 'border-semantic-success bg-semantic-success'
                : 'border-hairline-strong bg-surface-2'
            }`}
          >
            <span
              aria-hidden="true"
              className={`inline-block h-[20px] w-[20px] rounded-full bg-canvas transition-transform ${
                enableZeroCostReply ? 'translate-x-[24px]' : 'translate-x-[2px]'
              }`}
            />
          </button>
        </div>

        {/* Toggle 2: Explicit Chinese-labeled Kill Switch (replacing unlabeled top-right shield) */}
        <div
          className={`flex flex-wrap items-center justify-between gap-3 rounded-md border p-4 ${
            localKillSwitch
              ? 'border-semantic-error-border bg-semantic-error-bg'
              : 'border-hairline bg-surface-1'
          }`}
        >
          <div className="min-w-0 flex-1">
            <div
              className={`text-[14px] font-semibold ${
                localKillSwitch ? 'text-semantic-error' : 'text-ink'
              }`}
            >
              {isExpertView
                ? '緊急暫停所有對外自動回覆（Kill Switch）'
                : '緊急暫停所有對外回覆'}
            </div>
            <p className="mt-1 text-[12px] text-ink-muted">
              {isExpertView
                ? '開啟並儲存後，Make #1 將暫停自動產稿與發送，業務指揮台的「批准並發送 LINE」亦會同步鎖定，確保零誤發。'
                : '開啟並儲存後，所有對外 LINE 發送會立即停止，避免臨時狀況誤發訊息。'}
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={localKillSwitch}
            aria-label="切換緊急暫停所有對外自動回覆"
            onClick={() => setLocalKillSwitch((prev) => !prev)}
            className={`relative inline-flex h-[26px] w-[48px] shrink-0 cursor-pointer items-center rounded-full border transition-colors ${
              localKillSwitch
                ? 'border-semantic-error bg-semantic-error'
                : 'border-hairline-strong bg-surface-2'
            }`}
          >
            <span
              aria-hidden="true"
              className={`inline-block h-[20px] w-[20px] rounded-full bg-canvas transition-transform ${
                localKillSwitch ? 'translate-x-[24px]' : 'translate-x-[2px]'
              }`}
            />
          </button>
        </div>

        {/* Forced Human-Approval Triggers */}
        <div>
          <div className="mb-2 text-[12px] font-semibold text-ink">
            強制攔截進人工審批的觸發條件（已勾選 {triggers.length} / {INTERCEPT_OPTIONS.length} 項）
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {INTERCEPT_OPTIONS.map((opt) => {
              const checked = triggers.includes(opt.id);
              return (
                <label
                  key={opt.id}
                  className={`flex cursor-pointer items-start gap-3 rounded-md border p-3 transition-colors ${
                    checked
                      ? 'border-primary bg-canvas'
                      : 'border-hairline bg-surface-1/60 hover:bg-surface-1'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleTrigger(opt.id)}
                    className="mt-0.5"
                  />
                  <div>
                    <div className="text-[13px] font-medium text-ink">{opt.label}</div>
                    <div className="mt-0.5 text-[11px] text-ink-muted">{opt.description}</div>
                  </div>
                </label>
              );
            })}
          </div>
        </div>

        {saveResult && (
          <div
            role="status"
            className={`flex items-center gap-2 rounded-sm border px-3 py-2 text-[12px] font-medium ${
              saveResult.ok
                ? 'border-semantic-success/30 bg-semantic-success-bg text-semantic-success'
                : 'border-semantic-error-border bg-semantic-error-bg text-semantic-error'
            }`}
          >
            {saveResult.ok ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <ShieldAlert className="h-4 w-4 shrink-0" />
            )}
            <span>{saveResult.message}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-hairline pt-4">
          <span className="text-[12px] text-ink-subtle">
            {isExpertView
              ? isLiveMode
                ? '儲存後將寫入 Supabase tenants.routing_config 與 kill_switch。'
                : 'DEMO 模式下儲存於本機暫存，登入 LIVE 後即同步至 Supabase。'
              : isLiveMode
                ? '儲存後會立即同步至雲端生效。'
                : '目前為示範模式，變更僅存於本機。'}
          </span>
          <button
            type="button"
            disabled={saving}
            aria-disabled={saving}
            onClick={() => void handleSave()}
            className="sp-btn-primary min-h-[40px] md:min-h-[36px]"
          >
            <Save className="h-3.5 w-3.5" />
            {saving ? '正在儲存分流規則...' : '儲存分流與安全規則'}
          </button>
        </div>
      </div>
    </section>
  );
}
