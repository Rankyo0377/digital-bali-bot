
# 新手零基礎教程（Discord 積分 + 模糊搜索 Bot）

## A. 在 Discord Developer Portal 建 Bot
1. 打開 https://discord.com/developers/applications → New Application
2. 左側選「Bot」→ Add Bot
3. 在 Bot 頁面打開「MESSAGE CONTENT INTENT」
4. 點「Reset Token」複製 Token（很重要）
5. 左側 OAuth2 → URL Generator：Scopes 勾選 `bot` 和 `applications.commands`；
   Bot Permissions 勾選：Read Messages/View Channels, Send Messages, Read Message History, Add Reactions
6. 用生成的連結把機器人邀請進你的伺服器
7. 在 Discord 用戶設定 → 進階 → 打開「開發者模式」，右鍵伺服器圖示 → 複製伺服器 ID（Guild ID）

## B. 本地運行
```bash
# 1) 安裝依賴
npm install

# 2) 建立並填好 .env
cp .env.example .env
# 打開 .env 填入 DISCORD_TOKEN 與 GUILD_ID

# 3) 啟動
npm run start
```

成功後，在你的伺服器輸入：`/points me`、`/leaderboard`、`/search q:關鍵詞`。

## C. 常見問題
- 看不到指令：機器人剛啟動 10~60 秒後才會同步指令；或重啟一次。
- 搜不到歷史：這個版本只索引啟動後的新消息；要索引舊消息需額外抓取歷史訊息後入庫。
- 權限錯誤：確認機器人在頻道有讀/寫/讀歷史權限。

## D. 升級方向
- 週榜/月榜、勳章任務
- 連接 Notion/Google Sheets 做知識庫
- 語義搜索：Embeddings + 向量資料庫（PgVector / sqlite-vec / Qdrant）
