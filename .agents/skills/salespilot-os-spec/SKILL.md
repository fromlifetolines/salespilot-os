---
name: salespilot-os-spec
description: Core architectural constitution for SalesPilot OS covering the 4 commercial pillars, multi-tenant Supabase schema, Taiwan advertising compliance guardrails, zero-secret frontend boundaries, and Make.com + Supabase role separation.
metadata:
  internal: true
---

# SalesPilot OS — 專案防走偏架構憲法

本文件為 SalesPilot OS 最高開發準則，對齊根目錄總藍圖審核報告 `salespilot_os.md`（對齊基準：commit `5b4e0cc`）。任何新功能、重構或自動化擴充均須嚴格遵守以下原則。

## 1. 商業初衷與「真實數據憲法」（最高鐵律）
- **核心目標**：取代業務與行銷上游 70% 重複苦工（研究、寫稿、分流、紀錄與預警），讓人類專注關係建立與高單價談判；並將專業廣告操盤紀律（合規、多樣性、追蹤歸因、停損紅線、保本 ROAS/CPA）系統化、透明化。
- **數據誠信三條紅線**：
  1. **禁止混用假數據**：`LIVE 真實營運` 模式下有 1 筆顯示 1 筆、0 筆就誠實顯示 0 筆與引導狀態，嚴禁灌水。
  2. **推算公式透明化**：例如「預估省下工時」必須寫明計算基準（每則人工處理分鐘數），讓老闆可自行驗算。
  3. **標註資料來源與新鮮度**：每張戰報卡須區分「Supabase 自動統計真實紀錄」與「手動輸入／CSV 試算」，並顯示最後同步時間；PDF 匯出頁尾附真實筆數、統計區間與公式。
- **財務安全鐵律**：所有花錢與暫停動作預設 `PAUSED`，未經人類批准絕不自動調整廣告預算或直接暫停後台活動。
- **Phase 4 雙軌帳本與欄位所有權硬性契約**：
  1. `leads` 表的 `deal_*` 欄位（`deal_status`、`deal_value`、`deal_currency`、`lost_reason`、`deal_closed_at`、`deal_updated_at`）與 `snooze_until` 由**網頁人工操作擁有**；Make #1 後續任何 UPSERT **禁止覆蓋**上述欄位。
  2. 戰報必須明確區分「**平台歸因帳（CSV 快照）**」與「**CRM 實收帳（`leads` 標記 `won`）**」，嚴禁直接相加成為雙倍營收。
  3. 原始 CSV 僅於瀏覽器端解析清洗，不保存原始檔與任何個資至雲端；`ad_performance_snapshots` 採 append-only 歷史快照並以 `(tenant_key, file_hash)` 阻擋重複上傳。
- **波次 1 專業防彈層硬性契約**：
  1. 任何健康分數或追蹤體檢，無法自動讀取的外部平台項目預設一律為 `unverified（待檢測）`，禁止預設綠燈給分。
  2. 採「檢核覆蓋率」把關：已核對權重佔比 `< 50%` 時，總分欄位必須回傳 `null` 並顯示「覆蓋率不足，暫不計總分」。
  3. Make #1 後續任何 UPSERT 亦**禁止覆蓋** `tenants.industry_key` 與 `tenants.audit_checks`。
  4. `audit_snapshots` 採 append-only 稽核設計，僅開放 `authenticated` 且具租戶存取權帳號執行 `SELECT` / `INSERT`。
- **波次 2 品牌套件、對外交付與 SEO 誠實契約**：
  1. `tenants.brand_kit`、`tenants.seo_profile` 與獨立表 `tenant_brand_assets` 由**網頁端擁有**；Make #1 後續任何 UPSERT **禁止覆蓋**，且 Make #1 查詢 `tenants` 時應只取必要欄位，勿對大欄位做無上限掃描。
  2. **雙極質感契約**：客戶 `brand_kit` 色票與字體僅套用於「對外交付物」（樣張預覽、A4 HTML/PDF 月報），**嚴禁污染後台單色秩序**。
  3. **SEO 與法務誠實契約**：未設定正式自訂 `VITE_SITE_URL`（或仍含 `github.io` / `localhost` / `127.0.0.1`）前，所有 `/lp/` 公開頁一律輸出 `noindex, nofollow`、`robots.txt` 輸出 `Disallow: /`，且不產生含假網址的 `sitemap.xml`；隱私權與服務條款頁保留明確「範本草稿」警示；嚴禁將 `VITE_ADMIN_EMAILS` 寫入任何公開靜態 HTML。
