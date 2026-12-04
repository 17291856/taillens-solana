# TailLens（CoinGecko × Superteam「The Long Tail」黑客松）上線與交件 4 步驟指南

> **鎖定賽道**：`Analytics, Data & Media`（前 3 名獎金：**\$3,000 / \$2,000 / \$1,250 USDC**，台灣直接入 Phantom 錢包出金）。  
> **截止時間**：台灣時間 **2026/12/16 07:59**（12/15 23:59 UTC）。  
> **重要提醒**：Superteam Earn 交件可能會消耗你最後 **1 個 credit**，請確認這是你想押的場次再送出。

---

## 第 1 步（選做，強烈建議）：領取免費 CoinGecko Analyst API Key
TailLens 目前**不用任何 Key 就能直接跑真實公開數據**；但免費領活動贈送的 **CoinGecko Analyst Plan Key** 後，限流更寬、速度更穩，評審實測時更不容易碰到 429 限流：
1. 登入 [Superteam Earn](https://earn.superteam.fun/) 找到 **Long Tail: Analytics, Data & Media with CoinGecko Data** 頁面，照活動的 Builder Kit 說明領取免費 Analyst API Key。
2. 拿到後**不要貼進任何程式碼或 GitHub**，只貼到下方第 3 步 Render 的環境變數 `COINGECKO_PRO_API_KEY` 即可（本機測試則可複製 `.env.example` 改名成 `.env` 貼進去，`.gitignore` 已自動排除 `.env`）。

---

## 第 2 步：把 `coingecko-longtail` 推上公開 GitHub Repo
1. 打開 GitHub，建立一個新的 **Public** Repository，例如 `taillens-solana`。
2. 在終端機切到 `C:\Users\Ivan\Desktop\黑客松\coingecko-longtail`，執行：
   ```powershell
   git init
   git add .
   git status
   ```
   *(確認 `git status` 裡**沒有** `.env` 或任何金鑰檔！)*
3. Commit 並推上 GitHub：
   ```powershell
   git commit -m "feat: TailLens Solana long-tail forensics & media dispatch studio"
   git branch -M main
   git remote add origin https://github.com/<你的帳號>/taillens-solana.git
   git push -u origin main
   ```

---

## 第 3 步：一鍵免費部署到 Render（產生評審可點的線上 Demo 網址）
1. 登入 [Render](https://dashboard.render.com/) → 點 **New +** → **Web Service**。
2. 貼上你的公開 GitHub Repo 網址（`https://github.com/<你的帳號>/taillens-solana`）或連結該 Repo：
   - **Runtime**: `Node`
   - **Build Command**: `node -v`
   - **Start Command**: `node server.mjs`
   - **Instance Type**: `Free`
3. 在 **Environment Variables** 加入：
   - `SOLANA_RPC_URL` = `https://api.mainnet-beta.solana.com`
   - `PUBLIC_BASE_URL` = `https://<你的服務名稱>.onrender.com`（建好後補上實際網址再按一次 Manual Deploy）
   - （選填）`COINGECKO_PRO_API_KEY` = `<你的 Analyst API Key>`
4. 部署完成後，打開 `https://<你的服務名稱>.onrender.com` 確認 3 個分頁、圖片卡片、Solana Blink JSON 都正常載入。

---

## 第 4 步：錄 2 分鐘 Demo 影片＋到 Superteam Earn 交件
1. **錄製 Demo 影片**（必須 **3 分鐘內**，建議 2 分 15 秒左右）：
   - 照 [DEMO_VIDEO_SCRIPT.md](./DEMO_VIDEO_SCRIPT.md) 邊操作邊錄（OBS / Loom / Windows 內建螢幕錄影皆可），上傳到 YouTube（設為「不公開 Unlisted」或「公開」）、Loom 或 X。
2. **檢查 GitHub README 截圖**：
   - 確認 `docs/screenshots/` 裡有 2–4 張實機畫面截圖並已推上 GitHub。
3. **前往 Superteam Earn 交件**：
   - 進入 **Long Tail: Analytics, Data & Media with CoinGecko Data** 頁面點 **Submit Now**。
   - 填入：
     - **Live App Link**：你的 Render 網址
     - **GitHub Repo Link**：你的公開 Repo 網址
     - **Demo Video Link**：你的 YouTube / Loom / X 影片網址
     - **說明文字**：直接複製貼上 [SUPERTEAM_SUBMISSION_EN.md](./SUPERTEAM_SUBMISSION_EN.md) 的英文介紹
   - 確認無誤後按 **Submit**（送出前確認有顯示得獎收款錢包為你的 Phantom 地址）。
