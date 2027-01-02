# Pikadex 025｜皮卡丘娃娃與分店徽章圖鑑

![Pikadex 圖鑑｜這一隻，我有了嗎？](docs/posters/catalog.webp)

Pikadex 是給皮卡丘絨毛娃娃收藏家的非官方繁體中文圖鑑。逛店時可以用條碼確認自己有沒有這一款，幫朋友代購前可以查看對方分享的願望，回家後還能記下每隻娃娃放在哪裡。

**[開啟 Pikadex](https://pikadex-025-hwchiu.web.app/)** · [免登入體驗收藏旅程](https://pikadex-025-hwchiu.web.app/#trial) · [開發與本機測試](#local-verification)

## 切換兩本圖鑑

在「我的圖鑑」標題旁點「娃娃」或「徽章」。例如在娃娃搜尋「京都 和服」，再切到徽章查「東京灣」。切回娃娃時會保留本次的搜尋、篩選與頁次。下次開啟會記住上次看的分冊。

- **娃娃收藏館**　在「我的收藏」直接點展示台上的娃娃，再從收藏中選一款替換。選到台上另一隻時，兩隻會互換位置。點「查看這款」可開啟商品詳情。點選主題選輯找缺款，從「我的成就」排列珍藏 Top 10。點「全部收藏」可回到清單。
- **分店徽章護照**　收錄 1998–2026 年的 44 款常設店徽章與 3 筆延伸收藏。可搜尋「台北 快龍」、「東京灣 2024」或「快閃店」。點選地圖上的日本地區或分店按鈕查看歷代款式。同一款兩枚算一款、兩枚。親自到訪另行登記，收到代購徽章不會增加到訪次數或娃娃旅程進度。
- **好友分享**　在好友圈選擇分冊，打開好友設定後勾選願望或圖鑑，並預覽對方能看到的內容。既有好友的徽章分享預設關閉。

[雙圖鑑資料結構與測試方式](docs/dual-books.md)

## 第一次使用

1. **找一款娃娃。** 在「圖鑑」輸入名稱、造型、地區或條碼。試試搜尋「京都 和服」，再用「類型」篩出吊飾。若有多個版本，點進商品詳情核對款式與條碼。
2. **記下收藏或願望。** 已經擁有就點商品卡右上角的「＋」，右上角會出現勾選標記。想留待以後購買就點右下角的愛心。兩種標記可以同時保留。
3. **登入同步。** 瀏覽圖鑑與發售情報不需登入。第一次儲存時，可用 Google 登入，或選「建立帳號」以電子信箱註冊。換裝置時請使用同一個帳號。
4. **找到下一站。** 點頁首的藍色背包進入「我的旅程」。每新增 5 款從未登錄過的娃娃，就能獲得一件紀念品。

## 從主選單找功能

| 我想做什麼 | 在哪裡操作 |
| --- | --- |
| 確認某款有沒有買過 | 在「圖鑑」搜尋後，切換「已收藏」「未擁有」或「待盤點」。已確認沒有的款式可在詳情點「標記未擁有」，還沒確認的留在「待盤點」。 |
| 查開賣時間與購買方式 | 進入「發售情報」，切換「近期公告」「待核實」與「歷史紀錄」。有公告的商品可查看日期、通路、預購條件及原始連結。實際時間與供貨以官方公告為準。 |
| 整理下次想買的款式 | 在「願望清單」查看已按愛心的商品，再點一次愛心就能移除。 |
| 記錄同款的多隻娃娃 | 點商品圖，展開「我的實物紀錄」，點「新增一隻」。每隻可分別編輯位置、價格、保存狀態與備註。 |
| 取消收藏 | 點卡片右上角 ✓ 或詳情頁的「已收藏」。單件且沒有額外紀錄可直接取消。有照片或備註時會先確認，多件時可選一件或整款。 |
| 復原 | 在提示出現時點「復原」。提示消失後，已封存的娃娃仍可從商品詳情的「收藏歷史」逐隻恢復。徽章重新收藏會保留取得日期與故事。 |
| 幫朋友代購 | 在「好友圈」查看「好友願望」、管理「我的好友」，或追蹤「代購進度」。 |

**收藏款式、實物數量和旅程進度怎麼算？** 同款買了兩隻，算 1 款收藏、2 隻實物，旅程前進 1 步。新款首次加入後有 8 秒緩衝，期間取消不會增加旅程進度。日後移除這款的所有實物，已取得的旅程紀念品仍會保留，重新加入同款也不會重複計分。

## 加好友與代購

![Pikadex 好友圈｜替好友帶回心願](docs/posters/friends.webp)

1. **交換名片。** 在「好友圈」設定公開暱稱並建立名片。可以分享 12 位好友代碼、邀請連結或 QR Code。收到邀請的人點「新增好友」，輸入代碼、貼上連結或掃描 QR Code，核對暱稱後送出申請。
2. **設定分享範圍。** 對方在「我的好友」接受後，雙方各自在好友頁選擇是否分享「願望清單」與「圖鑑狀態」。兩項預設都關閉，可隨時更改。實物照片、價格、數量和備註保持私人。
3. **在店裡查詢。** 開啟「追蹤好友」後，可在商品詳情查看對方允許分享的狀態。若對方已分享願望清單，也能從「好友願望」搜尋商品。看到「收藏未分享」或「尚未確認」時，請先詢問對方，別當成「未擁有」。
4. **確認後再買。** 從「好友願望」選擇商品與好友，點「詢問代購」並「送出詢問」。等對方「同意代購」後再購買。買到後由代購者「標記為已買到」，最後由收件人「確認收貨」。App 只記錄進度，付款及交付由雙方自行安排。

## 收藏旅程｜皮卡丘之森

![Pikadex 收藏旅程｜下一站，皮卡丘之森](docs/posters/journey.webp)

點頁首背包，預設會看到「全島」地圖上的八座道館。點地名進入指定道館，或點「查看路線」前往目前選取的道館。拖曳或放大地圖可以查看細節，點「全島」回到總覽。深藍色站點代表已抵達，黃色是下一站。點左上角箭頭可返回原頁。

| 每座道館的進度 | 紀念品 | 第一館「初遇草原」 |
| --- | --- | --- |
| 第 5 款 | 印章 | 草原日出 |
| 第 10 款 | 貼紙 | 旅行背包 |
| 第 15 款 | 印章 | 林間木橋 |
| 第 20 款 | 徽章 | 萌芽 |

- **回顧旅程**　在「旅行護照」查看每館的四件紀念品，或到「徽章盒」查看八枚徽章。累計 160 款即可開啟「地區完成認定證」。既有收藏會計入進度，沒有首次登錄日期的款式會標示為「既有收藏回顧」。
- **製作明信片**　點已取得的紀念品，選「分享明信片」。背面會列出這一站的五款娃娃，可加上留言、署名或取得日期。選擇 4:5、9:16 或 1:1 後，點「儲存圖片」或「分享」。每次只輸出目前顯示的一面，分享前請確認預覽。
- **先試玩**　開啟[獨立體驗](https://pikadex-025-hwchiu.web.app/#trial)，點「模擬登錄第 20 款」領取第一枚徽章。也可以把模擬進度切到 159 款，再登錄一款查看完成認定證。點「退出體驗」即可回到自己的旅程，模擬操作不會改動收藏。

## 備份與匯入

在「我的帳號」選「匯出收藏與實物紀錄」，將 `PIKADEX.json` 存放在私人位置。要合併資料時，選「匯入收藏狀態與願望清單」，載入 JSON，核對可合併和略過的筆數，再點「確認合併」。

**匯入只合併收藏狀態與願望清單**，會保留既有收藏狀態，不會還原實物細節、照片或原始旅程日期。

---

Traditional Chinese Pikachu plush catalog and private collection tracker. React, TypeScript, Vite, Zustand, Firebase Auth, Firestore, Storage, Hosting and second-generation Functions. This is an unofficial collector project.

## Pikadex Design System v2.0

設計新畫面、擴充地區或製作宣傳素材前，先查看[設計與驗收流程](.agents/skills/pikadex-journey/SKILL.md)。專案保留 `$pikadex-journey` 呼叫名稱。

- [品牌與介面規格](.agents/skills/pikadex-journey/references/design.md)涵蓋搜尋、收藏、好友代購、全島地圖與刺繡海報。
- [視覺母版索引](.agents/skills/pikadex-journey/references/sources.md)列出基準版本的原圖、元件與程式路徑。
- [驗收表](.agents/skills/pikadex-journey/references/review.md)提供固定進度樣本、材質檢查、退修條件與實測方式。

在支援的工具中可輸入 `$pikadex-journey 請檢查微風湖畔在 320 px 寬度時的地名、路徑和首尾站，列出證據及待修項目。`

## Local verification

Use Node 22.12+, npm, Bash and JDK 21 or 25. Run from the repository root.

```sh
npm ci
npm ci --prefix functions
npm ci --prefix frontend
VITE_EMULATORS=1 npm run build
npm test
```

The integration tests use the real Firebase callable HTTP handlers on a loopback Express server plus Auth, Firestore and Storage emulators. They do not require credentials. Use npm run emulate for the full CLI when Unix sockets are available.

For full catalog verification, extract the separate PIKADEX-seed.zip into private/ (catalog.json, references.json, p/, 2.png, 7.png directly inside). The historical customer data is not in the package. Do not commit third-party media or credentials.

```sh
CHROME_PATH=/usr/bin/chromium npm run test:full
# Include live discovery and replay against the disposable emulator
LIVE_TEST=1 CHROME_PATH=/usr/bin/chromium npm run test:full
```

To browse, start npm run emulate after the emulator build. In another shell run (source scripts/env.sh && npm run seed -- private), then open http://127.0.0.1:5000. Use an Auth emulator account. No production accounts or credentials in tests.

## First production deployment

1. Create a dedicated Blaze project, Firestore Native database, default Storage bucket and Web App. Select Tokyo for regional resources. Enable Google and email/password authentication and authorize the Hosting domain. Configure budgets and API quotas. Grant deployment and runtime identities only their required roles. The application service identity needs access to its database, bucket and user management. Use a separate least-privileged scheduler identity where possible.
2. Confirm permission to publish media, replace or omit unlicensed images before public access. Public catalog indexes and images are intentionally readable. Configure bucket CORS for approved Hosting origins for browser reads. See cors.example.json. Keep private data outside catalog/.
3. Use Application Default Credentials and Firebase CLI login in a trusted deployment shell. Set GCLOUD_PROJECT and BUCKET to the actual project ID and bucket name. Set VITE_FIREBASE_CONFIG to the JSON web configuration. Never use VITE_EMULATORS in production. Confirm that emulator environment variables are unset.
4. Build and deploy rules first, then seed and deploy. Seed refuses a production target unless the project is explicitly confirmed. Seed runs preserve existing product documents. Uploading the pack again refreshes original media. The existing website remains independent.

```sh
npm run build
npx firebase deploy --project "$GCLOUD_PROJECT" --only firestore,storage
CONFIRM_PROJECT="$GCLOUD_PROJECT" npm run seed -- private
npx firebase deploy --project "$GCLOUD_PROJECT" --only functions,hosting
# After the owner has registered, grant the verified UID admin access, then sign in again
CONFIRM_PROJECT="$GCLOUD_PROJECT" npm run seed -- admin "$OWNER_UID"
```

5. Verify the scheduled function in Cloud Scheduler, manual discovery in the admin panel, sign-in, media, and two-account isolation. Migrate each person's own JSON from the old site's footer via 我的帳號. The importer merges statuses and wishes and leaves existing decisions in place. V3 exported item details are archival, not restored by the status importer. Photos are not embedded in JSON. Different origins cannot transfer localStorage automatically.

## CI and release

CI tests pushes and pull requests without production secrets. The deployment workflow stays inactive until repository variable FIREBASE_DEPLOY_ENABLED is true. Configure a GitHub production environment restricted to main with repository variables FIREBASE_PROJECT_ID, GCP_PROVIDER and GCP_DEPLOY_ACCOUNT, and environment secret FIREBASE_CONFIG. Use Google Workload Identity Federation bound to this repository and branch. The job tests before obtaining credentials. Private seed uploads are a separate trusted operation and never run on a public PR.

## Data model

| Document path | Responsibility |
| --- | --- |
| products/{id} | Stable catalog ID, family, name, aliases via title/original, tags, identifiers, country, dates, media path, publication |
| releases/{productId} | Current verified sale time, method and source per product |
| users/{uid} | Membership and lifecycle |
| users/{uid}/collections/{productId} | Status 0 unknown, 1 owned, 2 missing, count and wishlist flag |
| users/{uid}/items/{itemId} | Physical copy, condition, acquisition, storage, notes and photo path |
| users/{uid}/wishlist/{productId}, imports/{id} under user | Derived wishlist and import receipts |
| sources/{id}, discoveryRuns/{id} | Adapter switches, monitoring and retry state |
| candidates/{id}, productSources/{id} | Pending discoveries and supporting evidence |
| auditLogs/{id}, mergeHistory/{id} | Review decisions and candidate associations |
| public/current, catalogVersions/{version} | Pointer to immutable search indexes in Storage |

The first version embeds brand, series, tags and identifiers and groups variants with family IDs. One verified offer is stored per product. A missing collection document means unreviewed. The full build uses authenticated callables for plush quantities. Spark and pin changes use owner-scoped Firestore transactions. The browser reads only owner subcollections and public catalog files. Admin status comes from an Auth custom claim.

## Weekly updates

Monday 06:00 Asia/Taipei. Three adapters cover PikaLibrary's full sitemap including historical additions, Banpresto's Pikachu feed and recent Japanese official goods announcements. The first Monday expands the official article sample. Coverage is bounded by source availability and the upstream list. Additional Asian markets, overseas manufacturers, image licensing, and multi-channel release history require further work. No live inventory inference.

Run keys, a lease, stable candidate IDs and exact identifier checks prevent simple replays. Ambiguous products require review. A successful scan can legitimately yield zero matches. Inspect source failures and pending records under 我的帳號 → 管理後台. Recover a failed publication using 重建索引. Changing the catalog pointer does not alter private records. Public snapshots remain cached, so never put private data in catalog documents.

## Phase 1.1 · 好友圈

Both builds use Firebase Auth and Firestore directly. Release the matching rules (`firestore.spark.rules` for Spark, `firestore.rules` for Functions) with the web client. Include the updated account deletion function for Functions deployments. No new secrets, external QR service, or profile migration are needed. Existing members create a public nickname on first use. Camera scanning requires a secure context. An uploaded QR image, a pasted 12-digit code or a same-site invitation URL also work.

| Firestore path | Visibility and lifecycle |
| --- | --- |
| collectors/{uid} | Owner only. Nickname, active code and invitation switch. |
| friendCodes/{code} | Exact authenticated lookup only. A rotation atomically retires the old code and preserves existing relationships and pending invitations. |
| friendships/{sender}~{recipient} | Two participants. Seven days to accept, enforced by server time. Clients remove expired requests on sync. Each side controls only its own sharing mask (1 wishes, 2 catalog, 3 both, default 0) and follow flag. |
| circleViews/{uid}/parts/{wishes or catalog} | Readable by the owner and individually authorized friends. Only product IDs mapped to true or status 1/2. An absent status means unknown. Source records stay private. |
| blocks/{uid}/people/{peer} | Owner only. Blocking removes the edge in the same batch. Unblocking does not restore it. |

The client refreshes the two views when sharing is enabled and while the owner's client is connected. Imports or changes made outside the app may appear only on the owner's next sync. The two view documents are intended for the current catalog size. Monitor document size and reads before expanding. Followed friends appear in item details and the combined shopping list. The standalone Site uses local demo identities and simulated purchase progress only. It cannot invite real accounts.

Run `npm test` for both rulesets and `npm run test:full` with the seed described above for the browser flow. The two-context browser check covers an invitation across registration, local QR image decoding, a pending badge, acceptance, a scoped grant and immediate revocation. Before production, check camera and native sharing on physical devices and review abuse controls for public registration.

### Friends dashboard

The wish feed includes followed friends who share their wish list. It groups results by product ID, limits thumbnails to three per product, and shows up to four shortcuts plus the number of remaining eligible friends. Pins take precedence over recent selections. Named groups, recent selections and pins are private to this browser and account. The picker never grants access to collection data.

Both deployments require the updated Firestore rules with this client. The accepted friendship stores a map of purchase requests by direction and product. The shopper can ask, cancel or mark bought. Only the recipient can agree, decline or confirm delivery. An agreed order must be marked bought before receipt. Deleting or blocking the friendship also removes its purchase history. No payments or messaging integrations are involved. The browser test exercises two accounts through the lifecycle.