- **波次 3 培育藍圖、內部武器隔離與截圖零上傳契約**：
  1. **內部武器隔離契約**：`Sales Kit 武器庫`（含 6 大異議應答卡、One-Pager 與 11 頁提案簡報）、`真實截圖裝框器` 與其操作手冊章節，僅限 `代理商管理中心` 管理員可見，**嚴禁暴露於一般客戶租戶畫面或 DEMO 訪客模式**。
  2. **截圖隱私零上傳契約**：`真實截圖裝框器` 全程於瀏覽器記憶體與 `<canvas>` 處理並直接下載，嚴禁寫入 Supabase、`localStorage` 或任何外部服務。
  3. **培育藍圖誠實邊界契約**：尚未接通 Email／LINE 排程寄送前，所有培育序列須明確標註「劇本藍圖與 SOP 規劃（尚未自動寄送）」。
  4. `public.tenant_lifecycle_configs` 由網頁端擁有；Make #1 後續任何操作**禁止覆蓋或依賴此表**。
  5. **零醫美 Fallback 契約**：LIVE 模式讀取 `company_brain` 時，若 `pricing_rules`、`positioning`、`summary`、`tone` 為空，資料層一律回傳空字串 `''`，嚴禁套用 DEMO 範例租戶字串；提示語僅限 UI `placeholder` 顯示。
- **波次 4 追蹤公開識別碼與健檢誠實契約**：
  1. **公開識別碼與密鑰分離契約**：前端與 `public.tenant_tracking_configs` **嚴禁儲存** Meta CAPI Access Token、Google Ads Developer Token、OAuth Refresh Token 或 App Secret（未來接通 API 一律由 Make.com / Edge Function Secrets 持有）。
  2. **追蹤狀態誠實邊界契約**：未接通真實平台 API 前，禁止自動將 EMQ、去重率或回傳延遲顯示為綠色已達標假數字；預設一律為 `pending`（待實測），手動切為 `passed` 或 `failed` 時必須附註量測值／查核備註與查核日期。
  3. `public.tenant_tracking_configs` 由網頁端擁有；Make #1 後續任何操作**禁止覆蓋或依賴此表**。
- **波次 5 公開門面隔離、誠實與雙重索引開關契約**：
  1. **公開門面隔離與誠實契約**：`/lp/` 禁止露出代理商內部武器名稱（`Sales Kit`、`異議應答卡`、`真實截圖裝框器`）或管理員信箱；無真實公開數字價格前禁止輸出假 `Offer.price`（包含 `0`）；禁止虛構 `aggregateRating`、評價或未經確認的業績數據。
  2. **雙重索引開關契約**：僅當 `LP_INDEXABLE === 'true'` **且** `VITE_SITE_URL` 通過嚴格正式網域驗證（HTTPS、無帳密/query/hash、非 `github.io`/`pages.dev`/`localhost`/IP/`example.com`/`.local`）時，才允許輸出 `index, follow`、`sitemap.xml` 與放行版 `robots.txt`；其餘所有情況一律安全降級為 `noindex, nofollow` 與 `Disallow: /`。
  3. **信箱碰撞防呆**：`VITE_PUBLIC_CONTACT_EMAIL` 與 `VITE_ADMIN_EMAILS` 相撞且未設 `ALLOW_SHARED_CONTACT_EMAIL=true` 時，拒絕輸出該信箱至公開 HTML。

