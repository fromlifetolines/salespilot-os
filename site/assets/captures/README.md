# 公開官網截圖槽位（site/assets/captures/）

將已完成遮罩的真實 Demo 截圖（建議透過管理員「真實截圖裝框器」匯出）放進本資料夾後，重新執行 `npm run build`，`scripts/build-lp.mjs` 會自動偵測並複製至 `dist/lp/assets/captures/` 取代線稿佔位。

## 放入前必做隱私查核
- 確認畫面為 `DEMO 展示模式`（或已開啟信箱遮罩），無真實客戶姓名、電話、Email、`LINE User ID` 或訂單明細。
- 確認無 API Token、Webhook 網址或管理員個人信箱。
- 建議格式：`WebP` 或 `PNG`，單檔 `<= 600KB`，尺寸 `1920 × 1080`（16:9）。

## 支援檔名清單（6 個預留槽位）
1. `hero-demo.webp` — 首頁工作台總覽
2. `brain-positioning.webp` — 0. 企業大腦：定位與禁語黑名單
3. `command-approval.webp` — 1. 業務指揮台：人工審批流程
4. `ad-compliance.webp` — 2. 廣告彈藥庫：3 種切角與違規字提醒
5. `dual-reconcile.webp` — 3. 真實戰報：廣告帳與實收帳分開對照
6. `tracking-health.webp` — 3. 真實戰報：公開代碼與追蹤健康檢查
