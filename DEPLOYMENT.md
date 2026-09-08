# FlowDesk: $0 manual deployment

## Repository preparation versus manual actions

```text
User -> Vercel Hobby frontend (React Router SSR)
     -> Render Free backend -> MongoDB Atlas Free (M0)
Render -> Resend Free
GitHub Actions -> protected reminder trigger on Render -> Atlas
```

This repository prepares configuration/code only. No external account, service,
deployment, DNS record, production secret or purchase has been created.
Docker is optional and is not a deployment blocker. Keep existing Dockerfiles and
systemd units for other environments; do not activate the timer alongside Actions.

**Sending-domain prerequisite:** Resend Free needs a domain you control to email
other users. Vercel/Render provider subdomains cannot serve as your verified sending
domain. Use an existing domain or a legitimately delegated subdomain with DNS access.
Without one, public signup/reset/invitation email is blocked under strict $0 rules.
Do not buy a domain, disable verification or use the restricted test sender to hide
this requirement. Domain ownership/renewal costs are separate from free hosting.

## Exact manual deployment order

1. Atlas: select **Free/M0**, not Flex/trial. Create cluster, database user and URI
   as described below. Network access is completed when Render's ranges are known.
2. Resend: select transactional **Free**, verify an existing sending domain,
   publish the supplied SPF/DKIM/sending records, then obtain a sending-only key.
3. Generate distinct JWT and reminder secrets locally. Store privately; never commit.
4. Choose a stable Vercel production project origin. Backend `FRONTEND_URL` can
   reference this intended URL before the frontend exists.
5. Render: connect repo/main as **Web Service / Node / Free**. Root `backend`;
   build `npm ci --omit=dev`; start `npm start`; health `/health`;
   `NODE_VERSION=22.23.2`. Enter backend variables from the table below.
6. Render service **Connect > Outbound**: allowlist all displayed CIDRs in Atlas
   Network Access. Do not use permanent `0.0.0.0/0`. Redeploy if the initial attempt
   failed before allowlisting. Wait for `/health` 200 (cold starts may take two minutes).
7. Vercel: import repo on **Hobby**, root `frontend`, framework **React Router**,
   Node **22.x**, install `npm ci --include=dev`, build `npm run build`.
   Set Production `VITE_API_URL=https://YOUR-SERVICE.onrender.com/api-v1`.
   Leave output directory at framework default. Deploy yourself in the dashboard.
8. Confirm actual Vercel production origin equals backend `FRONTEND_URL` exactly;
   correct/redeploy backend if necessary. Use free HTTPS provider subdomains.
   Preview origins intentionally are not automatically allowed by CORS.
9. Add GitHub secrets and opt-in variable below. Dispatch a dry run, then two
   normal runs against a disposable due task. Confirm one reminder and a scheduled run.
10. Run the local read-only smoke command below, then all steps in SMOKE_TEST.md
    with two controlled inboxes. Verify transactions, email, permissions and sessions
    before sharing the app. No provider functionality is claimed verified locally.

## Vercel frontend settings

| Setting | Value |
| --- | --- |
| Plan | Hobby; personal/non-commercial |
| Root | `frontend` |
| Framework | React Router, not Vite/static SPA |
| Node | 22.x; host-managed patch (local checks use 22.23.2) |
| Install | `npm ci --include=dev` |
| Build | `npm run build` |
| Output | Framework default; do not set `dist` or `build/client` |
| Start | None: Vercel packages SSR into Node functions |

SSR remains enabled. When Vercel supplies `VERCEL=1`, the official
`@vercel/react-router` preset produces SSR bundles and
`.vercel/react-router-build-result.json` for Vercel packaging. Native Node/Docker
builds retain `server.js`; it is not the Vercel entry point. Direct routes/refreshes
and `/health` work through React Router; no catch-all SPA rewrite is needed.
API requests go directly from the browser to Render, not through an SSR API proxy.

`vercel.json` and `app/entry.server.tsx` preserve no-referrer, nosniff, frame denial
and no-store dynamic responses. Hashed assets are cacheable. Application errors do
not log request/error objects with token URLs. Host access/observability logs can
still contain URLs: restrict dashboard access, do not enable log drains or export
token-bearing URLs, and check platform logging after deployment.