## 2. 既定技術分工（不可任意推翻）
- **前端介面（GitHub Pages 靜態 SPA）**：React + TypeScript + Vite + Tailwind CSS v3.4，採 Hash 路由（`#/brain`、`#/command`、`#/ads`、`#/reports`、`#/admin`）。
- **資料與門禁核心（Supabase）**：負責多租戶資料表、Supabase Auth 登入驗證（不開放自助註冊）與 Row-Level Security（RLS）跨租戶隔離。
- **外部執行引擎（Make.com ＋ Supabase Edge Function 分工）**：Make.com 免費版 2 條流程專責 LINE #1（進線入庫）與 LINE #2（核准發送）；廣告彈藥庫 AI 生成由 Supabase Edge Function（`generate-ad-copy`）安全代理呼叫 Gemini（`gemini-3.5-flash-lite`），不佔用 Make.com 流程上限。
- **雙模式門禁（Option C）**：
  - 未登入訪客預設強制進入 `DEMO 展示模式`（本機 `MockAdapter`，不發出任何真實資料庫請求）。
  - 僅授權帳號透過 Supabase Auth 登入後解鎖 `LIVE 真實營運`。
  - 僅符合 `VITE_ADMIN_EMAILS` 的管理員帳號可進入 `代理商管理中心`。

## 3. 四大商業支柱現況與功能邊界（審核總體完成度約 70%）
1. **支柱 0｜企業大腦（`0. 企業大腦`）**（約 85%）：管理定位、報價原則、禁語黑名單與 `routing_config`。缺口：競品對照與核心賣點（USP）結構化欄位、投廣前追蹤健檢清單（Meta Pixel / CAPI、Google gtag / Enhanced Conversions）。
2. **支柱 1｜省錢分流與自動篩客（`1. 業務指揮台`）**（約 70%）：高／中／一般意圖雷達、禁語紅字警示、手機單手批准觸發 Make #2。缺口：**Make #1 尚未升級 0 元 Reply API 秒回分流**；缺少 3 段成交狀態回寫（`洽談中 → 已預約/報價 → 已成交（填入真實金額）/ 未成交`）與 48h 未成交自動追單提醒。
3. **支柱 2｜主動拉客（`2. 廣告彈藥庫`）**（約 65%）：已上線 Edge Function `generate-ad-copy` 產出 Andromeda 反重複 3 切角並存入 `ad_campaigns`。缺口：投放後真實成效回饋（不知道哪個切角真有效）、LINE 成交痛點反哺廣告、短影音腳本與素材規範。
4. **支柱 3｜真實戰報（`3. 真實戰報`）**（約 60%）：LIVE 模式直讀 Supabase、免 API ROAS／保本 CPA／MER 診斷器與 HTML/PDF 匯出。缺口：花費／點擊／轉換仍靠手動輸入，尚未支援 Meta/Google Ads CSV 真實報表上傳與 Kill Decision 停損紅綠燈。
5. **支柱 4｜多客戶量產（`代理商管理中心`）**（約 85%）：`tenant_members` RLS 隔離、多客戶切換與 3 分鐘新增客戶精靈。缺口：客戶健康度預警（如 14 天未登入或進線驟降）。

## 4. 多租戶資料庫 Schema（Supabase）
- `tenants`：`id`、`tenant_key`（唯一隔離鍵，具 `UNIQUE` / `PK` 約束）、`name`、`industry`、`industry_key`、`compliance_level`、`company_brain` (jsonb)、`routing_config` (jsonb)、`unit_economics` (jsonb)、`audit_checks` (jsonb)、`brand_kit` (jsonb)、`seo_profile` (jsonb)、`line_channel_status`、`kill_switch`、`created_at`。
- `tenant_brand_assets`：`tenant_key`（外鍵參照 `tenants`，`ON DELETE CASCADE`）、`asset_type`（`'logo'`）、`mime_type`（`'image/png' | 'image/webp' | 'image/jpeg'`）、`data_url`（`<= 180000` 字元）、`updated_at`（複合主鍵 `(tenant_key, asset_type)`；隔離 Logo 防止 `tenants` 列肥大）。
- `audit_snapshots`：`id`、`tenant_key`、`audit_type`（`'tracking' | 'google_ads' | 'meta_ads' | 'combined'`）、`verified_score`、`coverage_pct`、`pass_count`、`warn_count`、`fail_count`、`unverified_count`、`payload` (jsonb)、`created_by`、`created_at`（Append-only）。
- `tenant_members`：`id`、`user_id`（參照 `auth.users`）、`tenant_key`、`role`（`'owner' | 'admin'`）、`created_at`。
- `leads`：`id`、`tenant_key`、`line_user_id`、`name`、`email`、`last_message`、`intent_level`、`pdpa_consent_at`、`deal_status`、`deal_value`、`deal_currency`、`lost_reason`、`deal_closed_at`、`deal_updated_at`、`last_customer_message_at`、`snooze_until`、Phase 5 歸因預留欄位（`utm_*`、`gclid`、`fbclid`、`event_id`、`consent_marketing`）、`created_at`。
- `approval_tasks`：`id`、`tenant_key`、`line_user_id`、`reply_token`、`channel`、`customer_message`、`ai_draft`、`status`、`sent_at`、`created_at`。
- `ad_campaigns`：`id`、`tenant_key`、`platform`、`goal`、`angle`、`headline`、`body`、`cta`、`utm_content`、`status`、`created_at`。
- `ad_performance_snapshots`：`id`、`tenant_key`、`platform`、`report_name`、`date_start`、`date_end`、`currency`、`file_hash`、`result_type_note`、`summary_metrics` (jsonb)、`excluded_rows_count`、`excluded_reasons` (jsonb)、`imported_by`、`created_at`（Append-only、`UNIQUE (tenant_key, file_hash)`）。

