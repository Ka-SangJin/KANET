# KANET STEP 102–107: Cloud persistence and operations

## Scope and data model

The existing localStorage stores and gameplay modules remain the source of truth for local gameplay. Cloud backup is optional and manually initiated from the title screen. There is no automatic cloud sync, merged progress, account login, leaderboard, or server-authoritative reward system. The Redis archive holds one encrypted revision per recovery code and environment; it is not a queryable relational database of reviews or missions.

Included keys (raw JSON retained):
- `router-academy-profile` — avatar, nickname, day, money.
- `router-academy-office-v1` — position/map, time, condition, economy, NPC, home and related RPG state.
- `router-academy-v1` — work-mode experience, completed missions, labs.
- `router-academy-quests-v1` — fixed quest state.
- `router-academy-dynamic-missions-v1` — dynamic missions, lab state.
- `router-academy-reviews-v1` — work review history.
- `router-academy-practice-v1` — standalone CLI practice progress.
- `kanet-academy-v1` — learning progress.
- `kanet-practical-history-v1` — practical sessions and exams.

Other browser keys, cookies, environment variables, logs and secrets outside these game saves are not read. Virtual lab credentials inside game state are encrypted along with the backup. Do not put real credentials into the simulator.

### Schema and migrations

Snapshot v2: `{ schemaVersion: 2, createdAt: <epoch ms>, entries: { <allowlisted key>: <JSON string or null> } }`. `null` explicitly marks absence. A key missing from older snapshots is not touched during restore. Snapshots reject unknown keys, malformed data, incompatible formats and oversized payloads.

Compatibility migration 1 → 2: read a v1-format object `{schemaVersion:1,savedAt,storage}` (or `createdAt`) and migrate `storage` to `entries`. This is an explicitly supported compatibility schema, not a claim that v1 cloud storage was previously deployed. The existing game's own save schema versions are preserved. Unknown future snapshot versions stop safely.

Envelope v1: `{version:1,alg:"A256GCM",iv:<base64url>,data:<base64url ciphertext+tag>}`. A randomly generated 256-bit recovery code is used with HKDF-SHA-256, separate context labels for the AES-GCM key and bearer token, fresh 96-bit IVs, and authenticated envelope domain data. Only the derived capability token is sent in the Authorization header; the original code and AES key never travel to Redis. The server uses the SHA-256 hash of the capability token as the storage key. No recovery code is stored automatically. Losing it prevents decryption; anyone obtaining the code can access its backups. This is a bearer-capability design, not user-account identity or a security audit. An injected or compromised client script could access data before encryption.

Cloud archives use `kanet:cloud:v1:archive:<local|deployed>:<token hash>`, plus an active-archive index and bounded rate counters. A revision is a random opaque 32-hex string, not a user ID. Writes/deletes compare the expected revision atomically in Redis; stale writes yield 409. Retention: 180 days after the last successful write. Read does not extend retention. Local development and deployed archives are isolated. Preview and production Vercel functions use the deployed scope when they share the same Redis configuration. Cap: 48 active archives across both scopes; 1.5 MiB cleartext budget, approximately 2 MiB encrypted request. Local files support a larger 8 MiB cleartext budget. Current limits are app-defined, not provider quotas. A full archive is rejected without partial truncation. Anonymous backup creation is bounded by these caps, but public endpoint quota exhaustion remains possible; account-based auth would be required for a larger public service.

## HTTP contract

`POST /api/cloud-save` with `Content-Type: application/json`, `Authorization: Bearer <derived lowercase 64-hex token>`. No query credentials or permissive CORS. Cross-origin browser requests rejected. LAN preview denies cloud access. The local HTTP server and Vercel function use the same handler.

| action | body fields (in addition to action) | success result |
|---|---|---|
| head | none | revision, updatedAt, expiresAt |
| read | none | metadata plus envelope |
| write | expectedRevision (null on create), envelope | new revision and metadata |
| delete | expectedRevision | deletion acknowledgement |

All successful responses include `success:true, code:"OK", scope`. Errors include `success:false, code, error`. Examples (tokens omitted): `{"action":"head"}`, `{"action":"write","expectedRevision":null,"envelope":{...}}`. Error cases:

