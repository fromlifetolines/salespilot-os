import type {
  AdCampaignItem,
  AdPerformanceSnapshot,
  AuditCheckStatus,
  AuditChecksMap,
  LeadItem,
  Tenant,
} from '../types/salespilot';
import { computeUnitEconomics, evaluateOverdue48hLeads } from './adDiagnostics';

export interface AuditCheckDefinition {
  id: string;
  group: 'tracking' | 'google_ads' | 'meta_ads';
  dimension: string;
  label: string;
  weight: number;
  threshold: string;
  plainImpact: string;
  fixGuide: string;
}

export const TRACKING_AUDIT_DEFINITIONS: readonly AuditCheckDefinition[] = [
  {
    id: 'trk_ga4_dda',
    group: 'tracking',
    dimension: '歸因模型',
    label: 'GA4 Data-Driven 歸因啟用',
    weight: 14,
    threshold: 'GA4 歸因模型設為 Data-driven',
    plainImpact: '避免把所有成交功勞誤算在最後一次點擊的搜尋廣告，導致誤砍開發客預算。',
    fixGuide: 'GA4 管理 → 歸因設定 → 報表歸因模型確認為「以數據為準（Data-driven）」。',
  },
  {
    id: 'trk_consent_v2',
    group: 'tracking',
    dimension: '合規與隱私',
    label: 'Consent Mode V2 同意模式設定',
    weight: 14,
    threshold: 'GTM / CMP 正確傳送 ad_user_data 與 ad_personalization',
    plainImpact: '缺少同意訊號會限制受眾再行銷與轉換建模，降低平台學習資料完整度。',
    fixGuide: '用 Google Tag Assistant 檢查首頁載入時是否出現 consent default/update 事件。',
  },
  {
    id: 'trk_meta_emq',
    group: 'tracking',
    dimension: 'Meta 配對品質',
    label: 'Meta 事件配對品質（EMQ）',
    weight: 14,
    threshold: 'EMQ ≥ 8.0（主要轉換事件）',
    plainImpact: '配對分數過低時，Meta 難以將成交顧客回對到點擊廣告的真實帳號。',
    fixGuide: '前往 Meta 事件管理工具 → 確認 Purchase/Lead 的 hash Email、電話與 fbc/fbp 覆蓋率。',
  },
  {
    id: 'trk_dedup_rate',
    group: 'tracking',
    dimension: '事件去重',
    label: 'Server/Client 事件去重率（Dedup）',
    weight: 14,
    threshold: 'event_id 去重率 ≥ 90%',
    plainImpact: '瀏覽器 Pixel 與伺服器 CAPI 若未共用 event_id，平台會重複計入 2 倍轉換。',
    fixGuide: '確保前端與後端送出完全相同的 event_id，並在 Meta 事件診斷確認重複警告歸零。',
  },
  {
    id: 'trk_server_coverage',
    group: 'tracking',
    dimension: '訊號完整度',
    label: 'Server-Side / Client-Side 事件覆蓋比',
    weight: 12,
    threshold: '覆蓋比 ≥ 80%',
    plainImpact: '降低瀏覽器廣告攔截與 Cookie 限制造成的轉換訊號流失。',
    fixGuide: '對比同一週內 CAPI 收到事件數 ÷ Pixel 事件數，目標維持在 80% 以上。',
  },
  {
    id: 'trk_ios_att',
    group: 'tracking',
    dimension: '行動歸因',
    label: 'iOS ATT 追蹤許可參考基準',
    weight: 8,
    threshold: '參考基準 ≥ 30%（若有 iOS App）或標註不適用原因',
    plainImpact: 'iOS 許可率過低會縮短歸因視窗，需要靠伺服器端事件與第一方名單補強。',
    fixGuide: '檢查 App 內授權提示時機與說明文案；若無 App 請填寫查核依據標註為網頁型態。',
  },
  {
    id: 'trk_oci_latency',
    group: 'tracking',
    dimension: '離線轉換',
    label: '離線轉換回傳延遲',
    weight: 12,
    threshold: '成交至回傳 < 24 小時',
    plainImpact: '延遲過久會讓演算法在錯失學習時機後才得知真正成交客特徵。',
    fixGuide: '檢查 CRM / Make.com 排程回傳頻率，確保每日至少同步一次成交事件。',
  },
  {
    id: 'trk_audience_refresh',
    group: 'tracking',
    dimension: '受眾維護',
    label: '客戶受眾名單更新週期',
    weight: 12,
    threshold: '更新週期 < 7 天',
    plainImpact: '舊名單不更新會讓再行銷持續對已成交客戶浪費預算，或受眾快速飽和。',
    fixGuide: '建立每週自動排除已成交（won）客戶與更新高價值名單的固定排程。',
  },
] as const;