`VITE_API_URL` must be public HTTPS ending in `/api-v1`, embedded during build.
Rebuild if it changes. Do not put backend secrets in Vercel or prefix them `VITE_`.
Build tools are dev dependencies, so installation explicitly includes them even
when NODE_ENV is production. Existing server-only imports remain outside client JS.

## Render Free backend settings

There is no compilation step. `npm start` runs `node index.js`; Render supplies
PORT and RENDER=true. The server listens on all interfaces, validates configuration,
checks transaction-capable MongoDB topology, awaits model indexes and then listens.
Bad configuration/database startup fails safely. `/health` is 200 only while MongoDB
is connected, otherwise 503. Shutdown closes the listener/database. Logs omit URLs.

Do not configure paid pre-deploy commands, shell, disk, cron or instances. Free
Render has no dashboard shell: startup performs database/index checks. Use local
smoke scripts and the protected endpoint rather than instructions requiring a shell.
FRONTEND_URL is one exact HTTPS Vercel origin without path or trailing slash.
Bearer JWTs use localStorage, not cookies; no credentialed CORS/SameSite setup.
Render terminates HTTPS. Do not add another CDN or trust arbitrary forwarded IPs.

Cold starts are accepted. Frontend requests allow 120 seconds, display connection
feedback and retain stored tokens on network errors. Only a 401 invalidates session
restoration. A failed restoration offers Retry connection. Mutations are not retried
automatically, avoiding repeated signup/comments/other writes.

## Atlas Free requirements

Select **Free/M0**, currently MongoDB 8.0. Free Atlas is a replica-set deployment
and supports multi-document transactions; FlowDesk does not need a paid tier.
Standalone MongoDB is insufficient. Local real-replica tests validate transactions;
startup checks your eventual topology, but live Atlas access is still unverified.

Database name: `flowdesk`. Create a database user with `readWrite` only on that
database (includes index creation), not an administrator. Obtain Connect > Drivers URI:

```text
mongodb+srv://USERNAME:PASSWORD@CLUSTER_HOST/flowdesk?retryWrites=true&w=majority&authSource=admin
```

URL-encode special password characters; random hex avoids that issue. Put the URI
only on Render, never GitHub or Vercel. Allowlist Render outbound CIDRs. No frontend
or GitHub runner needs direct database network access.

Startup calls all registered models' `init()`, automatically creating query indexes
and unique constraints (email, pending invitation, reminder recipient/deduplication).
Do not recreate them manually. Index conflicts fail startup; investigate duplicates
without dropping data. User expiry indexes are ordinary sparse indexes, not TTL
account-deletion indexes. Tokens expire on use; reminder jobs clear expired hashes
and mark expired invitations. Deleting reminders retains a hidden deduplication receipt.
Deletion transactions clean workspace/project/task children; historical orphans are
not silently removed.

Free limits include 512 MB storage and 500 connections. Monitor data/index size,
remove test workspaces, accept throttling/pausing limits. Atlas Free has no managed
backups: use manual MongoDB exports and test restores if the data matters. Do not
upgrade automatically for backups; a backup alert is not a billing cap.

## Resend Free setup

Select transactional Free: currently 3,000/month, 100/day. Verify the existing
domain/subdomain using precisely Resend's supplied DNS records; add DMARC appropriately.
Create a sending-only key scoped to it. Set RESEND_API and
`EMAIL_FROM=FlowDesk <notifications@YOUR_VERIFIED_DOMAIN>` on Render only.
Disable click/open tracking for auth messages; no SMTP or webhook is required.

All links use FRONTEND_URL: `/verify-email?token=...` (one hour),
`/reset-password?token=...` (15 minutes), `/invitations/TOKEN` (seven days).
Hashed, expiring single-use tokens and production email verification remain enforced.
Quota/provider failures are availability limits; do not bypass verification.
Check actual inbox delivery. `onboarding@resend.dev` is development-only and cannot
support arbitrary team recipients. No email provider is replaced in this pass.

## Abuse protection without a paid service

Arcjet's current pricing is paid/trial, so its package/key requirement is removed.
It previously supplied rate limiting, bot classification, Shield WAF and disposable/
MX email classification. No equivalent WAF/bot classifier is claimed in the free setup.
Zod email syntax checks, mandatory inbox verification, authorization, bcrypt, JWT
verification and session revocation remain. No fragile homegrown WAF was added.

