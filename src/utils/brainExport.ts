import type { CompanyBrain, Tenant } from '../types/salespilot';
import { BUSINESS_TYPE_LABELS, COMPLIANCE_LEVEL_LABELS } from './format';

const GEO_CATEGORY_ZH = {
  informational: '資訊型',
  comparison: '比較型',
  recommendation: '推薦型',
  tutorial: '教學型',
  decision: '決策型',
} as const;

export function generateProductMarketingMarkdown(
  tenant: Tenant,
  brain: CompanyBrain,
): string {
  const productsSection = brain.coreProducts
    .map(
      (p, idx) =>
        `### ${idx + 1}. ${p.name}\n- **參考價格帶**：${p.priceRangeNtd}\n- **核心差異化**：${p.differentiation}\n- **可驗證實績**：\n${p.proofPoints.map((pt) => `  - ${pt}`).join('\n')}`,
    )
    .join('\n\n');

  const vocSection = brain.vocPainPoints
    .map(
      (v, idx) =>
        `${idx + 1}. **抗拒點**：${v.painPoint}\n   - 客戶原話：${v.customerQuote}\n   - 標準破冰話術：${v.standardObjectionHandler}`,
    )
    .join('\n');

  const geoSection = brain.geoProfile.promptScenarios
    .map(
      (q) =>
        `- **[${GEO_CATEGORY_ZH[q.category]}] ${q.query}**\n  - 首句直給答案：${q.targetDirectAnswer}`,
    )
    .join('\n');

  return `---
tenant_id: "${tenant.id}"
company_name: "${tenant.name}"
business_type: "${tenant.businessType}"
compliance_level: "${tenant.complianceLevel}"
readiness_score: ${brain.readinessScore}
updated_at: "${brain.lastUpdatedAt}"
---

# ${tenant.name} — 企業大腦核心知識檔 (.agents/product-marketing.md)

> 所有下游 AI 虛擬員工（A01–A05）執行進線初篩、LINE 0 元回覆、Email 培育與 GEO 產文前，強制載入本檔。

## 1. 公司定位與商業型態
- **產業別**：${tenant.industry}（${tenant.city}）
- **官網**：${tenant.website}
- **偵測商業型態**：${BUSINESS_TYPE_LABELS[tenant.businessType]} (\`${tenant.businessType}\`)
- **一句話定位**：${brain.positioning}
- **公司簡介**：${brain.summary}

## 2. 核心產品與差異化優勢
${productsSection || '- （尚未填寫核心產品）'}

## 3. 目標受眾（ICP）與 VOC 異議處理庫
- **決策者畫像**：${brain.icp.decisionMaker}
- **受眾特徵**：${brain.icp.profile}
- **預算區間**：${brain.icp.budgetRangeNtd}
- **成交週期**：${brain.icp.decisionCycle}
- **購買觸發點**：${brain.icp.buyingTriggers.join('、') || '尚無'}

### 常見抗拒與破冰話術
${vocSection || '- （尚未填寫 VOC 異議）'}

## 4. GEO 品牌實體中心與 5 大 AI 提問情境
- **品牌實體聲明**：${brain.geoProfile.brandEntityStatement}
- **權威訊號**：${brain.geoProfile.authoritySignals.join('；')}
- **主題群集**：${brain.geoProfile.topicClusters.join('、')}

### 5 大 AI 提問情境（Prompt Map）
${geoSection || '- （尚未建立 GEO 問句）'}

## 5. 品牌語氣、去 AI 味護欄與台灣合規規則
- **合規等級**：${COMPLIANCE_LEVEL_LABELS[tenant.complianceLevel]}
- **合規說明**：${tenant.complianceNote}
- **語氣指引**：${brain.brandVoice.tone}
- **禁用詞清單**：${brain.brandVoice.forbiddenWords.join('、') || '無'}

## 6. 業務報價與轉真人紅線
- **AI 可自動回答範圍**：${brain.quoteHandoffRedline.aiQuotableRange}
- **升級交接管道**：${brain.quoteHandoffRedline.escalationChannel}
- **強制轉真人紅線**：
${brain.quoteHandoffRedline.mustHandoffConditions.map((c) => `- ${c}`).join('\n')}
`;
}

export function generateBrandProfileJson(
  tenant: Tenant,
  brain: CompanyBrain,
): string {
  const payload = {
    schemaVersion: '1.0.0',
    exportedAt: new Date().toISOString(),
    tenant: {
      id: tenant.id,
      name: tenant.name,
      industry: tenant.industry,
      city: tenant.city,
      website: tenant.website,
      businessType: tenant.businessType,
      complianceLevel: tenant.complianceLevel,
      complianceNote: tenant.complianceNote,
      phase: tenant.phase,
    },
    companyBrain: brain,
  };
  return JSON.stringify(payload, null, 2);
}

export function triggerBlobDownload(
  filename: string,
  content: string,
  mimeType: string,
): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
