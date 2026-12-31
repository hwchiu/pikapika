# PIKADEX 025 • Firebase 匯入包
2026-12-31，適用 hwchiu/pikapika。使用 Firebase Admin SDK 寫入 Firestore Native 與 Cloud Storage。請先解壓，勿使用 Firebase Console 的 Realtime Database JSON 匯入或 gcloud firestore import。

## 離線檢查與安裝
在解壓後的根目錄使用 Node.js 22 與 Bash。npm 安裝需連網。
```sh
sha256sum -c SHA256SUMS --quiet
npm ci --prefix tools --omit=dev
GCLOUD_PROJECT=demo-pikapika node tools/seed.js . --validate
```

## 正式匯入
先建立 Firestore 和預設儲存桶、套用專案存取規則，並在受信任的環境配置有寫入權限的 Application Default Credentials。先以空的測試專案試跑。替換以下兩個值，bucket 不含 gs://。執行會產生雲端用量，並發布型錄。
```sh
unset FIREBASE_CONFIG FIRESTORE_EMULATOR_HOST FIREBASE_STORAGE_EMULATOR_HOST STORAGE_EMULATOR_HOST
export GCLOUD_PROJECT='YOUR_PROJECT_ID'
export BUCKET='YOUR_BUCKET_NAME'
CONFIRM_PROJECT="$GCLOUD_PROJECT" node tools/seed.js .
CONFIRM_PROJECT="$GCLOUD_PROJECT" node tools/verify.js
```
若使用原始碼專案，亦可將整包解壓到 private/，編譯 functions 後使用專案既有 npm run seed -- private，兩種方式擇一。

## 內容與重跑
catalog.json 對應 products 1909 筆。references.json 對應 productSources 125 筆，另存 catalog/references.json。工具建立 releases 6 筆、sources 3 筆，以及 catalogVersions、public/current 和 catalog/index/。圖片由工具依 ID 從 p/ 或根目錄 PNG 上傳到 catalog/img/。未關聯的原始檔不會上傳。發售資訊僅含既有京都與香港紀錄，並非即時庫存。圖片與資料權利歸各權利人，發布前確認授權。
重跑保留同 ID 文件，更新同路徑原始圖片及參考檔，建立新版搜尋索引。不匯入使用者、私人收藏或憑證。非原子操作，既有專案先備份。驗證程式預期這批商品都仍公開可見。