Open-source `rate-limiter-flexible` provides 30 protected requests/IP/minute,
10/account/15 minutes and 5 verification/reset sends/account/hour. Token verify/reset
routes also receive IP protection. Account keys are hashed; IPv6 is grouped by /64.
On Render use its True-Client-IP header, failing closed if absent/invalid; otherwise
trust only socket IP. Confirm header behavior on the live standard Render proxy.
These are single-instance memory limits that reset on restart. Distributed abuse can
still exhaust free quotas; accepting that availability limit does not weaken permissions.

## GitHub Actions reminder setup

Workflow `.github/workflows/reminders.yml` runs `deploy/trigger-reminders.mjs` with
no npm install or database credentials. Schedule: `17,47 * * * *` (UTC), real due
reminder work every 30 minutes, not keepalive pings. GitHub may delay/drop schedules;
public-repo schedules can disable after 60 days without activity. Re-enable manually.

GitHub Settings > Secrets and variables > Actions: set repository secrets
FLOWDESK_BACKEND_URL and REMINDER_TRIGGER_SECRET; set repository variable
REMINDERS_ENABLED=true only when deployed. Actions > Due-soon reminders > Run workflow:
leave dry_run=true for the first run. Normal schedules use false.

POST `/api-v1/internal/reminders` with Bearer secret and JSON `{ "dryRun": true }`.
Success: HTTP 200, `ok:true`, aggregate tasks/notification counts. Dry runs do not
write notification/token state. The endpoint and CLI share `runDueReminders`.
Invalid secrets/methods get generic 404; equal-length hashes are compared in constant
time. Only a boolean dryRun body is accepted. The single process rejects overlap
(409); Actions concurrency queues runs. MongoDB uniqueness protects repeated runs
and brief old/new process overlap during deploys. The process lock is not a distributed
lease. Do not configure another scheduler.

Three bounded attempts tolerate cold starts/409/429/502/503/504/network errors, each
with a 150-second deadline and 20-second gaps; job timeout 10 minutes. No redirects
with credentials, verbose tokens, or arbitrary remote response logging. A caller
timeout does not cancel database work; retried writes are deduplicated. Enable Actions
failure notifications and inspect run history for silent schedule disablement.

## Environment inventory

Examples default to local development. Apply these production values manually:

| Variable | Vercel/Render/GitHub | Secret? | Source | Purpose / format |
| --- | --- | --- | --- | --- |
| VITE_API_URL | Vercel Production build | No | Render URL | `https://YOUR-SERVICE.onrender.com/api-v1` |
| NODE_ENV | Render; Vercel runtime | No | Set production / host | Production security |
| NODE_VERSION | Render | No | Set 22.23.2 | Verified Node; Vercel dashboard 22.x |
| PORT | Render automatic | No | Host | Listening port; not local 5000 |
| RENDER | Render automatic | No | Host | true enables trusted platform IP parsing |
| VERCEL | Vercel automatic | No | Host | 1 enables SSR preset |
| FRONTEND_URL | Render | No | Stable Vercel URL | Exact HTTPS origin, no slash/path |
| MONGODB_URI | Render only | Yes | Atlas Drivers | SRV URI with /flowdesk credentials |
| JWT_SECRET | Render only | Yes | Generate locally | Random 64+ hex characters |
| RESEND_API | Render only | Yes | Resend API Keys | Sending-only re_... key |
| EMAIL_FROM | Render | No | Verified domain | FlowDesk <notifications@YOUR_VERIFIED_DOMAIN> |
| REQUIRE_EMAIL_VERIFICATION | Render | No | Set true | Production enforces regardless |
| REMINDER_WINDOW_HOURS | Render | No | Set 24 | Future due window |
| REMINDER_TRIGGER_SECRET | Render AND GitHub secret | Yes | Generate separately | Matching random 64-128 hex; different from JWT |
| FLOWDESK_BACKEND_URL | GitHub secret | No, stored as secret | Render URL | Exact HTTPS onrender.com origin, no slash |
| REMINDERS_ENABLED | GitHub variable | No | Set true when ready | Opt-in execution |
| REMINDER_DRY_RUN | Workflow internal | No | Dispatch input | true/false; not manually configured |
| HOST/PORT in frontend example | Neither for Vercel | No | Native Node only | 0.0.0.0 / 3000; not needed on Vercel |

Do not set ARCJET variables or share backend env groups with Vercel. FRONTEND_URL
must match the browser origin. VITE_API_URL must match Render plus /api-v1.

