# SalesPilot OS — 波次 6A：Make #1 零停機選填歸因欄位對照表

> **零停機保證**：本波次新增於 `public.leads` 的欄位全部允許 `NULL`，且 Partial Unique Index 已排除 `NULL` 與空字串 `""`。**不修改現有 Make #1 亦可照常收單運作**，未來要接通廣告來源追蹤時再選填帶入即可。

## 1. 可選填欄位與 Make.com 空字串轉 `null` 寫法建議

請避免直接傳送 `""`（空字串），建議於 Make.com JSON 模組使用 `if(length(trim(x))>0; trim(x); null)` 轉換為 `null`：

| Supabase 欄位 (`public.leads`) | 型別與上限 | Make.com 建議映射公式 | 說明與隱私原則 |
| --- | --- | --- | --- |
| `utm_source` | `text` (`<= 500`) | `{{if(length(trim(1.utm_source))>0; lower(trim(1.utm_source)); null)}}` | 廣告／流量來源（建議小寫，如 `meta`、`google`、`line`） |
| `utm_medium` | `text` (`<= 500`) | `{{if(length(trim(1.utm_medium))>0; lower(trim(1.utm_medium)); null)}}` | 媒體類型（如 `paid_social`、`cpc`、`organic`） |
| `utm_campaign` | `text` (`<= 500`) | `{{if(length(trim(1.utm_campaign))>0; trim(1.utm_campaign); null)}}` | 活動識別名稱 |
| `utm_content` | `text` (`<= 500`) | `{{if(length(trim(1.utm_content))>0; trim(1.utm_content); null)}}` | 素材切角代號（可對齊廣告彈藥庫 `angle_a` / `b` / `c`） |
| `utm_term` | `text` (`<= 500`) | `{{if(length(trim(1.utm_term))>0; trim(1.utm_term); null)}}` | 搜尋關鍵字（選填） |
| `gclid` | `text` (`<= 500`) | `{{if(length(trim(1.gclid))>0; trim(1.gclid); null)}}` | Google 點擊識別碼 |
| `fbclid` | `text` (`<= 500`) | `{{if(length(trim(1.fbclid))>0; trim(1.fbclid); null)}}` | Meta 點擊識別碼 |
| `landing_path` | `text` (`<= 500`) | `{{if(length(trim(1.landing_path))>0; trim(1.landing_path); null)}}` | **僅存 `pathname`**（務必剝除 `?email=` / `#hash` 等查詢參數） |
| `referrer_url` | `text` (`<= 500`) | `{{if(length(trim(1.referrer_url))>0; trim(1.referrer_url); null)}}` | **僅存 `origin`**（如 `https://example.tw`，僅允許 `http:`/`https:`） |
| `attribution_captured_at` | `timestamptz` | `{{if(length(trim(1.attribution_captured_at))>0; 1.attribution_captured_at; null)}}` | 來源首次擷取時間（ISO 8601） |
| `idempotency_key` | `text` (`<= 200`) | `{{if(length(trim(1.event_id))>0; trim(1.event_id); null)}}` | 選填去重鍵；同一租戶下非空值具唯一性 |

## 2. 禁止覆蓋欄位（既有硬性契約）
Make #1 後續任何 UPSERT **嚴禁覆蓋**以下網頁人工／狀態欄位：
- `deal_status`、`deal_value`、`deal_currency`、`lost_reason`、`deal_closed_at`、`deal_updated_at`、`snooze_until`
- 其他表：`tenant_lifecycle_configs`、`tenant_tracking_configs`、`tenant_brand_assets`、`lead_topic_tags`、`lead_touch_logs`

## 3. 與波次 6B 共用之 `lead_touch_logs` 標準枚舉
- **`channel`**：`line_reply`｜`line_push`｜`email`｜`owner_alert`
- **`status`**：`draft`｜`approved`｜`sending`｜`dry_run`｜`sent`｜`failed`｜`paused_kill_switch`｜`blocked_no_consent`｜`blocked_quiet_hours`｜`blocked_cap`｜`duplicate_skipped`
- 唯一鎖僅作用於 `status IN ('approved', 'sending', 'sent')`，確保 `dry_run` 試跑紀錄不會永久鎖死未來真實寄送。