## 5. 分階段執行路線圖（P1 → P2/Phase 4 → P3/Phase 5）
- **P1（資安封口 ＋ 省錢引擎就位）**：
  1. 輪換早期曾暴露的舊 Supabase `service_role` 私鑰與 LINE Token（以及 `sbp_` Token）。
  2. 升級 Make #1 v2（一般問答走 0 元 Reply API 秒回，高意圖／報價／禁語攔截進人工審批）。
  3. 約 3 位種子老闆進行現場 Demo 驗證。
- **P2（Phase 4・100% 真實數據閉環）**：
  1. `1. 業務指揮台`：新增 3 段成交狀態與「真實成交金額回寫」＋ 48 小時未回覆防漏接提醒。
  2. `3. 真實戰報`：新增 **Meta / Google Ads 真實報表 CSV 一鍵上傳解析 ＋ Kill Decision 停損紅綠燈**（`CPA > 3x 目標` 且滿 7 天/20 點擊亮紅燈、花費達門檻 0 轉換亮紅燈、`CTR < 基準 50%` 且曝光滿 1,000 判素材疲勞導向廣告彈藥庫）。
  3. `0. 企業大腦`：新增「投廣前追蹤健檢清單（Tracking Pre-flight Check）」與競品／USP 欄位。
  4. 數據呈現細節：每張戰報卡底部加上「數據來源與最後同步時間」；PDF 頁尾印出零造假透明度資訊。
- **P3（Phase 5・收到 3 家付費客戶後）**：
  1. Meta / Google 官方唯讀 API 每日自動拉取（所有花錢動作維持 `PAUSED`）。
  2. 離線轉換回傳（CAPI / OCI）讓真實成交名單反哺演算法。
  3. 落地頁一致性檢查與 SEO/GEO 模組（FAQ、`llms.txt`、比較表）。

## 6. 台灣廣告合規與去 AI 味原則
- 內建台灣《醫療法》《食安法》《藥事法》《金融法》《公平交易法》高危禁語字典。
- 預設禁語黑名單包含：`絕對`、`保證`、`100%`、`省超多`、`全台第一`，並依產業別（醫美／保健／金融）自動升級為硬鎖攔截。
- 禁止空泛 AI 翻譯腔與浮誇行銷詞，錯誤提示一律採「`[發生什麼] + [原因] + [怎麼處理]`」白話句型，禁止驚嘆號與輕浮用語。

## 7. 金鑰零外洩紅線
- 公開前端與 `dist/` 打包產物**嚴禁**出現任何 `service_role`、`sb_secret_`、Gemini API Key（`AIza...`）、LINE Channel Access Token 或 Make API Token。
- 所有私密金鑰僅存於 Make.com 情境模組、Supabase Secrets 與本機被 `.gitignore` 排除的 `.env.local`。
- 每次提交前必須掃描 `src/`、`dist/` 與暫存差異確認零金鑰與零 `TODO`。