export const GOOGLE_ADS_AUDIT_DEFINITIONS: readonly AuditCheckDefinition[] = [
  {
    id: 'gads_tracking',
    group: 'google_ads',
    dimension: '追蹤與轉換',
    label: '主要／次要轉換目標分層與強化轉換（EC）',
    weight: 22,
    threshold: '主要目標僅保留真實成交或高意圖表單，強化轉換運作中',
    plainImpact: '避免系統把頁面瀏覽或按按鈕當成成交，拉歪智慧出價方向。',
    fixGuide: 'Google Ads → 目標 → 轉換摘要確認 Primary 目標無微轉換混入。',
  },
  {
    id: 'gads_structure_bidding',
    group: 'google_ads',
    dimension: '帳戶架構與出價',
    label: '活動架構集中度與智慧出價學習門檻',
    weight: 18,
    threshold: '單一目標每月累積足夠轉換樣本再啟用目標 CPA/ROAS',
    plainImpact: '活動切太碎會稀釋學習資料，造成每次點擊成本波動放大。',
    fixGuide: '合併同主題低流量活動，減少無必要的地區或裝置重複拆分。',
  },
  {
    id: 'gads_search_terms',
    group: 'google_ads',
    dimension: '搜尋字詞與否定詞',
    label: '每週檢視搜尋字詞與共享否定關鍵字庫',
    weight: 18,
    threshold: '已排除求職、免費、教學、競品無關字詞',
    plainImpact: '減少預算耗在不會購買的無關搜尋流量上。',
    fixGuide: '每週匯出 Search Terms 報告，將高花費 0 轉換字詞加入帳戶級否定清單。',
  },
  {
    id: 'gads_assets_copy',
    group: 'google_ads',
    dimension: '廣告資產與文案',
    label: 'RSA 標題多樣性與附加資訊（Sitelink / Callout）完整度',
    weight: 14,
    threshold: '每個群組至少 2 組差異切角且附加資訊齊全',
    plainImpact: '完整附加資訊可提升搜尋版面佔比與點擊率。',
    fixGuide: '補齊網站連結、摘要與來電資訊，並確認文案未觸犯台灣法規禁語。',
  },
  {
    id: 'gads_landing_page',
    group: 'google_ads',
    dimension: '著陸頁體驗',
    label: '手機版載入速度與首屏承諾一致性',
    weight: 14,
    threshold: '手機首屏 5 秒內看懂賣什麼，CTA 按鈕高度 ≥ 44px',
    plainImpact: '廣告與落地頁說法不一致會直接推高跳出率與每次獲客成本。',
    fixGuide: '用手機實測廣告落地頁，確認表單／LINE 按鈕不需縮放即可點擊。',
  },
  {
    id: 'gads_budget_control',
    group: 'google_ads',
    dimension: '預算控管',
    label: '日預算上限、地區鎖定（Presence Only）與 PAUSED 保護',
    weight: 14,
    threshold: '地點選項為「目前位於指定區域」，無未經核准自動放量',
    plainImpact: '防堵非目標地區流量與自動化建議誤開造成的預算外洩。',
    fixGuide: '檢查地點進階設定並關閉不需要的自動套用建議（Auto-apply recommendations）。',
  },
] as const;

