import type {
  AdCampaignMetricRow,
  AdDiagnosticVerdict,
  AdPerformanceSnapshot,
  LeadItem,
  UnitEconomics,
} from '../types/salespilot';

export const DEFAULT_UNIT_ECONOMICS: UnitEconomics = {
  avgOrderValue: 0,
  grossMarginPct: 50,
  salesCycleDays: 14,
  currency: 'TWD',
};

export interface UnitEconomicsDerived {
  configured: boolean;
  breakEvenRoas: number | null;
  breakEvenCpa: number | null;
  grossMarginRatio: number | null;
  salesCycleDays: number;
  currency: string;
}

/**
 * Pure calculation for unit economics. Returns null (never NaN / Infinity)
 * when average order value or gross margin is unset (<= 0).
 */
export function computeUnitEconomics(
  ue?: Partial<UnitEconomics> | null,
): UnitEconomicsDerived {
  const avgOrderValue =
    typeof ue?.avgOrderValue === 'number' && Number.isFinite(ue.avgOrderValue)
      ? Math.max(0, ue.avgOrderValue)
      : 0;
  const grossMarginPct =
    typeof ue?.grossMarginPct === 'number' && Number.isFinite(ue.grossMarginPct)
      ? Math.max(0, Math.min(100, ue.grossMarginPct))
      : 0;
  const salesCycleDays =
    typeof ue?.salesCycleDays === 'number' && Number.isFinite(ue.salesCycleDays)
      ? Math.max(0, Math.round(ue.salesCycleDays))
      : 14;
  const currency = (ue?.currency ?? 'TWD').trim().toUpperCase() || 'TWD';

  if (grossMarginPct <= 0 || avgOrderValue <= 0) {
    return {
      configured: false,
      breakEvenRoas: null,
      breakEvenCpa: null,
      grossMarginRatio: grossMarginPct > 0 ? grossMarginPct / 100 : null,
      salesCycleDays,
      currency,
    };
  }

  const ratio = grossMarginPct / 100;
  return {
    configured: true,
    breakEvenRoas: Number((1 / ratio).toFixed(2)),
    breakEvenCpa: Math.round(avgOrderValue * ratio),
    grossMarginRatio: ratio,
    salesCycleDays,
    currency,
  };
}

export interface CampaignDiagnosis {
  campaignName: string;
  verdict: AdDiagnosticVerdict;
  verdictLabel: string;
  reason: string;
  creativeFatigueWarning: string | null;
  ctrDropPct: number | null;
  actualCpa: number | null;
  actualRoas: number | null;
  row: AdCampaignMetricRow;
}

function daysBetweenDateStrings(dateEnd: string | null, nowMs: number): number | null {
  if (!dateEnd) return null;
  const parsed = Date.parse(`${dateEnd}T23:59:59Z`);
  if (!Number.isFinite(parsed)) return null;
  return Math.floor((nowMs - parsed) / (1000 * 60 * 60 * 24));
}

