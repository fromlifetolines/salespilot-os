# SalesPilot OS `/lp/` 公開上線前檢核清單

> ⚠️ **正式開閘必查（缺一不會解除 noindex）**
> 除了在 GitHub Repository → Settings → Secrets and variables → Actions → Variables 設定值外，還必須在 `.github/workflows/deploy.yml` 的建置步驟（run `npm run build` / `build-lp` 那一步）明確傳入這 3 個變數，否則建置讀不到值、會自動降級維持 `noindex, nofollow`：
> ```yaml
> env:
>   VITE_SITE_URL: ${{ vars.VITE_SITE_URL }}
>   LP_INDEXABLE: ${{ vars.LP_INDEXABLE }}
>   VITE_PUBLIC_CONTACT_EMAIL: ${{ vars.VITE_PUBLIC_CONTACT_EMAIL }}
> ```
> 注意：`VITE_SITE_URL` 須為正式 `https://` 網域（非 `github.io`、`localhost`、IP、含 query/hash）；`VITE_PUBLIC_CONTACT_EMAIL` 不可與 `VITE_ADMIN_EMAILS` 撞名（除非明確允許）。

> 未完成下列硬閘門前，所有 `/lp/` 頁面必須維持預設 `noindex, nofollow` 與 `robots.txt Disallow: /`。
> 注意：GitHub Pages 子路徑 `/lp/robots.txt` 不等同網域根目錄，每頁 `<meta name="robots" content="noindex, nofollow">` 才是實質防線。

## 1. 正式自訂網域與雙重索引開關
- [ ] 已購妥並完成 DNS／HTTPS 憑證綁定的正式自訂網域（非 `*.github.io`、`*.pages.dev`、`localhost`、IP 或 `.local`）。
- [ ] 在 `.github/workflows/deploy.yml` 補上傳遞下列 GitHub Actions Variables：`VITE_SITE_URL`、`LP_INDEXABLE`、`VITE_PUBLIC_CONTACT_EMAIL`（如需共用管理員信箱才另外評估 `ALLOW_SHARED_CONTACT_EMAIL`）。
- [ ] 設定 `VITE_SITE_URL`（必須為 `https://...`，無 query/hash、建議無尾端多餘斜線；腳本亦會自動去除尾端 `/` 避免 `//lp/`）。
- [ ] 確認內容與截圖全數定稿後，才設定 `LP_INDEXABLE=true` 並重新觸發部署。

## 2. 公開聯絡信箱（防碰撞）
- [ ] 設定專屬對外商務信箱 `VITE_PUBLIC_CONTACT_EMAIL`（勿使用私人管理員信箱；若與 `VITE_ADMIN_EMAILS` 相同且未設 `ALLOW_SHARED_CONTACT_EMAIL=true`，建置腳本會自動阻擋輸出）。
- [ ] 確認公開頁 HTML 未包含 `VITE_ADMIN_EMAILS`、`info@` 或 `example.com`。

## 3. 真實截圖與社群分享封面圖
- [ ] 準備 5–6 張 `1920 × 1080` 真實 Demo 截圖（放入 `site/assets/captures/`，單檔建議 WebP/PNG `<= 600KB`）：
  - [ ] `hero-demo.webp`
  - [ ] `brain-positioning.webp`
  - [ ] `command-approval.webp`
  - [ ] `ad-compliance.webp`
  - [ ] `dual-reconcile.webp`
  - [ ] `tracking-health.webp`
- [ ] 每張截圖放入前已完成肉眼個資查核（無真實客戶姓名、電話、Email、`LINE User ID`、私鑰）。
- [ ] 製作並放入 `site/assets/og-cover.png`（`1200 × 630`）；未放入或無合法正式網域時，建置腳本不會輸出 `<meta property="og:image">`。

## 4. 實機操作示範影片（選配）
- [ ] 如需加強信任度，錄製 60–90 秒無個資 Demo 實機操作影片，確認後再嵌入公開頁。

## 5. 法務與合規文件定稿
- [ ] `privacy/index.html`：填入公司法定名稱、統一編號、台灣個人資料保護法告知事項與正式聯絡窗口，移除「範本草稿」警示。
- [ ] `terms/index.html`：填入計費方式、責任範圍與爭議條款，經人工／法務確認後移除「範本草稿」警示。

## 6. 搜尋引擎提交與上線後複查
- [ ] 部署後檢查正式網址每頁 `<meta name="robots" content="index, follow">`、`canonical` 無雙斜線、`sitemap.xml` 與 `robots.txt` 皆回傳 HTTP 200。
- [ ] 確認網域根目錄 `/robots.txt` 未誤擋 `/lp/`，且 `/lp/sitemap.xml` 全為正式 HTTPS 網址。
- [ ] 至 Google Search Console 與 Bing Webmaster Tools 完成網域驗證並提交 `sitemap.xml`。