export const META_ADS_AUDIT_DEFINITIONS: readonly AuditCheckDefinition[] = [
  {
    id: 'meta_pixel_capi',
    group: 'meta_ads',
    dimension: '像素 / CAPI 與 EMQ',
    label: 'Pixel + CAPI 雙軌部署、EMQ ≥ 8 與 event_id 去重',
    weight: 25,
    threshold: '主要事件無重複計數警告，EMQ ≥ 8.0',
    plainImpact: '決定 Meta 能否精準找到真正會留單與成交的相似客群。',
    fixGuide: '確認伺服器事件正常送達且過去 7 天診斷分頁無重大異常。',
  },
  {
    id: 'meta_consolidation',
    group: 'meta_ads',
    dimension: '活動整併與學習期',
    label: '減少重疊受眾、維持單組足夠轉換量脫離學習期',
    weight: 20,
    threshold: '避免多個廣告組合同時競價同一批受眾',
    plainImpact: '活動過度分散會拉高 CPM 且反覆卡在學習期限制。',
    fixGuide: '合併預算相近且目標相同的組合，並避免單週內大幅度頻繁改價。',
  },
  {
    id: 'meta_andromeda',
    group: 'meta_ads',
    dimension: 'Andromeda 素材多樣性',
    label: '每組至少 3 種結構差異切角（痛點／反常識／情境見證）',
    weight: 20,
    threshold: '素材相似度不高於 60%，涵蓋不同鉤子與視覺節奏',
    plainImpact: '降低 Andromeda 檢索限流與受眾重複疲乏風險。',
    fixGuide: '從「2. 廣告彈藥庫」產出 3 組差異切角並以 utm_content 區分追蹤。',
  },
  {
    id: 'meta_frequency',
    group: 'meta_ads',
    dimension: '受眾頻率與疲乏',
    label: '監控開發客頻率（≤ 5.0）與 CTR 下滑趨勢',
    weight: 18,
    threshold: '開發客頻率 > 5.0 或 CTR 下滑 > 20% 即備妥新素材',
    plainImpact: '同批受眾反覆看到舊素材會導致點擊成本攀升與客訴負評。',
    fixGuide: '每兩週匯入 Meta CSV 快照，依系統「疑似素材疲乏」標記輪換切角。',
  },
  {
    id: 'meta_attribution_budget',
    group: 'meta_ads',
    dimension: '歸因與預算安全',
    label: '統一歸因視窗與預設 PAUSED 人工核准上線',
    weight: 17,
    threshold: '新活動建立預設 PAUSED，歸因視窗與成交週期一致',
    plainImpact: '防止高花費誤啟動，並確保跨期比較口徑一致。',
    fixGuide: '檢查活動層級歸因設定與帳單花費上限告警是否已開啟。',
  },
] as const;

export interface AuditScoreSummary {
  verifiedScore: number | null;
  coveragePct: number;
  evaluatedWeight: number;
  totalWeight: number;
  earnedWeight: number;
  passCount: number;
  warnCount: number;
  failCount: number;
  unverifiedCount: number;
}

const STATUS_FACTOR: Record<Exclude<AuditCheckStatus, 'unverified'>, number> = {
  pass: 1.0,
  warn: 0.5,
  fail: 0.0,
};

export function computeAuditScore(
  definitions: readonly AuditCheckDefinition[],
  checks?: AuditChecksMap | null,
): AuditScoreSummary {
  const safeChecks = checks ?? {};
  let totalWeight = 0;
  let evaluatedWeight = 0;
  let earnedWeight = 0;
  let passCount = 0;
  let warnCount = 0;
  let failCount = 0;
  let unverifiedCount = 0;

  for (const def of definitions) {
    const w = Math.max(0, def.weight);
    totalWeight += w;
    const rec = safeChecks[def.id];
    const status: AuditCheckStatus = rec?.status ?? 'unverified';

    if (status === 'unverified') {
      unverifiedCount += 1;
      continue;
    }

    evaluatedWeight += w;
    earnedWeight += w * STATUS_FACTOR[status];
    if (status === 'pass') passCount += 1;
    else if (status === 'warn') warnCount += 1;
    else if (status === 'fail') failCount += 1;
  }

  const coveragePct =
    totalWeight > 0 ? Math.round((evaluatedWeight / totalWeight) * 100) : 0;
  const verifiedScore =
    evaluatedWeight === 0 || coveragePct < 50
      ? null
      : Math.round((earnedWeight / evaluatedWeight) * 100);

  return {
    verifiedScore,
    coveragePct,
    evaluatedWeight,
    totalWeight,
    earnedWeight,
    passCount,
    warnCount,
    failCount,
    unverifiedCount,
  };
}

