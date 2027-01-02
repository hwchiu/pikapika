# 雙圖鑑資料與驗收

## 執行方式

Spark 與 Functions 版使用同一份前端分冊資料。娃娃沿用既有型錄與商品 ID。分店徽章及主題選輯使用版本庫中的 frontend/src/pins.json 和 plushSets.json，隨 Hosting 發布。分店地圖為示意圖，底圖取自 [JPN.geo.json](https://github.com/johan/world.geo.json/blob/master/countries/JPN.geo.json)，不提供導航。四張實物照片來自各筆 sourceUrl 對應的 Pokémon 官方商品頁，圖片權利屬原權利人。無實物照時顯示待補。

資料更新先核對官方發售頁、分店 ID、日期、課稅方式和限定證據。新分店也要在 books.tsx 加入地區及示意座標。標價為歷史紀錄。初版各店各一款，未涵蓋所有分店與歷代徽章。選輯分母只涵蓋所列版本。

## Firestore

| 文件 | 資料與用途 |
| --- | --- |
| users/{uid}/collections/{id}、items/{id} | 原娃娃狀態及實物。只有娃娃計入旅程 |
| users/{uid}/pinCollection/{pinId} | status 0 待確認、1 收藏、2 未擁有。quantity 0–999，like、acquired、notes。交易更新數量 |
| users/{uid}/visits/{branchId} | visited 為 true。取消到訪刪除文件，和持有狀態無連動 |
| users/{uid}/showcases/plush | cover 最多三個商品 ID，rank 最多十個。顯示時檢查是否仍擁有 |
| friendships/{pairId} | ma、mb 保留娃娃授權，pa、pb 為徽章授權。缺值視為零。位元 1 願望、2 圖鑑、3 兩者。追蹤與好友關係跨冊共用 |
| circleViews/{uid}/parts/{part} | 娃娃 catalog、wishes，徽章 pinCatalog、pinWishes。只投影狀態或願望。新增授權與快照同批提交 |
| centers、centerPins、plushSets | 可選的伺服端對照表。只由 Admin 匯入，前端不讀取草稿資料 |

兩種部署均透過 Firestore SDK 及規則同步新增的私人資料。保留 Functions 版既有娃娃寫入方式。部署需同時更新對應規則。既有帳號不需搬移，首次寫入才建立新資料。Spark 刪除帳號會清除新增文件，完整版沿用遞迴刪除。帳號匯出 JSON 的 books 欄位包含徽章、到訪、展示設定，匯入介面仍只支援娃娃狀態及願望。

## 可選的伺服端建表

在專案根目錄先建置 functions。執行 npm run seed:books -- --validate 僅驗證清單。若需要在測試專案建立對照資料，設定 GCLOUD_PROJECT 與 Admin SDK 憑證，再以 CONFIRM_PROJECT 等於目標專案 ID 執行 npm run seed:books。會在一筆交易內補建缺少的 9 個分店、9 個徽章與 4 個選輯。已存在的文件包括同 ID 草稿均保留，需另行審核。此工具不寫個人資料，不會發布 Hosting。

## 驗收

- 安裝根目錄、frontend、functions 依賴，在根目錄執行 npm run build 及 npm test。
- 完整瀏覽器流程需將既有娃娃包解壓至 private/，設定 CHROME_PATH 為 Chromium 執行檔並執行 npm run test:full。
- Spark 版以 scripts/prepare-spark-catalog.mjs 產生本機型錄，VITE_EMULATORS=1 和 VITE_SPARK_MODE=1 建置。使用 firebase.spark.json 規則，啟動 Auth、Firestore、Hosting 模擬器，依序執行 node scripts/books-browser.cjs 和 node scripts/browser.cjs。
- 分冊選擇保存在裝置。各頁搜尋、篩選、頁次於本次使用中分別記憶。390 px 寬的圖鑑搜尋欄頂端維持原位置 168 px。系統偏好減少動態時不播放滑動動畫。
