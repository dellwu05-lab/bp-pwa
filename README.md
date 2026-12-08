# 血壓隨手記 — 智慧血壓健康管理 PWA

專為手機瀏覽器打造的繁體中文血壓管理 PWA，結合 **Gemini 3.5 Flash Lite / 2.5 Flash 血壓計拍照與紙本表格 AI 辨識**、**家庭多成員檔案切換**、**近 7 天／近 30 天趨勢分析**、**晨間 vs 睡前與服藥前後對比**、**722 居家血壓量測進度**、**雙色圓圈月曆（BP History）** 與 **一鍵長圖／橫式報表／醫師 A4 PDF 匯出**。

## 核心功能
- **AI 拍照辨識（單筆／多張批次／紙本紀錄表）**：透過後端 `/api/recognize-bp` 與 `/api/recognize-bp-table` 呼叫 Gemini Vision（優先 `gemini-3.5-flash-lite`，自動備援 `gemini-2.5-flash`），支援 EXIF 時間抽取與 kPa 自動換算。
- **首頁儀表板與互動圖表**：血壓雙折線圖、收縮壓／舒張壓／心率彩色長條圖（支援點擊檢視單日數值與動態高血壓刻度）、24 小時高血壓危象紅燈警示、近 7 天／30 天日均切換、晨間 vs 睡前對比、服藥前後對比、722 居家量測追蹤。
- **家庭多成員檔案（Family Profiles）**：支援最多 8 位家人（如本人、爸爸、媽媽），首頁一鍵切換、各自統計與獨立醫師報表。
- **帳號安全與雲端同步（Cloudflare D1）**：支援 Email 密碼與 Google OAuth（含 PKCE 與 `email_verified` 驗證）、編輯暱稱、修改密碼、登出所有裝置、永久刪除帳號、跨帳號本機隔離與離線待同步佇列（Pending Sync Queue）。
- **日誌、月曆與無障礙**：日誌支援關鍵字搜尋、日期區間篩選（7/30/90 天）與區間均值計算；全站支援雙指縮放、長輩大字體模式、`prefers-reduced-motion` 與鍵盤 `Esc` 關閉彈窗。
- **呼吸練習與多元匯出**：內建多組 1 分鐘降壓呼吸倒數器、AHA / WHO 血壓警戒值自訂、醫師 A4 列印摘要、`.ics` 722 早晚行事曆提醒、防公式注入 UTF-8 BOM CSV 匯出與 JSON 備份還原。

## 本機開發與測試

```bash
npm install
cp .env.local.example .env.local
# 編輯 .env.local 填入 GEMINI_API_KEY（以及選填的 GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET）
npm run dev
```

執行自動化單元測試：
```bash
npm test
```

## 部署至 Cloudflare Workers

本專案已整合 `@opennextjs/cloudflare`、`wrangler.jsonc` 與 Cloudflare D1：

### 方式一：Cloudflare Dashboard 連結 GitHub 自動部署（推薦）
1. 登入 [Cloudflare Dashboard](https://dash.cloudflare.com/) → **Workers & Pages** → **Create** → **Import a repository**，選擇本 GitHub 儲存庫。
2. Build 設定：
   - **Build command**: `npx opennextjs-cloudflare build`
   - **Deploy command**: `npx opennextjs-cloudflare deploy`
3. 在 **Settings → Variables and Secrets** 新增執行期環境變數：
   - `GEMINI_API_KEY`（必填，AI 辨識）
   - `GOOGLE_CLIENT_ID`、`GOOGLE_CLIENT_SECRET`（選填，Google 登入）
4. 在 **Settings → Bindings** 綁定 Cloudflare D1 資料庫（變數名稱 `DB`，首次存取時會自動建表與遷移欄位）。

### 方式二：透過 Wrangler CLI 直接部署
```bash
npx wrangler login
npx wrangler secret put GEMINI_API_KEY
npm run cf:deploy
```
