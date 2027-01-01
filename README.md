# PIKADEX 025

Traditional Chinese Pikachu plush catalog and private collection tracker. React, TypeScript, Vite, Zustand, Firebase Auth, Firestore, Storage, Hosting and second-generation Functions. This is an unofficial collector project.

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

The first version embeds brand, series, tags and identifiers and groups variants with family IDs. One verified offer is stored per product. A missing collection document means unreviewed. Only server transactions update quantities. The browser reads only owner subcollections and public catalog files. Admin status comes from an Auth custom claim.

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
