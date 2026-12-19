# SalesPilot OS 正式網域與 SEO 上線檢查清單

正式商轉綁定自訂網域前，請逐項完成以下確認（未設定自訂網域前，`scripts/build-lp.mjs` 會強制維持 `DRAFT_NOINDEX`）：

## 1. 必填公開環境變數（GitHub Actions Variables 或建置環境）
- `VITE_SITE_URL`：填入正式 HTTPS 自訂網域（例如 `https://www.yourdomain.com`，不得包含 `github.io`、`localhost` 或 `127.0.0.1`）。
- `VITE_PUBLIC_CONTACT_EMAIL`：填入對外公開的客服或商務信箱（**嚴禁使用管理員信箱 `VITE_ADMIN_EMAILS`**）。

## 2. 法務與內容替換
- 編輯 `scripts/build-lp.mjs` 中 `privacy/index.html` 與 `terms/index.html`：
  - 移除「範本草稿」警示橫幅。
  - 補齊公司法定名稱、統一編號、地址、退費／終止與爭議管轄條款，並經法務審閱。
- 確認 `lp/pricing/index.html` 若欲公開正式定價，與實際合約條款一致。

## 3. 上線後驗證步驟
1. 重新執行 `npm run build`，確認終端機印出 `MODE: PUBLIC_INDEX` 且產生 `dist/lp/sitemap.xml`。
2. 檢視 `dist/lp/robots.txt` 確認允許公開頁索引並阻擋 `/app/`、`/admin/`。
3. 以 Google Rich Results Test 驗證首頁 `Organization` / `SoftwareApplication` 與 `faq/index.html` 之 `FAQPage` 結構化資料。
4. 於 Google Search Console 提交 `https://<你的網域>/lp/sitemap.xml`，並持續追蹤索引與點擊表現。