export interface AuditValidationResult {
  ok: boolean;
  error?: string;
}

export function validateAuditCheckUpdate(
  status: AuditCheckStatus,
  evidenceNote: string,
): AuditValidationResult {
  if (status === 'unverified') {
    return { ok: true };
  }
  const trimmed = evidenceNote.trim();
  if (trimmed.length < 4) {
    return {
      ok: false,
      error:
        '無法儲存狀態，切換為「通過／警告／失敗」必須填寫至少 4 個字的查核依據與日期，請補齊後再儲存。',
    };
  }
  return { ok: true };
}

export interface SystemAutoCheckItem {
  id: string;
  label: string;
  status: AuditCheckStatus;
  detail: string;
}

export function computeSystemAutoChecks(params: {
  tenant: Tenant;
  forbiddenWords: string[];
  leads: LeadItem[];
  adSnapshots: AdPerformanceSnapshot[];
  nowMs?: number;
}): SystemAutoCheckItem[] {
  const { tenant, forbiddenWords, leads, adSnapshots, nowMs = Date.now() } = params;
  const ue = computeUnitEconomics(tenant.unitEconomics);
  const latestCsv = adSnapshots[0] ?? null;
  const overdue48h = evaluateOverdue48hLeads(leads, nowMs);

  const utmLeadsCount = leads.filter((l) => {
    const rec = l as unknown as Record<string, unknown>;
    return Boolean(rec.utmSource || rec.utm_source || rec.utmCampaign || rec.utm_campaign);
  }).length;
  const consentLeadsCount = leads.filter((l) => {
    const rec = l as unknown as Record<string, unknown>;
    return Boolean(rec.consentMarketing || rec.consent_marketing || l.pdpaArticle8ConsentAt);
  }).length;

  return [
    {
      id: 'sys_unit_economics',
      label: '單位經濟參數是否已設定',
      status: ue.configured ? 'pass' : 'fail',
      detail: ue.configured
        ? `已設定客單價與毛利率（保本 ROAS ${ue.breakEvenRoas}x）`
        : '平均客單價為 0 或毛利率未設，尚無法計算保本門檻',
    },
    {
      id: 'sys_forbidden_words',
      label: '禁語黑名單是否非空',
      status: forbiddenWords.length > 0 ? 'pass' : 'fail',
      detail:
        forbiddenWords.length > 0
          ? `已掛載 ${forbiddenWords.length} 組禁用詞`
          : '禁語黑名單為空，請至「0. 企業大腦」補齊',
    },
    {
      id: 'sys_csv_hygiene',
      label: '最近一次 CSV 快照衛生狀態',
      status: !latestCsv
        ? 'unverified'
        : latestCsv.resultTypeNote === 'mixed_warning' ||
            latestCsv.summaryMetrics.hasMixedResultTypes
          ? 'warn'
          : 'pass',
      detail: !latestCsv
        ? '尚未匯入任何廣告 CSV 快照'
        : latestCsv.resultTypeNote === 'mixed_warning'
          ? `最近快照含混用非成交目標（已排除 ${latestCsv.excludedRowsCount} 髒列）`
          : `通過安檢（排除 ${latestCsv.excludedRowsCount} 髒列，${latestCsv.platform.toUpperCase()}）`,
    },
    {
      id: 'sys_overdue_48h',
      label: '48 小時內未處理之洽談中潛客',
      status: overdue48h.length === 0 ? 'pass' : overdue48h.length <= 2 ? 'warn' : 'fail',
      detail:
        overdue48h.length === 0
          ? '目前無逾時 48h 未跟進潛客'
          : `尚有 ${overdue48h.length} 筆洽談中潛客逾時 48h 未處理`,
    },
    {
      id: 'sys_utm_consent',
      label: '名單含 UTM 與行銷同意比例（Phase 5 就緒度）',
      status:
        leads.length === 0
          ? 'unverified'
          : utmLeadsCount > 0 && consentLeadsCount > 0
            ? 'pass'
            : 'warn',
      detail:
        leads.length === 0
          ? '目前 0/0 筆名單，尚未接入外部表單'
          : `UTM 來源 ${utmLeadsCount}/${leads.length} 筆｜同意紀錄 ${consentLeadsCount}/${leads.length} 筆（尚未接入外部表單時 UTM 預設為 0）`,
    },
  ];
}

