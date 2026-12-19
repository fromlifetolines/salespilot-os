# SalesPilot OS — 波次 6B 上線切換與合規檢核手冊

> **本波預設安全狀態**：所有排程與自動回傳骨架預設鎖定 `DRY_RUN`，尚未執行 `supabase functions deploy` 或寫入任何外部秘鑰。

## 1. 切換正式發送前的人工硬閘門
- [ ] **資料庫遷移完成**：先確認 `docs/wave6a-migration.sql` 與 `docs/wave6b-migration.sql` 皆已於 Supabase SQL Editor 執行成功。
- [ ] **Email 寄信網域認證**（若啟用 Email 通路）：完成寄件網域之 **SPF、DKIM、DMARC** DNS 驗證，避免落入垃圾信匣。
- [ ] **LINE 官方帳號方案與額度核對**：登入 LINE Official Account Manager 核對當期方案與每月 Push 訊息額度。（**註：LINE Notify 已於 2025/03/31 停用，本系統一律採用 LINE Messaging API v2 Push。**）
- [ ] **Meta Graph API 版本與回傳視窗核對**：部署 `conversion-relay` 前，請至 Meta 官方文件確認當期支援的 Graph API 版本號與有效回傳視窗，填入 `META_GRAPH_API_VERSION`。
- [ ] **台灣《個人資料保護法》行銷同意文案審閱**：確認蒐集表單與 LINE 互動流程具有明確且個別的 `consent_marketing` 同意紀錄機制（*本文件為工程檢核指引，非法律執業建議；正式文案須經專業法務審閱*）。
- [ ] **排程工具授權邊界備忘**：若未來評估改採自架 `n8n` 替代 Make.com，須先查核最新 n8n Sustainable Use License（SUL）之商業多租戶授權邊界。

## 2. Supabase Secrets 設定範本（全佔位符，勿貼真實金鑰入版控）
確認準備正式測試後，再由管理員於終端機手動設定（**本波禁止自動執行**）：

```bash
supabase secrets set \
  ALLOWED_ORIGINS="https://fromlifetolines.github.io" \
  CRON_SECRET="<至少 32 碼隨機高強度字串>" \
  ENABLE_LIVE_EXTERNAL_SEND="false" \
  ENABLE_LIVE_CONVERSION_RELAY="false" \
  LINE_CHANNEL_ACCESS_TOKEN="<LINE 官方帳號 Channel Access Token>" \
  META_CAPI_ACCESS_TOKEN="<Meta Conversions API Access Token>" \
  META_GRAPH_API_VERSION="<依 Meta 官方當期版本，如 vXX.0>"
```

## 3. 單一內部名單煙霧測試步驟
1. 於 Supabase `leads` 新增或指定 1 筆**內部測試帳號**（確認 `consent_marketing = true`、非靜音時段、24h 內無 `sending`/`sent` 紀錄）。
2. 先保持 `ENABLE_LIVE_EXTERNAL_SEND="false"` 執行一次 `nurture-dispatch`，確認 `lead_touch_logs` 寫入 `status = 'dry_run'` 且 `idempotency_key` 含 `dry_run:` 前綴。
3. 確認預覽內容與遮罩目標無誤後，才將單一租戶 `tenant_automation_controls` 設為 `emergency_pause = false`、`live_send_enabled = true` 並短暫開啟環境開關進行 1 次實發驗收。
4. 重複送出同一個 `idempotency_key`，確認回傳 `duplicate_skipped` 且未重複扣額度。

## 4. 一鍵止血 SOP（緊急事故立即處置）
若出現誤發、文案異常或配額異常升高，立即執行以下 SQL 鎖死全租戶或單一租戶（立即生效，不須重部署）：

```sql
UPDATE public.tenant_automation_controls
SET emergency_pause = true, live_send_enabled = false, updated_at = now()
WHERE tenant_key = '<受影響之 tenant_key>';
```
