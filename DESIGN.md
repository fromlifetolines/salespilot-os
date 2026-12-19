---
version: 3.5
name: SalesPilot-OS-Design-System
description: "SalesPilot OS 精密淺色戰情室設計憲法：冷白畫布 (#FAFAFA)、純白卡片 (#FFFFFF)、1px 精準細線 (#E4E4E7)、極深墨黑 (#09090B)、即時營運綠 (#16A34A) 與合規風險紅 (#DC2626)，嚴格遵守 4pt 間距階梯、tabular-nums 數據字體與六態互動契約。"

colors:
  canvas: "#FAFAFA"
  surface: "#FFFFFF"
  surface-muted: "#F4F4F5"
  hairline: "#E4E4E7"
  hairline-strong: "#D4D4D8"
  ink: "#09090B"
  ink-muted: "#52525B"
  ink-subtle: "#71717A"
  primary: "#09090B"
  primary-hover: "#27272A"
  on-primary: "#FFFFFF"
  accent-action: "#2563EB"
  live: "#16A34A"
  live-bg: "#F0FDF4"
  warning: "#D97706"
  warning-bg: "#FFFBEB"
  risk: "#DC2626"
  risk-bg: "#FEF2F2"
  risk-border: "#FECACA"

typography:
  page-title:
    fontFamily: "Inter, 'Noto Sans TC', sans-serif"
    fontSize: 24px
    fontWeight: 600
    lineHeight: 1.25
    letterSpacing: -0.60px
  section-heading:
    fontFamily: "Inter, 'Noto Sans TC', sans-serif"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: -0.24px
  body:
    fontFamily: "Inter, 'Noto Sans TC', sans-serif"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: 0px
  mono-metric:
    fontFamily: "'JetBrains Mono', ui-monospace, monospace"
    fontSize: 13px
    fontWeight: 500
    lineHeight: 1.40
    letterSpacing: -0.20px
    fontVariantNumeric: "tabular-nums"

rounded:
  xs: 4px
  sm: 6px
  md: 8px
  lg: 12px
  pill: 9999px

spacing:
  base: 4px
  scale: [4px, 8px, 12px, 16px, 24px, 32px, 48px]
---

# SalesPilot OS — DESIGN.md（Phase 3.5 視覺憲法）

## 1. Visual Theme & Atmosphere
- **定位與極性**：Light-First 精密淺色戰情室（Precision Light War-Room）。以冷靜中性的 `#FAFAFA` 底板搭配 `#FFFFFF` 純白工作卡片與 `1px solid #E4E4E7` 精準邊框，打造接近建築圖紙與交易終端的秩序感。
- **視覺重心**：將畫面重量集中於四大商業支柱的核心決策動作——「企業大腦規則儲存」、「業務指揮台高意圖審批與禁語攔截」、「廣告彈藥庫 3 切角預覽」與「真實戰報 ROAS 診斷」。

## 2. Color Palette & Roles
- **雙階中性畫布**：頁面背景 `canvas #FAFAFA`、卡片與操作層 `surface #FFFFFF`、次級內嵌區塊 `surface-muted #F4F4F5`。
- **邊框與墨色**：卡片與分隔細線統一 `1px solid #E4E4E7`，輸入框與懸停邊框 `#D4D4D8`；主字色 `ink #09090B`、次要內文 `#52525B`、時間戳與輔助標籤 `#71717A`。
- **受控語意訊號色**：
  - 主行動鈕（批准並發送、儲存企業大腦、產出切角）：`#09090B` 實心黑底白字（Hover `#27272A`）。
  - 焦點外框與文字互動連結：`#2563EB`（絕不大面積鋪底）。
  - 即時營運／合規通過：`live #16A34A`（淺底 `#F0FDF4`）。
  - 待處理／中意圖提醒：`warning #D97706`（淺底 `#FFFBEB`）。
  - 高風險禁語／高意圖優先／緊急煞車：`risk #DC2626`（淺底 `#FEF2F2`，邊框 `#FECACA`）。

