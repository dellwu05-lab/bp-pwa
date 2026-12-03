# 血壓隨手記 — 智慧血壓健康管理 PWA

專為手機瀏覽器打造的繁體中文血壓管理 PWA，結合 **Gemini 2.5 Flash 血壓計拍照辨識**、**近 7 天／近 30 天趨勢分析**、**晨間 vs 睡前對比**、**722 居家血壓量測進度**、**雙色圓圈月曆（BP History）** 與 **`html2canvas` 一鍵長圖匯出分享**。

## 核心功能
- **拍照辨識血壓計**：點擊右下角「+ 添加數據」或「+ 添加血壓」，開啟手機相機拍攝血壓計螢幕，透過後端 `/api/recognize-bp` 呼叫 `gemini-2.5-flash` 自動填入收縮壓（SYS）、舒張壓（DIA）與心率（PULSE）。
- **首頁儀表板**：血壓雙折線圖、收縮壓／舒張壓／心率彩色長條圖與區間百分比、近 7 天／30 天切換、晨間 vs 睡前對比、722 居家量測追蹤。
- **日誌與日曆（BP History）**：支援分類與情境標籤篩選（晨間、睡前、服藥前／後），日曆頁顯示月平均統計與每日「上半＝收縮壓、下半＝舒張壓」雙色圓圈。
- **一鍵截圖分享**：內建 `html2canvas`，自動隱藏底部導覽列產出高解析 PNG 長圖，支援手機系統原生分享與一鍵下載。
- **呼吸練習與設置**：內建多組 1 分鐘降壓呼吸倒數器、AHA / WHO 血壓警戒值自訂、Excel 相容 UTF-8 BOM CSV 匯出與 JSON 備份還原。

## 本機開發

```bash
npm install
cp .env.local.example .env.local
# 編輯 .env.local 填入 GEMINI_API_KEY
npm run dev
```

## 部署至 Cloudflare Workers

本專案已整合 `@opennextjs/cloudflare` 與 `wrangler.jsonc`，支援兩種方式部署至 Cloudflare（自動具備 HTTPS，手機可直接開啟相機與安裝 PWA）：

### 方式一：Cloudflare Dashboard 連結 GitHub 自動部署（推薦）
1. 登入 [Cloudflare Dashboard](https://dash.cloudflare.com/) → **Workers & Pages** → **Create** → **Import a repository**，選擇本 GitHub 儲存庫。
2. Build 設定：
   - **Build command**: `npx opennextjs-cloudflare build`
   - **Deploy command**: `npx opennextjs-cloudflare deploy`
3. 在 **Settings → Variables and Secrets** 新增環境變數（Secret）：
   - `GEMINI_API_KEY` = 您的 Google Gemini API Key
4. 部署完成後，使用手機瀏覽器開啟 Cloudflare 提供的 `*.workers.dev` HTTPS 網址並「加入主畫面」即可使用！

### 方式二：透過 Wrangler CLI 直接部署
```bash
npx wrangler login
npx wrangler secret put GEMINI_API_KEY
npm run cf:deploy
```
