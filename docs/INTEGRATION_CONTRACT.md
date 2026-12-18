# SalesPilot OS — Phase 2 系統串接契約（Frontend ↔ Supabase ↔ Make.com）

本文件鎖定 **GitHub Pages 前端 + Supabase 多租戶資料庫 + Make.com 執行引擎** 之欄位規格、錯誤碼、金鑰權限邊界與 RLS 安全 SQL，供後續新增租戶或擴充 IG／FB／Email 頻道直接複製套用。

---

## 1. 端對端資料流架構

```text
[客戶 LINE 訊息]
   │  LINE Messaging API Webhook
   ▼
[Make.com Scenario #1 (ID: 7498723)]
   ├─ 1. Webhook 接收 event（replyToken, userId, text）
   ├─ 2. 查 Supabase tenants / company_brain
   ├─ 3. 呼叫 Gemini API（gemini-3.5-flash-lite）產出 ai_draft
   ├─ 4. JSON - Create JSON 嚴格跳脫換行與引號
   └─ 5. HTTP POST 寫入 Supabase approval_tasks（status = 'pending'）
   │
   ▼
[SalesPilot OS 前端（VITE_DATA_MODE=supabase）]
   ├─ 讀取 Supabase tenants & approval_tasks（僅用公開 anon / publishable key）
   ├─ 執行台灣 40 組法規禁語硬鎖掃描 + 老闆微調
   └─ 按下「批准送出」→ HTTP POST 呼叫 Make.com Scenario #2 Webhook
   │
   ▼
[Make.com Scenario #2 (ID: 7498731)]
   ├─ 1. Custom Webhook 接收核准 JSON
   ├─ 2. 優先呼叫 LINE Push API（POST /v2/bot/message/push，使用 line_user_id）
   │     ※ 說明：人工審批在進線之後，replyToken 通常已於 30–60 秒過期失效；
   │       因此 #2 必須走 Push API，或採「先 Reply、失敗自動 Fallback 走 Push」。
   ├─ 3. 開啟 Make HTTP 模組 `Evaluate all states as errors`（杜絕 4xx/5xx 假綠燈）
   └─ 4. Webhook Response 回傳 HTTP 200 JSON → 前端同步 PATCH approval_tasks.status = 'approved'
```

---

## 2. 資料表與 JSON 欄位契約

### 2.1 Supabase `approval_tasks` 必要欄位

| 欄位名稱 | 型別 | 說明 |
| --- | --- | --- |
| `id` | `uuid` / `text` (PK) | 任務唯一編號 |
| `tenant_key` | `text` | 多租戶隔離鍵（如 `demo_01`） |
| `line_user_id` | `text` | 客戶 LINE User ID（`U` 開頭 33 碼，供 Make #2 Push 使用） |
| `reply_token` | `text` (nullable) | LINE 進線一次性 Token（短時效，僅供即時回覆參考） |
| `customer_message` | `text` | 客戶原始來訊內容 |
| `ai_draft` | `text` | Gemini 產出之擬回覆草稿（經老闆微調後會同步更新） |
| `status` | `text` | `pending` \| `approved` \| `rejected` \| `handoff_human` |
| `created_at` | `timestamptz` | 建立時間 |

### 2.2 前端 → Make.com Scenario #2 Webhook Payload

**Endpoint**：`POST ${VITE_MAKE_APPROVE_WEBHOOK_URL}`  
**Headers**：`Content-Type: application/json`

```json
{
  "approval_task_id": "a1b2c3d4-...",
  "tenant_key": "demo_01",
  "line_user_id": "Uxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
  "reply_token": "",
  "approved_text": "王小姐您好，已為您確認週五 19:30 有專科醫師初診空檔...",
  "delivery_mode": "push_primary",
  "compliance_acknowledged": false,
  "approved_at": "2026-12-18T06:30:00.000Z"
}
```

### 2.3 Make.com Scenario #2 → LINE Push API Payload

**Endpoint**：`POST https://api.line.me/v2/bot/message/push`  
**Headers**：
- `Authorization: Bearer <LINE_CHANNEL_ACCESS_TOKEN>`（僅存於 Make.com，絕不放前端）
- `Content-Type: application/json`

```json
{
  "to": "{{1.line_user_id}}",
  "messages": [
    {
      "type": "text",
      "text": "{{1.approved_text}}"
    }
  ]
}
```

> **重要設定**：Make.com Scenario #2 的 HTTP 模組必須勾選 **`Evaluate all states as errors`**，確保 LINE API 回傳 400（Invalid reply token / Invalid userId）或 401（Token 錯誤）時明確報錯，不回傳假 200 綠燈。

---

## 3. Supabase 金鑰 Header 規則與錯誤碼對照

### Header 規則（避免 401 / 403 誤踩）

