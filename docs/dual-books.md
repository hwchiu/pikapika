# 雙圖鑑資料與驗收

## 執行方式

Spark 與 Functions 版使用同一份前端分冊資料。娃娃沿用既有型錄與商品 ID。分店徽章及主題選輯使用版本庫中的 frontend/src/pins.json 和 plushSets.json，隨 Hosting 發布。分店地圖為示意圖，底圖取自 [JPN.geo.json](https://github.com/johan/world.geo.json/blob/master/countries/JPN.geo.json)，不提供導航。四張官方商品圖沿用既有檔案。另有 48 張商品照透過 PokéPins 原站網址載入，未將第三方照片存入版本庫。圖片權利屬原權利人，外部圖片無法載入時顯示待補。

截至 2027-01-02，常設店含已結業店，38 款店徽與 6 款開幕或週年紀念章。另收新加坡角色套組 1 筆和倫敦快閃店 2 筆。套組按商品計，廣島 2025 年只換背卡。型錄並非全球官方總表。參考 [日本歷代](https://pokemonpin.com/center/)、[海外](https://pokemonpin.com/oversea-exclusive-pc/)、[活動](https://pokemonpin.com/oversea-events/) 與 [Folio](https://folio.fyi/blog/pokemon-center-exclusive-pins)。

保留原 9 個商品 ID。branchId 共用到訪紀錄，商品 ID 分開記錄持有。officialProduct 表示官方商品頁，officialContext 只說明分店背景，references 為補充來源。明文限定只計 branch_only。歷史售價依 currency 顯示，未查明的日期只顯示年份。新日本區域需補地圖座標。新增國別應同步更新兩份 Firestore 規則與匯入驗證，先發布規則再上 Hosting。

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

在專案根目錄先建置 functions。執行 npm run seed:books -- --validate 僅驗證清單。若需要在測試專案建立對照資料，設定 GCLOUD_PROJECT 與 Admin SDK 憑證，再以 CONFIRM_PROJECT 等於目標專案 ID 執行 npm run seed:books。會在一筆交易內補建缺少的 22 個分店、47 筆徽章與 4 個選輯。已存在的文件包括同 ID 草稿均保留，需另行審核。此工具不寫個人資料，不會發布 Hosting。

## 驗收

- 安裝根目錄、frontend、functions 依賴，在根目錄執行 npm run build 及 npm test。
- 完整瀏覽器流程需將既有娃娃包解壓至 private/，設定 CHROME_PATH 為 Chromium 執行檔並執行 npm run test:full。
- Spark 版以 scripts/prepare-spark-catalog.mjs 產生本機型錄，VITE_EMULATORS=1 和 VITE_SPARK_MODE=1 建置。使用 firebase.spark.json 規則，啟動 Auth、Firestore、Hosting 模擬器，依序執行 node scripts/books-browser.cjs 和 node scripts/browser.cjs。
- 分冊選擇保存在裝置。各頁搜尋、篩選、頁次於本次使用中分別記憶。390 px 寬的圖鑑搜尋欄頂端維持原位置 168 px。系統偏好減少動態時不播放滑動動畫。

### 私人離線圖檔驗收

將 Pikadex_World_Pins.zip 內的 photos 目錄複製為 frontend/src/pin-photos，再建置。Vite 會優先使用與商品 ID 同名的照片，廣島另讀取 -2025 背卡版本。可設定 PIN_ARCHIVE_TEST=1 檢查切換後圖片可解碼。此目錄已被 Git 忽略，但圖片仍會進入本機建置產物。公開部署請使用乾淨的 checkout，先確認圖源使用權限。無本機照片的版本直接連回圖源，原站擋圖或斷線時會顯示待補。
