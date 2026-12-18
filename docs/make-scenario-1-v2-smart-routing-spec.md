# Make.com Scenario #1 v2 升級藍圖：0 元 Reply 秒回與智慧分流

> **原則**：此文件為獨立升級參考規格，保留現有正常運作中的 Scenario #1（ID: `7498723`）不動，待您確認後再複製一份 v2 切換啟用。

---

## 一、為何需要分流（省下 80% LINE 推播費）

2026/11 台灣 LINE 官方帳號輕用量僅含 200 則免費 Push 推播。若每則「營業時間／地址／基本服務介紹」都進人工審批再走 Push API，額度會迅速耗盡；反之，在進線當下 30 秒內使用 **LINE Reply API（0 元無上限）** 搭配 Loading Animation 秒回常見問題，只把高價值詢價、預約或高風險內容攔截進網頁人工審批，即可同時達成「2 分鐘必回」與「LINE 帳單近乎 NT$0」。

---

## 二、Scenario #1 v2 模組流程設計

```text
[1. LINE Webhook 接收訊息]
        │
        ▼
[2. HTTP GET 讀取 Supabase tenants?tenant_key=eq.demo_01]
    取得：company_brain（定位、禁語黑名單）、routing_config、kill_switch
        │
        ▼
[3. Filter：若 tenants.kill_switch == true → 直接結束不動作]
        │
        ▼
[4. HTTP POST 呼叫 LINE Loading Animation API（讓客戶看到「輸入中…」）]
    POST https://api.line.me/v2/bot/chat/loading/start
    Body: { "chatId": "{{1.userId}}", "loadingSeconds": 10 }
        │
        ▼
[5. Gemini 分類＋草稿生成（要求回傳 JSON）]
    輸出欄位：
      - intent_level: "high" | "medium" | "general"
      - trigger_reason: "pricing_inquiry" | "booking_or_deal" | "complaint_negative" | "forbidden_word_hit" | "none"
      - ai_draft: "擬回覆文字"
        │
        ▼
[6. Router 分流閘門]
   ├── 路徑 A（0 元自動秒回）：
   │     條件：routing_config.enable_zero_cost_reply == true
   │          AND trigger_reason == "none"
   │          AND ai_draft 未命中 company_brain.forbidden_words
   │     動作：
   │       A1. JSON - Create JSON（組裝 LINE Reply Body）
   │       A2. HTTP POST https://api.line.me/v2/bot/message/reply（NT$0）
   │       A3. HTTP POST 寫入 Supabase approval_tasks（status = 'approved', channel = 'LINE Reply (免費)', sent_at = now()）
   │
   └── 路徑 B（強制攔截進人工審批）：
         條件：Fallback（任一觸發條件命中：報價/費用/預算、預約/合作、客訴負面、踩到禁語黑名單，或關閉秒回開關）
         動作：
           B1. JSON - Create JSON（跳脫換行與引號）
           B2. HTTP POST 寫入 Supabase approval_tasks（status = 'pending'）
           B3. （選配）發送 LINE Notify／內部群組通知老闆至 SalesPilot OS 審批
```

---

## 三、Make #3（廣告彈藥庫）3 行接線說明

1. 在 Make.com 建立新 Scenario，點底部 `...` → **Import Blueprint**，匯入 `docs/make-scenario-3-ad-gen-blueprint.json`。
2. 點開模組 2（HTTP），將 `Authorization` 的 `<PASTE_YOUR_GEMINI_API_KEY_HERE>` 換成您的 Gemini API Key 後存檔開啟開關。
3. 複製模組 1 產生的 Webhook URL，填入本機 `.env.local`（或 GitHub Variables）的 `VITE_MAKE_AD_GEN_WEBHOOK_URL` 即啟用 Gemini 深度改寫。