| 金鑰前綴 | 性質 | 放置位置 | Header 規則 |
| --- | --- | --- | --- |
| `sb_secret_...` | 伺服器最高權限（繞過 RLS） | **僅限 Make.com / 本機腳本** | **只放 `apikey` header**，不可塞入 `Authorization: Bearer` |
| `sb_publishable_...` | 前端公開金鑰（受 RLS 限制） | 前端 `.env.local` | **只放 `apikey` header** |
| `eyJ...`（舊版 JWT `anon`） | 前端公開金鑰（受 RLS 限制） | 前端 `.env.local` | `apikey` 與 `Authorization: Bearer` **兩者皆填** |
| `eyJ...`（舊版 `service_role`） | 伺服器最高權限 | **嚴禁放入前端** | `apikey` 與 `Authorization: Bearer` 兩者皆填 |

### 常見錯誤碼處置

| HTTP 狀態碼 | 常見原因 | 處置方式 |
| --- | --- | --- |
| `401 Unauthorized` | `sb_secret_` 被誤放進 `Authorization: Bearer` 或 Key 過期 | 依上表修正 Header |
| `403 Forbidden` / 空陣列 `[]` | Supabase RLS 已開啟但尚無允許 `anon` / 登入使用者的 Policy | 執行第 4 節 SQL 建立受控 RLS Policy |
| `400 Bad Request`（LINE API） | 審批時使用已過期的 `replyToken` 或未跳脫換行 | Make #2 改用 `POST /v2/bot/message/push` 並經 `JSON - Create JSON` 產生 Body |

---

## 4. Supabase RLS 安全檢核與正式登入型 SQL（Phase 2B）

### 雙模式門禁安全架構（Option C）
公開網址（`https://fromlifetolines.github.io/salespilot-os/`）採用 **DEMO / LIVE 雙模式門禁**：
- **未登入訪客（預設 `DEMO 展示模式`）**：強制使用本機 `MockAdapter`，不發出任何 Supabase 業務資料查詢。
- **已登入老闆（`LIVE 真實營運`）**：透過 Supabase Auth（Email + Password，關閉自助註冊）取得 JWT `access_token`，始由前端以 `authenticated` 身分讀寫 `tenants`、`leads`、`approval_tasks`。
- **Make.com Scenario #1 / #2**：於伺服器端使用 `service_role` / `sb_secret_` 繞過 RLS 寫入，不受前端登入門禁影響。

### 一鍵執行正式登入型 RLS SQL（取代 Phase 2A 免登入過渡規則）

```sql
-- 1. 確保三張核心資料表皆開啟 RLS
ALTER TABLE public.tenants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.approval_tasks ENABLE ROW LEVEL SECURITY;

-- 2. 移除所有舊版允許未登入 (anon) 讀寫的過渡 Policy
DROP POLICY IF EXISTS "demo01_read_tenants" ON public.tenants;
DROP POLICY IF EXISTS "demo01_read_leads" ON public.leads;
DROP POLICY IF EXISTS "demo01_read_tasks" ON public.approval_tasks;
DROP POLICY IF EXISTS "demo01_update_tasks" ON public.approval_tasks;

-- 3. 正式登入型 Policy：僅限已透過 Supabase Auth 登入的 authenticated 使用者存取 demo_01
DROP POLICY IF EXISTS "auth_demo01_select_tenants" ON public.tenants;
CREATE POLICY "auth_demo01_select_tenants"
  ON public.tenants FOR SELECT TO authenticated
  USING (tenant_key = 'demo_01');

DROP POLICY IF EXISTS "auth_demo01_update_tenants" ON public.tenants;
CREATE POLICY "auth_demo01_update_tenants"
  ON public.tenants FOR UPDATE TO authenticated
  USING (tenant_key = 'demo_01')
  WITH CHECK (tenant_key = 'demo_01');

DROP POLICY IF EXISTS "auth_demo01_select_leads" ON public.leads;
CREATE POLICY "auth_demo01_select_leads"
  ON public.leads FOR SELECT TO authenticated
  USING (tenant_key = 'demo_01');

DROP POLICY IF EXISTS "auth_demo01_update_leads" ON public.leads;
CREATE POLICY "auth_demo01_update_leads"
  ON public.leads FOR UPDATE TO authenticated
  USING (tenant_key = 'demo_01')
  WITH CHECK (tenant_key = 'demo_01');

DROP POLICY IF EXISTS "auth_demo01_select_tasks" ON public.approval_tasks;
CREATE POLICY "auth_demo01_select_tasks"
  ON public.approval_tasks FOR SELECT TO authenticated
  USING (tenant_key = 'demo_01');

DROP POLICY IF EXISTS "auth_demo01_update_tasks" ON public.approval_tasks;
CREATE POLICY "auth_demo01_update_tasks"
  ON public.approval_tasks FOR UPDATE TO authenticated
  USING (tenant_key = 'demo_01')
  WITH CHECK (tenant_key = 'demo_01');
```

### 4.1 `tenants.company_brain` JSONB 結構（供 Make #1 讀取約束 Gemini）

```json
{
  "positioning": "專為中小企業打造的 AI 虛擬行銷業務部，2分鐘內必回客、LINE 零元省費架構。",
  "summary": "服務介紹與差異化賣點",
  "pricing_rules": "公開參考報價範圍與必轉真人條件",
  "tone": "親切專業、直白說人話",
  "forbidden_words": ["絕對", "保證", "100%", "省超多", "全台第一"],
  "updated_at": "2026-12-18T07:20:00.000Z"
}
```