export function diagnoseCampaigns(params: {
  snapshot: AdPerformanceSnapshot;
  previousSnapshot?: AdPerformanceSnapshot | null;
  unitEconomics?: Partial<UnitEconomics> | null;
  nowMs?: number;
}): CampaignDiagnosis[] {
  const { snapshot, previousSnapshot = null, unitEconomics, nowMs = Date.now() } = params;
  const ue = computeUnitEconomics(unitEconomics);
  const daysSinceEnd = daysBetweenDateStrings(snapshot.dateEnd, nowMs);
  const inAttributionLag =
    daysSinceEnd !== null && daysSinceEnd >= 0 && daysSinceEnd < ue.salesCycleDays;
  const isMixedOrNonConv =
    snapshot.resultTypeNote === 'mixed_warning' ||
    snapshot.summaryMetrics.hasMixedResultTypes;

  const prevCtrMap = new Map<string, number>();
  if (previousSnapshot) {
    for (const c of previousSnapshot.summaryMetrics.campaigns) {
      if (c.ctrPct > 0) prevCtrMap.set(c.campaignName.trim().toLowerCase(), c.ctrPct);
    }
  }

  return snapshot.summaryMetrics.campaigns.map((row) => {
    const actualCpa =
      row.conversions > 0 ? Math.round(row.spend / row.conversions) : null;
    const actualRoas =
      row.spend > 0 && row.conversionValue > 0
        ? Number((row.conversionValue / row.spend).toFixed(2))
        : null;

    // Creative fatigue check (Meta frequency threshold OR >20% CTR drop vs previous snapshot)
    const fatigueReasons: string[] = [];
    if (row.frequency !== null) {
      const limit = row.isRetargeting ? 12.0 : 5.0;
      if (row.frequency > limit) {
        fatigueReasons.push(
          `頻率 ${row.frequency.toFixed(1)} 超過${row.isRetargeting ? '再行銷' : '開發客'}閾值 ${limit.toFixed(1)}`,
        );
      }
    }
    let ctrDropPct: number | null = null;
    const prevCtr = prevCtrMap.get(row.campaignName.trim().toLowerCase());
    if (prevCtr && prevCtr > 0 && row.ctrPct >= 0) {
      const drop = ((prevCtr - row.ctrPct) / prevCtr) * 100;
      if (drop > 20) {
        ctrDropPct = Number(drop.toFixed(1));
        fatigueReasons.push(`CTR 較前期下滑 ${ctrDropPct}%`);
      }
    }
    const creativeFatigueWarning =
      fatigueReasons.length > 0
        ? `疑似素材疲乏（${fatigueReasons.join('、')}），建議準備新切角。`
        : null;

    const minSampleSpend = ue.breakEvenCpa ? ue.breakEvenCpa : 3000;

    // 1. Attribution lag or insufficient spend sample
    if (row.spend < minSampleSpend * 0.5 && row.conversions < 3) {
      return {
        campaignName: row.campaignName,
        verdict: 'insufficient_data',
        verdictLabel: '樣本不足／歸因延遲',
        reason: `花費未達穩定樣本門檻（目前 ${Math.round(row.spend)}），暫不建議加減碼。`,
        creativeFatigueWarning,
        ctrDropPct,
        actualCpa,
        actualRoas,
        row,
      };
    }

    if (inAttributionLag) {
      return {
        campaignName: row.campaignName,
        verdict: 'insufficient_data',
        verdictLabel: '樣本不足／歸因延遲',
        reason: `報表結束距今 ${daysSinceEnd} 天，小於設定成交週期 ${ue.salesCycleDays} 天，先保留觀察避免誤殺。`,
        creativeFatigueWarning,
        ctrDropPct,
        actualCpa,
        actualRoas,
        row,
      };
    }

    // 2. Non-conversion / mixed result type guard
    if (isMixedOrNonConv) {
      return {
        campaignName: row.campaignName,
        verdict: 'observe',
        verdictLabel: '持續觀察',
        reason: '非成交目標或混合結果類型，不可與購買 CPA 混算，請拆分報表後再判讀。',
        creativeFatigueWarning,
        ctrDropPct,
        actualCpa,
        actualRoas,
        row,
      };
    }

    // 3. Stop-loss checks (when unit economics configured)
    if (ue.breakEvenCpa !== null && row.conversions === 0 && row.spend >= ue.breakEvenCpa * 1.5) {
      return {
        campaignName: row.campaignName,
        verdict: 'stop_loss',
        verdictLabel: '建議停損',
        reason: `花費已達保本 CPA 的 ${(row.spend / ue.breakEvenCpa).toFixed(1)} 倍且仍為 0 轉換，請由人工至廣告後台評估暫停。`,
        creativeFatigueWarning,
        ctrDropPct,
        actualCpa,
        actualRoas,
        row,
      };
    }

    if (
      ue.breakEvenRoas !== null &&
      actualRoas !== null &&
      actualRoas < ue.breakEvenRoas * 0.8
    ) {
      return {
        campaignName: row.campaignName,
        verdict: 'stop_loss',
        verdictLabel: '建議停損',
        reason: `實際 ROAS ${actualRoas}x 低於保本門檻 ${ue.breakEvenRoas}x（虧損區間），建議人工檢查受眾與著陸頁或暫停活動。`,
        creativeFatigueWarning,
        ctrDropPct,
        actualCpa,
        actualRoas,
        row,
      };
    }

    // 4. Scale check (only when unit economics configured, conversions stable, past lag, no fatigue)
    if (
      ue.breakEvenRoas !== null &&
      actualRoas !== null &&
      row.conversions >= 3 &&
      actualRoas >= ue.breakEvenRoas * 1.2 &&
      !creativeFatigueWarning
    ) {
      return {
        campaignName: row.campaignName,
        verdict: 'scale',
        verdictLabel: '建議加碼',
        reason: `實際 ROAS ${actualRoas}x 高於保本門檻 ${ue.breakEvenRoas}x 且轉換樣本達標，可由人工於後台每次溫和調整 15%–20%。`,
        creativeFatigueWarning,
        ctrDropPct,
        actualCpa,
        actualRoas,
        row,
      };
    }

    // Default observe state
    const observeReason = creativeFatigueWarning
      ? creativeFatigueWarning
      : ue.configured
        ? `目前接近保本線（保本 ROAS ${ue.breakEvenRoas}x／保本 CPA ${ue.breakEvenCpa}），維持預算並追蹤下期趨勢。`
        : '尚未於「0. 企業大腦」設定平均客單價與毛利率，暫無法計算保本門檻。';

    return {
      campaignName: row.campaignName,
      verdict: 'observe',
      verdictLabel: '持續觀察',
      reason: observeReason,
      creativeFatigueWarning,
      ctrDropPct,
      actualCpa,
      actualRoas,
      row,
    };
  });
}

export interface OverdueLeadEvaluation {
  lead: LeadItem;
  elapsedHours: number;
  baseTimestamp: string;
  usedFallbackTime: boolean;
}

const OVERDUE_THRESHOLD_HOURS = 48;

export function evaluateOverdue48hLeads(
  leads: LeadItem[],
  nowMs: number = Date.now(),
): OverdueLeadEvaluation[] {
  const overdue: OverdueLeadEvaluation[] = [];

  for (const lead of leads) {
    const dealStatus = lead.dealStatus ?? 'open';
    if (dealStatus !== 'open') continue;

    if (lead.snoozeUntil) {
      const snoozeMs = Date.parse(lead.snoozeUntil);
      if (Number.isFinite(snoozeMs) && snoozeMs > nowMs) continue;
    }

    const usedFallbackTime = !lead.lastCustomerMessageAt;
    const baseTimestamp =
      lead.lastCustomerMessageAt ?? lead.dealUpdatedAt ?? lead.createdAt;
    const baseMs = Date.parse(baseTimestamp);
    if (!Number.isFinite(baseMs)) continue;

    const elapsedHours = (nowMs - baseMs) / (1000 * 60 * 60);
    if (elapsedHours >= OVERDUE_THRESHOLD_HOURS) {
      overdue.push({
        lead,
        elapsedHours: Math.floor(elapsedHours),
        baseTimestamp,
        usedFallbackTime,
      });
    }
  }

  overdue.sort((a, b) => b.elapsedHours - a.elapsedHours);
  return overdue;
}

export function escapeHtml(raw: string | number | null | undefined): string {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
