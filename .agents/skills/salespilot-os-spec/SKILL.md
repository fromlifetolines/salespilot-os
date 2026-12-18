---
name: salespilot-os-spec
description: Core architectural constitution for SalesPilot OS covering the 4 commercial pillars, multi-tenant Supabase schema, Taiwan advertising compliance guardrails, zero-secret frontend boundaries, and Make.com + Supabase role separation.
metadata:
  internal: true
---

# SalesPilot OS — 專案防走偏架構憲法

本文件為 SalesPilot OS 唯一最高開發準則。任何新功能、重構或自動化擴充均必須嚴格對齊以下五大紅線。

## 1. 既定技術分工（不可任意推翻）
- **前端介面（GitHub Pages 靜態 SPA）**：React + TypeScript + Vite + Tailwind CSS v3.4，採 Hash 路由（`#/brain`、`#/command`、`#/ads`、`#/reports`、`#/admin`）。
- **資料與門禁核心（Supabase）**：負責多租戶資料表、Supabase Auth 登入驗證（不開放自助註冊）與 Row-Level Security（RLS）跨租戶隔離。
- **外部執行引擎（Make.com ＋ Supabase Edge Function 分工）**：Make.com 免費版 2 條流程專責 LINE #1（進線入庫）與 LINE #2（核准發送）；廣告彈藥庫 AI 生成則由 Supabase Edge Function（`generate-ad-copy`）安全代理呼叫 Gemini，避免佔用 Make.com 流程上限。
- **雙模式門禁（Option C）**：
  - 未登入訪客預設強制進入 `DEMO 展示模式`（本機 `MockAdapter`，不發出任何真實資料庫請求）。
  - 僅授權帳號透過 Supabase Auth 登入後解鎖 `LIVE 真實營運`。
  - 僅符合 `VITE_ADMIN_EMAILS` 的管理員帳號可進入 `代理商管理中心`。

## 2. 四大商業支柱（功能收斂邊界）
1. **支柱 1｜主動拉客（2. 廣告彈藥庫）**：讀取當前租戶企業大腦與禁語黑名單，遵循 2026 Meta Andromeda 反重複原則產出 3 組結構差異化切角（痛點直擊型／反常識破框型／情境見證型），支援透過 `VITE_MAKE_AD_GEN_WEBHOOK_URL` 代理呼叫 Gemini 並保存至 `ad_campaigns`。
2. **支柱 2｜省錢分流與自動篩客（0. 企業大腦 ＋ 1. 業務指揮台）**：於 `tenants.routing_config` 控制 0 元 LINE Reply API 秒回規則與強制進人工審批的紅線條件；指揮台自動分級潛客意圖（高意圖／中意圖／一般詢問）並即時掃描禁語黑名單。
3. **支柱 3｜真實戰報（3. 真實戰報）**：LIVE 模式下嚴禁混入任何假數據，所有進線數、核准數、待處理數、高意圖數、平均回應時間與核准率一律直接由 Supabase `approval_tasks` 與 `leads` 計算，並附免 API ROAS／保本 CPA／MER 診斷器與月報匯出。
4. **支柱 4｜多客戶量產（代理商管理中心）**：透過 `tenant_members` 達成跨客戶 RLS 隔離，提供多客戶切換與「3 分鐘新增客戶精靈」及 Make.com 集中式前綴命名變數設定卡。

## 3. 多租戶資料庫 Schema（Supabase）
- `tenants`：`id`、`tenant_key`（唯一隔離鍵）、`name`、`industry`、`compliance_level`、`company_brain` (jsonb)、`routing_config` (jsonb)、`line_channel_status`、`kill_switch`、`created_at`。
- `tenant_members`：`id`、`user_id`（參照 `auth.users`）、`tenant_key`、`role`（`'owner' | 'admin'`）、`created_at`。
- `leads`：`id`、`tenant_key`、`line_user_id`、`name`、`email`、`last_message`、`intent_level`、`pdpa_consent_at`、`created_at`。
- `approval_tasks`：`id`、`tenant_key`、`line_user_id`、`reply_token`、`channel`、`customer_message`、`ai_draft`、`status`、`sent_at`、`created_at`。
- `ad_campaigns`：`id`、`tenant_key`、`platform`、`goal`、`angle`、`headline`、`body`、`cta`、`status`、`created_at`。

## 4. 台灣廣告合規與去 AI 味原則
- 嚴格內建台灣《醫療法》《食安法》《藥事法》《金融法》《公平交易法》高危禁語字典。
- 預設禁語黑名單包含：`絕對`、`保證`、`100%`、`省超多`、`全台第一`，並依產業別（醫美／保健／金融）自動升級為硬鎖攔截。
- 禁止空泛 AI 翻譯腔與浮誇行銷詞，錯誤提示一律採「`[發生什麼] + [原因] + [怎麼處理]`」白話句型，禁止驚嘆號與輕浮用語。

## 5. 金鑰零外洩紅線
- 公開前端與 `dist/` 打包產物**嚴禁**出現任何 `service_role`、`sb_secret_`、Gemini API Key（`AIza...`）、LINE Channel Access Token 或 Make API Token。
- 所有私密金鑰僅存於 Make.com 情境模組與本機被 `.gitignore` 排除的 `.env.local`。
- 每次提交前必須掃描 `src/`、`dist/` 與暫存差異確認零金鑰與零 `TODO`。