## 3. Typography & Tabular Numerals Rules
- **字體組合**：介面預設採 `Inter` 搭配 `Noto Sans TC`；所有金額（NT$）、秒數倒數、ROAS、CPA、字數統計、意圖評分、比率與租戶代碼一律強制使用 `JetBrains Mono` 並開啟 `font-variant-numeric: tabular-nums`（`.mono-metric`），防止即時數字跳動造成欄位晃動。
- **統一字級階梯**：四大主頁 `h1` 統一 `24px (600, -0.025em)` → 卡片主標 `h2` `16px (600)` → 子項標題 `14px (600)` → 內文 `13px–14px (400)` → 標籤與徽章 `11px–12px (500)`。

## 4. 4pt Spacing Ladder & Layout Grid
- **4pt 嚴格間距階梯**：所有 Padding、Margin、Gap 僅允許取用 `4 / 8 / 12 / 16 / 24 / 32 / 48px`（Tailwind `1 / 2 / 3 / 4 / 6 / 8 / 12`），禁止混用半格（如 `10px / 14px`）破壞節奏。
- **殼層尺寸**：
  - 頂部狀態列：固定 `52px`，僅留品牌標誌、雙模式徽章（`DEMO 展示模式`／`LIVE 真實營運`）、租戶顯示／切換、操作手冊、管理員專區（限 `VITE_ADMIN_EMAILS`）與登入／登出鈕。
  - 左側極簡導覽列：寬度 `220px`（可收合至 `64px`），僅列 4 大核心支柱（`0. 企業大腦`、`1. 業務指揮台`、`2. 廣告彈藥庫`、`3. 真實戰報`）。
  - 主工作區最大寬度 `1440px`，區塊間距 `16px` 或 `24px`。

## 5. Component Stylings & 6-State Interactive Contract
所有互動元件（按鈕、輸入框、開關、卡片）皆須覆蓋完整 6 種狀態：
1. **Default**：明確邊框與高對比字色（按鈕桌機 `36px`、手機觸控目標 `>= 44px`，圓角 `6px`）。
2. **Hover**：嚴格包覆於 `@media (hover: hover)`，避免手機點擊後殘留黏滯懸停狀態。
3. **Focus**：統一 `:focus-visible { outline: 2px solid #2563EB; outline-offset: 2px; }`。
4. **Active**：按下時採純硬體加速 `transform: scale(0.98)` 觸覺回饋。
5. **Disabled**：同步設置 `disabled` 與 `aria-disabled="true"`，呈現 `50%` 透明度與 `not-allowed` 游標。
6. **Loading & Empty State**：載入中採對應尺寸骨架屏或明確動詞文案（如「正在同步至雲端大腦...」），禁止泛用空轉圈；空狀態必須寫清楚現況並提供具體下一步按鈕。

## 6. Depth, Borders & Motion
- **精準 1px 邊框原則**：所有卡片一律 `#FFFFFF` 底色配 `1px solid #E4E4E7` 邊框與 `8px` 圓角；**嚴禁使用大於 1px 的側邊粗色條裝飾**，嚴禁重度浮空陰影（僅原生 `<dialog>` 彈窗／抽屜允許輕量陰影 `0 10px 30px -10px rgba(9, 9, 11, 0.12)`）。
- **克制動效**：僅允許對 `transform` 與 `opacity` 套用過渡動畫，並強制遵守 `@media (prefers-reduced-motion: reduce)` 關閉非必要動效。

## 7. Do's and Don'ts
- **Do**：所有錯誤提示遵守「`[發生什麼] + [原因] + [怎麼處理]`」白話公式；LIVE 模式下真實戰報只顯示 Supabase 實測數字，筆數少就誠實顯示。
- **Don't**：禁止紫黑 AI 霓虹漸層、禁止在系統 UI 文字濫用 Emoji、禁止無文字說明的神秘圖示開關、禁止在錯誤訊息使用驚嘆號或輕浮詞彙、禁止把任何私密金鑰寫進前端或 `dist/`。