Generate JWT and trigger secrets separately in local PowerShell (run twice and save
each privately). This copies each value without printing it:

```powershell
node -e "process.stdout.write(require('node:crypto').randomBytes(32).toString('hex'))" | Set-Clipboard
```

Use another independently generated value as the Atlas user password if desired.

## $0 cost guardrails

No automatically converting trials. Check current dashboard prices before confirming
anything. An alert-only budget is not a hard spending cap.

| Provider | Select | Card / automatic charges | Do not enable |
| --- | --- | --- | --- |
| Vercel | Hobby, personal/non-commercial | No paid subscription/card needed; limits generally pause usage | Pro trials, paid add-ons/integrations, purchased domains |
| Render | Free Web Service | Start without payment method; account verification may request one. Without a card quotas suspend services/builds. If verification requires a card and no enforceable $0 cap is offered, stop. | Paid instances/cron/disks; with a card, bandwidth/build overages can charge—use supported hard $0 spend limits |
| Atlas | Free/M0 | No card required for Free | Flex/Dedicated/trials, paid backup/support; alerts do not cap paid services |
| Resend | Transactional Free | No paid subscription; overages apply to paid plans. Leave payment method absent and stop at quotas | Pro/Scale, pay-as-you-go, paid IP/domain/automation add-ons |
| GitHub | Free, standard ubuntu-latest | Public standard runners free; private shared quota. No payment method means stop at quota; otherwise Actions $0 budget with Stop usage enabled | Larger runners, extra cache allowance, paid artifact/storage usage |
| Arcjet | Not used | No account/card/charges | Trial or plan |
| Domain/DNS | Existing/delegated domain | New registration/renewal is not inherently $0 | Domain purchase to pretend the entire setup is free |

Private GitHub repos: ~1,440-1,488 monthly scheduled runs plus cold starts/CI may exceed
2,000 included minutes. Accept skipped jobs at a hard cap or reduce the schedule;
do not enable overages or make private source public without review. The reminder
workflow uploads no artifacts and creates no Actions cache. Keep existing CI cache
within included storage. Every quota is an availability constraint, not permission
to upgrade automatically.

## Local verification and live follow-up

Preparation verification: backend 154/154 tests; frontend 12/12 tests; both lint
checks and frontend typecheck passed. Native and Vercel-preset builds passed.
The generated Vercel SSR bundle handled health/sign-in/settings/archive/invitation
requests locally with security headers; native HTTP startup was also checked.
Workflow YAML/config and mocked runner request contract passed. Both dependency
audits report zero vulnerabilities. Backend startup/config/transaction checks run
against an isolated replica set. No external deployment or DNS/provider check ran.

Run backend lint/tests and frontend lint/typecheck/tests. A public placeholder
VITE_API_URL permits a native build. Also build with VERCEL=1 to validate the preset
without deploying; inspect `.vercel/react-router-build-result.json` and SSR output.
`check:config` and `check:startup` work in a properly configured shell; integration
tests supply isolated values/replica set. No Render Free shell is assumed.

```powershell
Set-Location C:\Desktop\FlowDesk\backend
npm run smoke:deployment -- https://YOUR-PROJECT.vercel.app https://YOUR-SERVICE.onrender.com/api-v1
```

Then follow SMOKE_TEST.md. Return with public frontend/API URLs, deployed commit,
health statuses, verified-sender status, and last Actions run result (no credentials,
connection strings or token links). Live DNS/inbox/Atlas/proxy/platform packaging,
provider logs/quotas and scheduler activation remain manual checks.

## Sources checked for this deployment

- [Vercel React Router](https://vercel.com/docs/frameworks/frontend/react-router), [Hobby limits](https://vercel.com/docs/plans/hobby)
- [Render Free limits](https://render.com/docs/free), [outbound IPs](https://render.com/docs/outbound-ip-addresses)
- [Atlas Free limits](https://www.mongodb.com/docs/atlas/reference/free-shared-limitations/), [MongoDB transactions with Atlas M0](https://www.mongodb.com/company/blog/quick-start-nodejs--mongodb--how-to-implement-transactions)
- [Resend Free pricing](https://resend.com/pricing), [verified domains](https://resend.com/docs/dashboard/domains/introduction)
- [Arcjet paid pricing](https://arcjet.com/pricing)
- [GitHub Actions billing](https://docs.github.com/en/billing/concepts/product-billing/github-actions), [schedule limitations](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule)
