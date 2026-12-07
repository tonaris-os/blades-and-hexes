# 《刃與咒》Codex 專案規範

## 自動發布規範

1. 每次完成使用者要求的功能新增、數值調整或 Bug 修復後，核對目前專案的 Git 狀態，以及 `origin` 的推送目標是否為《刃與咒》的 GitHub 儲存庫。
2. 確認變更可發布、Git 已綁定正確的 `origin`，且目前位於 `main` 後，任務結束前主動執行一次 `npm run deploy`。此指令先執行 `npm run build`。打包通過後執行 `git add .`、有變更時以 `chore: auto update blades-and-hexes` 提交，最後執行 `git push origin main`。
3. 打包失敗時先修復，再重新執行發布。Git 步驟失敗時依實際錯誤處理，推送成功後才回報已發布。使用者要求唯讀或暫緩發布時，依當次指示執行。
4. 確認推送成功後，在回覆結尾寫「✅ 已通過打包測試並自動推送至 GitHub」，並回報 Vercel 的實際狀態。若已確認正式網址更新，附上網址。尚無 Vercel 結果時，標明部署狀態待確認。