## 8. Responsive Behavior
- **Desktop (`>= 1280px`)**：展開式 `220px` 側邊欄＋完整多欄作戰台（指揮台 25%／45%／30%、彈藥庫 4／8 欄）。
- **Tablet (`768px–1279px`)**：側邊欄自動收合為 `64px` 圖示欄，卡片流暢折疊。
- **Mobile (`< 768px`，實測基準 `375px`)**：根容器採用 `min-h-[100dvh]` 防網址列跳動；隱藏側邊欄，底部固定 4 鍵導覽（大腦／指揮台／彈藥庫／戰報），指揮台額外浮動單手「批准並發送 LINE」＋「編輯草稿」操作列，全站零橫向捲軸溢出。

## 9. Agent Prompt Guide（Antigravity / Stitch 對齊指令）
> 請嚴格遵循根目錄 `DESIGN.md`（v4.0）與 `.agents/skills/salespilot-os-spec/SKILL.md` 開發前端：頁面採 `#FAFAFA` 冷白畫布與 `#FFFFFF` 純白卡片，以 `1px solid #E4E4E7` 細線區隔，主字色 `#09090B`、即時營運 `#16A34A`、合規風險 `#DC2626`、克制琥珀 `#D97706`、中性灰 `#71717A`。間距嚴格採用 4pt 階梯（4/8/12/16/24/32/48px），所有數字強制 `JetBrains Mono` 搭配 `tabular-nums`，所有按鈕具備 `@media (hover: hover)`、`:focus-visible`、`active:scale-[0.98]`、`aria-disabled` 與骨架載入狀態，無側邊粗色條、無多餘 UI Emoji。

---

## 10. 附錄：Phase 4 財務帳本與印刷美學規範

嚴格延續既有 `#FAFAFA` / `#FFFFFF` / `#E4E4E7` / `#09090B` / `#16A34A` / `#DC2626` 色票，新增克制琥珀 `#D97706` 與中性灰 `#71717A` 供 4 態停損診斷專用；禁止改用深海藍或彩虹漸層破壞品牌統一性。

- **Shell 與按鈕（v0 / Vercel 紀律）**：極致單色克制、標題採負字距（`-0.025em`），主按鈕實心 `#09090B`、次按鈕 `#FFFFFF` + `1px solid #E4E4E7`，無霓虹光暈、無側邊粗色條。
- **表格與雙軌對帳尺（Mixpanel / Ramp 紀律）**：統一 `1px` 水平細線網格、零厚陰影、桌面列 Hover 採柔和 `#F4F4F5`（包覆於 `@media (hover: hover)`），所有金額、ROAS、CPA、比率與差額強制 `tabular-nums` 等寬對齊。
- **資料來源浮水印與狀態碼（Palantir 紀律）**：每張數據卡左下角採 `11px` uppercase monospace（`JetBrains Mono` / `ui-monospace`）呈現資料身世（例：`SRC: META_CSV · 2026-12-01–12-15 · TWD · EXCL: 4` 或 `SRC: LEADS_DB · WON_ONLY`）。
- **4 態停損診斷徽章**：統一 `1px` 細框膠囊徽章 + `6px` 實心圓點（`建議加碼 #16A34A`、`持續觀察 #D97706`、`建議停損 #DC2626`、`樣本不足／歸因延遲 #71717A`）。
- **顧問級月報印刷美學（McKinsey 編輯風格）**：`@media print` 採 A4 雙頁內精煉結構，30 秒可掃完；利落 `0–2px` 圓角、大尺度 KPI 數字配充裕留白、右上日期與租戶品牌、底部方法論邊界與資料來源註腳。
- **表單與手機端防禦規範**：輸入框與內文字級在手機端維持最低 `16px`（防止 iOS Safari 聚焦自動放大）、所有主要按鈕最小點擊區 `44px`、驗證錯誤採 inline 提示且不清空使用者已填欄位、非必填欄位清楚標註「（選填）」。