- 400 INVALID_REQUEST / INVALID_JSON / INVALID_ENVELOPE
- 401 UNAUTHORIZED
- 403 ORIGIN_REJECTED
- 404 NOT_FOUND
- 405 METHOD_NOT_ALLOWED
- 409 REVISION_CONFLICT
- 413 SAVE_TOO_LARGE
- 415 UNSUPPORTED_MEDIA_TYPE
- 429 RATE_LIMIT (Retry-After seconds)
- 502 CLOUD_CORRUPT
- 503 CLOUD_UNAVAILABLE / CAPACITY_LIMIT / LAN_PREVIEW
- 500 INTERNAL_ERROR

Global limits: 50 requests/minute, 400/day and 12/minute per token; fixed windows start at first use. Cloud errors never trigger automatic local deletion. If restore fails partway, the client restores original allowlisted values; a secondary rollback failure is reported explicitly. Title-only restore requires confirmation and compares local state before applying. Close other game/lab tabs before restoring; localStorage transactions across separate tabs are not fully atomic.

`POST /api/gemini`: existing JSON responses, provider prompt validation, AI usage limits and offline fallback remain unchanged. Both endpoints add `X-KANET-Request-Id`, `X-KANET-Error-Code`, and `Server-Timing` headers to normal measured responses. Gemini's existing reason codes remain backward compatible. Headers expose stable codes such as AI_DAILY_LIMIT, AI_MINUTE_LIMIT, AI_UPSTREAM_RATE_LIMIT, AI_LIMITER_UNAVAILABLE, TIMEOUT, INVALID_REQUEST, SERVICE_UNAVAILABLE and UPSTREAM_ERROR. Vercel platform-level rejects may occur before the handler and are not under app control.

## Offline behavior and verification

PWA precache includes `src/cloud-schema.mjs`, `src/cloud-save.mjs`, `src/cloud-save-ui.mjs`. The worker excludes API paths; cloud requests use cache no-store and no cookies. Offline local backup/import works in HTTPS or localhost supporting Web Crypto. HTTP LAN preview does not promise cryptographic backup support. No offline request queue; cloud save is explicit. Missing Redis credentials return 503, never fake persistent success. Normal game stores are not changed by cloud failures.

Focused tests: `tests/cloud-step102-107.test.mjs` covers local round-trip, encryption/tampering, size limits, wrong code, restore rollback, revision conflicts with mocked Redis, authorization and size checks, rate-limit response, structured metrics, PWA manifest and offline fallback. Existing API/store/PWA tests run separately as part of the step verification. Mocked time/Redis results are not production benchmarks. Actual browser and smartphone offline checks remain final-release tasks.

## Real-server smoke test (explicit opt-in)

From Windows PowerShell in the project:

`node --env-file=.env.local tools/cloud-smoke.mjs`

This exercises real Redis Lua using a random 90-second isolated smoke archive, test-only data, and deletes it upon completion. Does not read actual browser saves or print credentials. It consumes a few Redis calls. Do not run it if you do not intend to use the configured Redis service. Local and deployed endpoint verification should also be performed from the title screen; the smoke directly checks persistence, not Vercel deployment or browser integration.

## Operational evidence

Both HTTP APIs emit `[KANET METRIC] <JSON>` with endpoint, operation from a fixed set, status, code, durationMs, request ID and timestamp. No payload, URL query, IP address, bearer token or recovery code is logged. Runtime logs can be aggregated with:

`npm.cmd run start:ai | Tee-Object -FilePath "$env:TEMP\KANET-server.log"`

After exercising the APIs and stopping the server:

`node tools/ops-report.mjs "$env:TEMP\KANET-server.log"`

Use the Vercel function log export separately for deployed traffic. Report contains request count, success count, rate-limit blocks and nearest-rank p50/p95 latency per endpoint. Retain relevant reports for capstone evidence, with collection environment and timestamp; do not label unit-test metrics as actual network latency. The verification file generated after focused tests records build manifest, test exit status, and mocked metrics. No external credentials or actual play data.

## Reference documentation

- Web Crypto API / AES-GCM parameters: https://developer.mozilla.org/en-US/docs/Web/API/Web_Crypto_API and https://developer.mozilla.org/en-US/docs/Web/API/AesGcmParams
- Upstash EVAL: https://upstash.com/docs/redis/sdks/ts/commands/scripts/eval
- Vercel Function limitations: https://vercel.com/docs/functions/limitations