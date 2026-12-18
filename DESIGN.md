---
version: 1.0
name: SalesPilot-OS-Design-System
description: "專為多租戶 AI 廣告行銷與虛擬業務指揮中心打造的日間精密儀表板系統：純白與暖石膏灰雙階畫布、深墨黑主字色、單一深鈷藍行動色，搭配嚴格受控的語意訊號色（合規綠／警戒琥珀／煞車紅）與等寬數據字體。"

colors:
  primary: "#111111"
  on-primary: "#ffffff"
  accent-action: "#2563eb"
  canvas: "#ffffff"
  surface-1: "#f7f7f5"
  surface-2: "#efefec"
  ink: "#0f172a"
  ink-muted: "#475569"
  ink-subtle: "#94a3b8"
  hairline: "#e2e8f0"
  hairline-strong: "#cbd5e1"
  semantic-success: "#059669"
  semantic-warning: "#d97706"
  semantic-error: "#dc2626"

typography:
  display-lg:
    fontFamily: "Inter, 'Noto Sans TC', sans-serif"
    fontSize: 32px
    fontWeight: 600
    lineHeight: 1.15
    letterSpacing: -0.96px
  heading-md:
    fontFamily: "Inter, 'Noto Sans TC', sans-serif"
    fontSize: 20px
    fontWeight: 600
    lineHeight: 1.30
    letterSpacing: -0.40px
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

rounded:
  xs: 4px
  sm: 6px
  md: 8px
  lg: 12px
  pill: 9999px

spacing:
  xs: 4px
  sm: 8px
  md: 16px
  lg: 24px
  xl: 32px
  section: 64px
---

# SalesPilot OS — DESIGN.md

## 1. Visual Theme & Atmosphere
- **定位與極性**：Light-First（日間高可讀性精密工作台），拒絕廉價的深黑霓虹 AI 風格。
- **核心氛圍**：結合建築圖紙的冷靜秩序（1px Hairline 網格）與金融交易終端的即時掌控感。所有視覺重量集中於「正在進行的業務對話、省錢數據、合規紅綠燈與審批按鈕」。

## 2. Color Palette & Roles
- **畫布階梯**：主背景 `#ffffff`、側邊與次級工作區 `#f7f7f5`、懸停與選中微階 `#efefec`。
- **墨色階層**：標題與核心數據 `#0f172a`（對比度 > 15:1）、內文與摘要 `#475569`、時間戳與輔助標籤 `#94a3b8`。
- **嚴格強調色規則**：
  - 主 CTA（批准、建立、啟動）：`#111111` 實心黑底白字（Hover `#27272a`）。
  - 焦點外框與連結互動：`#2563eb`（絕不鋪滿大面積背景）。
  - 狀態訊號（僅限 6px 狀態點、Badge 外框與告警橫幅）：正常運行 `#059669`、待審批／警告 `#d97706`、合規攔截／Kill Switch 觸發 `#dc2626`。

## 3. Typography Rules
- 介面預設文字採用 `Inter` 搭配 `Noto Sans TC`；所有金額（NT$）、轉換率（%）、ROAS、回應秒數、API 額度與代碼標籤強制使用 `JetBrains Mono` 並開啟 `font-variant-numeric: tabular-nums`。
- 標題字級階梯：`32px (600, -0.03em)` 頁面主標 → `20px (600, -0.02em)` 區段標題 → `14px (500)` 卡片標題 → `14px (400)` 內文 → `12px (500)` 表格欄位與狀態標籤。

## 4. Component Stylings
- **Buttons**：高度固定 `36px`（緊湊工具列 `30px`），圓角 `6px`。Primary 為 `#111111` 實心；Secondary 為 `#ffffff` 配 `1px solid #e2e8f0`；Danger/Kill Switch 為 `#fef2f2` 底配 `1px solid #fecaca` 與 `#dc2626` 文字。
- **Cards**：嚴禁重度浮空陰影，一律使用 `#ffffff` 底色 + `1px solid #e2e8f0` 邊框 + `8px` 圓角；內距統一 `16px` 或 `20px`。
- **Inputs & Switches**：邊框 `1px solid #cbd5e1`，Focus 狀態為 `0 0 0 2px rgba(37, 99, 235, 0.2)`；Kill Switch 採 `44px × 24px` 實體撥桿樣式並附確認二次防呆。
- **Status Badges**：圓角 `4px`（非過度圓潤膠囊），`12px` 等寬字，淺底深字高辨識（如合規通過 `#ecfdf5` / `#059669`）。

## 5. Layout Principles
- **頂部狀態列（Height: 52px）**：左側品牌與「租戶／客戶切換器（Agency Multi-Tenant Switcher）」、中央即時財務對帳條、右側「全系統 Kill Switch」。
- **左側極簡導覽（Width: 220px，可收合至 64px）**：嚴格限制不超過 6 個主分類（0. 企業大腦建檔、1. 業務指揮台、2. AI 員工花名冊、3. 合規與省費工具箱、4. CEO 白話數據月報）。
- **主工作區**：最大容器寬度 `1440px`，欄位間距 `16px`，內部卡片與表格留白比維持在 25%–30%。

## 6. Depth & Elevation
- **零重陰影原則**：第 0 層 `#f7f7f5` 底板 → 第 1 層 `#ffffff` 卡片（`1px solid #e2e8f0`）→ 第 2 層彈窗／審批抽屜（`0 10px 30px -10px rgba(15, 23, 42, 0.12)` + `1px solid #cbd5e1`）。

## 7. Do's and Don'ts
- **Do**：每個互動元素必須包含 Default / Hover / Loading / Empty / Error 五種完整狀態；每個 AI 動作卡片必標示「觸發來源（LINE/Email/Ad）與預估成本（NT$0 或計費）」。
- **Don't**：禁止使用紫粉 AI 漸層背景、禁止使用無意義裝飾圖示、禁止出現「點擊沒反應的假按鈕」、禁止把超過 5 個設定欄位塞在同一個未折疊區塊中。

## 8. Responsive Behavior
- **Desktop (`>= 1280px`)**：完整三欄指揮台＋展開式側邊欄。
- **Tablet (`768px–1279px`)**：側邊欄自動收合為 Icon，右欄改為點選名單滑出 Drawer。
- **Mobile (`< 768px`)**：專為台灣企業主設計「極速審批模式」——底部固定 4 個核心 Tab（進線、審批、戰報、緊急煞車），所有點擊目標高度 `>= 44px`。

## 9. Agent Prompt Guide (給 Antigravity 的直貼指令)
> 請嚴格遵循根目錄 `DESIGN.md` 開發前端（React + TypeScript + Tailwind CSS）。畫面採日間純白（`#ffffff`）與暖灰（`#f7f7f5`）雙階畫布，所有卡片以 `1px solid #e2e8f0` 細線區隔且禁止使用霓虹漸層。所有數字、秒數、金額與 ROAS 強制使用 `JetBrains Mono` 並加上 `tabular-nums`。導覽列必須內建「企業客戶切換器」與「全局 Kill Switch」，所有 AI 草稿卡片必須包含「台灣法規禁語掃描標籤」與「批准／修改／轉真人」實體功能按鈕。