## 11. 附錄：波次 2 Brand Kit 對外交付套色、安全字體白名單與 3 層 WCAG 防呆

- **雙極質感隔離**：客戶 `brand_kit` 色票與字體僅套用於對外交付物（Brand Kit 右側 A4 樣張預覽、匯出 A4 HTML／PDF 月報），**禁止修改或污染後台系統操作介面**之單色秩序（`#FAFAFA` / `#FFFFFF` / `#E4E4E7` / `#09090B`）。
- **嚴格 Hex 與安全字體白名單**：
  - 色碼須通過 `/^#[0-9a-fA-F]{6}$/` 驗證，非法輸入退回深墨 `#09090B`。
  - 字體僅透過鍵值映射，嚴禁自由文字直接拼入 CSS `<style>`：
    - `modern-sans`：`Inter, "Noto Sans TC", "PingFang TC", sans-serif`
    - `editorial-serif`：`"Noto Serif TC", Georgia, serif`（預設搭暖象牙紙 `#FAF9F5`）
    - `consulting-clean`：`Inter, "Noto Sans TC", sans-serif`（搭 `0–2px` 利落圓角與輕量標題）
    - `technical-mono`：`"Noto Sans TC", sans-serif` 搭 `"JetBrains Mono", ui-monospace, monospace`
- **3 層 WCAG 2.1 安全防呆底線**：
  1. **白底文字對比度**：一般文字 `>= 4.5:1`、大字標題 `>= 3.0:1`；不達標時內文自動退回 `#09090B`。
  2. **按鈕前景墨色**：對比主色背景，自動在 `#FFFFFF` 與 `#09090B` 間擇高對比度者。
  3. **紙本分隔線可見度**：裝飾分隔線相對於 `#FFFFFF` 需 `>= 1.5:1`；不達標時列印輸出退回 `#18181B`。
- **Logo 安全規格**：僅接受 `PNG` / `WebP` / `JPEG`（拒絕 `SVG`，杜絕 XSS）；瀏覽器 Canvas 等比例縮放至寬度 `<= 400px` 且輸出 `<= 120KB`，隔離存放於 `tenant_brand_assets`（禁止寫入 `tenants`）。

## 12. 波次 3：One-Pager 與 16:9 提案簡報列印排版規範
- **套色隔離原則**：匯出之 A4 One-Pager 與 11 頁 16:9 提案簡報，預設一律鎖定 `SalesPilot OS` 單色基調（`#171717` / `#FAFAFA`）；僅於管理員明確指定套用客戶 `brand_kit` 時，套用白名單字體與 3 層 WCAG 2.1 安全色（白底文字 `>= 4.5:1`、大字 `>= 3:1`、紙本分隔線 `>= 1.5:1`），嚴禁回頭污染後台操作介面。
- **列印色彩與零空白頁**：所有印刷模板強制啟用 `print-color-adjust: exact; -webkit-print-color-adjust: exact;`；A4 One-Pager 維持單頁 3 區塊並於預覽區即時偵測高度溢位；11 頁 16:9 簡報 `@media print` 僅於第 1–10 頁設定 `break-after: page;`，嚴禁第 11 頁產生多餘空白頁。
- **零 `<script>` 安全輸出**：匯出之獨立 HTML 提案簡報與 One-Pager 含 `0` 個 `<script>` 標籤，並對所有使用者欄位進行 HTML Entity 轉義及連結協議白名單過濾（阻擋 `javascript:` / `data:`），防止企業信箱或通訊軟體擋檔與 XSS。
- **截圖裝框器對比自動切換**：畫布底色切換（`#FAFAFA` / `#FFFFFF` / `#171717` / 客戶主色）時，標題、浮水印與數字圓點必須透過 `evaluateBrandKitWcag` 自動決定 `#FFFFFF` 或 `#09090B` 前景色，杜絕深底暗字消失。