export interface PreFlightLightItem {
  id: string;
  label: string;
  status: AuditCheckStatus;
  summary: string;
}

export function computePreFlightGate(params: {
  tenant: Tenant;
  forbiddenWords: string[];
  leads: LeadItem[];
  adCampaigns: AdCampaignItem[];
  nowMs?: number;
}): PreFlightLightItem[] {
  const { tenant, forbiddenWords, leads, adCampaigns, nowMs = Date.now() } = params;
  const trackingScore = computeAuditScore(TRACKING_AUDIT_DEFINITIONS, tenant.auditChecks);
  const ue = computeUnitEconomics(tenant.unitEconomics);
  const overdue48h = evaluateOverdue48hLeads(leads, nowMs);

  const trackingStatus: AuditCheckStatus =
    trackingScore.coveragePct < 50
      ? 'unverified'
      : trackingScore.failCount > 0
        ? 'fail'
        : trackingScore.warnCount > 0
          ? 'warn'
          : 'pass';

  const complianceStatus: AuditCheckStatus =
    forbiddenWords.length === 0
      ? 'fail'
      : tenant.complianceLevel === 'high-risk' && forbiddenWords.length < 6
        ? 'warn'
        : 'pass';

  return [
    {
      id: 'pf_tracking',
      label: '追蹤與同意',
      status: trackingStatus,
      summary:
        trackingScore.verifiedScore === null
          ? `覆蓋率 ${trackingScore.coveragePct}%（待檢測）`
          : `達標 ${trackingScore.verifiedScore} 分（覆蓋 ${trackingScore.coveragePct}%）`,
    },
    {
      id: 'pf_compliance',
      label: '禁語與合規',
      status: complianceStatus,
      summary:
        forbiddenWords.length === 0
          ? '黑名單為空'
          : `${tenant.complianceLevel === 'high-risk' ? '高風險硬鎖' : '一般合規'} · ${forbiddenWords.length} 詞`,
    },
    {
      id: 'pf_unit_econ',
      label: '單位經濟',
      status: ue.configured ? 'pass' : 'fail',
      summary: ue.configured ? `保本 ROAS ${ue.breakEvenRoas}x` : '尚未設定客單價',
    },
    {
      id: 'pf_creatives',
      label: '素材三切角',
      status:
        adCampaigns.length >= 3 ? 'pass' : adCampaigns.length > 0 ? 'warn' : 'unverified',
      summary:
        adCampaigns.length >= 3
          ? `已收藏 ${adCampaigns.length} 則`
          : adCampaigns.length > 0
            ? `已收藏 ${adCampaigns.length}/3 則`
            : '尚未收藏切角',
    },
    {
      id: 'pf_sla',
      label: '交接 SLA',
      status: overdue48h.length === 0 ? 'pass' : 'fail',
      summary: overdue48h.length === 0 ? '無 48h 逾時' : `逾時 ${overdue48h.length} 筆`,
    },
  ];
}

export function getStatusLabelZh(status: AuditCheckStatus): string {
  switch (status) {
    case 'pass':
      return '通過';
    case 'warn':
      return '警告';
    case 'fail':
      return '失敗';
    default:
      return '待檢測';
  }
}

export function getStatusDotColor(status: AuditCheckStatus): string {
  switch (status) {
    case 'pass':
      return '#16A34A';
    case 'warn':
      return '#D97706';
    case 'fail':
      return '#DC2626';
    default:
      return '#71717A';
  }
}
