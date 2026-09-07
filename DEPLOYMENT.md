# FlowDesk deployment

## Runtime and configuration

Use Node.js 22.21+ within 22.x (or 24.5+) and MongoDB Atlas (or a replica set). Invitations and permanent
project deletion require transactions; a standalone MongoDB server is insufficient.
Deploy `backend` as a persistent Node service (`npm ci --omit=dev`, `npm start`)
and `frontend` as the token-safe Express/React Router server (`npm ci`, `npm run build`, `npm start`).
Dockerfiles are provided for both. Use HTTPS for both public services. Route the
frontend's full path space to its server so direct task/invitation URLs work.
The backend readiness endpoint is `/health` (200 only while connected).
The Docker configuration was reviewed, but local image builds/container startup
could not be verified because the Docker daemon was unavailable. Build both images
and verify their health endpoints on the deployment host before release.

Backend environment (keep in the host's secret store, never frontend settings):

| Variable | Production value |
| --- | --- |
| `NODE_ENV` | `production` |
| `PORT` | Host-provided listening port, default 5000 |
| `MONGODB_URI` | Private Atlas/replica-set connection URI |
| `JWT_SECRET` | Cryptographically random secret, at least 32 characters |
| `FRONTEND_URL` | Exact HTTPS frontend origin, no path or trailing slash |
| `ARCJET_KEY` | Production Arcjet site key |
| `ARCJET_ENV` | Remove the development override in production |
| `RESEND_API` | Production Resend API key |
| `EMAIL_FROM` | `FlowDesk <notifications@YOUR_VERIFIED_DOMAIN>` |
| `REMINDER_WINDOW_HOURS` | `24`, or another positive number |

The frontend's only application environment variable is public `VITE_API_URL`,
the HTTPS backend URL including `/api-v1`. Set it **during the build**, including
Docker's `--build-arg VITE_API_URL=...`. Changing it at runtime does not rebuild
the browser bundle. Do not prefix any secret with `VITE_`. Both Docker contexts
exclude local `.env` files. Frontend and backend must be built from their own folders.

## Required email-provider actions

1. Add your sending domain in Resend and publish the DNS records Resend supplies.
2. Wait for Resend to confirm verification; set `EMAIL_FROM` to that domain and
   `RESEND_API` in the backend secret store. The onboarding sender is development-only.
3. Set `FRONTEND_URL` to the deployed frontend origin and test delivery of signup
   verification, resend verification, password reset, and workspace invitations
   to a real inbox. Provider delivery/DNS verification has not been performed here.

Production always enforces verified email for login and existing JWT sessions.
`REQUIRE_EMAIL_VERIFICATION=true` enables the same behavior in development;
setting it false cannot disable production enforcement. Existing unverified users
must use **Resend verification email** on the sign-in page. Verification links
expire in one hour, password-reset links in 15 minutes, and invitations in seven
days. Tokens are hashed and consumed once. Resending replaces the previous link.
Delivery failures are logged without email bodies/tokens; monitor these logs.
Generic reset/resend responses intentionally do not reveal account existence.

## Scheduled reminders

Use the existing command as a host-managed scheduled job, every 15 minutes:

```sh
cd /opt/flowdesk/backend
node scripts/generate-due-notifications.js
```

On a managed platform, create a cron job with schedule `*/15 * * * *`, the same
backend image/release and private `MONGODB_URI` / `REMINDER_WINDOW_HOURS` settings.
Set a 15-minute timeout and disable overlapping runs. No HTTP cron endpoint or
public scheduler secret is needed. Run only one configured schedule.

For a Linux VM, `deploy/flowdesk-reminders.service` and `.timer` provide the schedule.
Create the `flowdesk` service account, install the backend at `/opt/flowdesk/backend`,
install Node 22.21+ at `/usr/bin/node` (or adjust `ExecStart`), and put private environment
values in `/etc/flowdesk/backend.env` with restrictive permissions. Copy the two
units to `/etc/systemd/system`, then run:

```sh
sudo systemctl daemon-reload
sudo systemctl enable --now flowdesk-reminders.timer
sudo systemctl start flowdesk-reminders.service
sudo journalctl -u flowdesk-reminders.service
```

Use `npm run notifications:due -- --dry-run` to inspect candidate counts without
writing records or creating indexes. Normal runs also clear expired user token hashes
and mark expired pending invitations. Expiration is always checked on use; there is
no TTL index on User, which would incorrectly delete accounts.

Systemd prevents concurrent instances of this service. The notification database's
unique recipient/deduplication index also protects against overlapping schedulers.
The job waits for that index, skips archived/missing projects and removed members,
and exits nonzero on database or notification-storage failure. Configure alerts on
failed jobs and verify a real scheduled run. Reminders preserve the existing policy
of one notification per task/recipient/window even after the recipient deletes the notification (a hidden receipt is retained).

## Database rollout and account behavior

Back up the database before release. The additive `User.tokenVersion` field defaults
to zero; existing JWTs remain valid unless verification enforcement rejects them.
Password changes/resets increment it, revoke prior sessions and clear pending reset
links. No destructive migration is required. Older plain-text verification links
become invalid: users should request a new verification email.

Startup waits for registered model indexes, including notification uniqueness.
The database principal must be able to create indexes. Index conflicts fail startup;
investigate duplicates before retrying instead of dropping data or indexes blindly.
Existing orphaned records from older deletions are not automatically removed.
New workspace, project and task deletions clean their related records in transactions.
Membership and invitation saves reject stale concurrent versions.

Account settings reuse the existing profile endpoint. Name is editable; email is
read-only because a verified email-change workflow is not part of this release.
Owners/admins/members can restore archived projects to `active`; only owners/admins
can permanently delete them. Viewers remain read-only. Default project lists and
dashboard counts exclude archived projects; their direct detail URLs still work.

## Release verification

Run `npm run lint` and `npm test` in both folders, plus `npm run typecheck` and
`npm run build` in `frontend`. GitHub Actions runs these on pushes and pull requests.
Backend tests use isolated model doubles and a temporary MongoDB replica set;
frontend tests exercise rendered UI with mocked APIs. Neither substitutes for a
deployed Atlas/email/browser smoke test.

Before admitting users, verify signup/verification/resend/login, password reset and
old-session rejection, invitation acceptance, profile save, archive/restore, and
transactional project deletion with temporary records. Verify viewer/non-member
denials, direct links, CORS, HTTPS, and scheduled reminders. Check provider logs and
database backups. Hosting, DNS, production secrets, timer activation, and real inbox
delivery remain operator actions; this repository does not provision them.


## Final audit additions

- No hosting provider is selected. Choose two persistent Node/container services
  (frontend port 3000, backend port 5000, both configurable), a TLS reverse proxy,
  and one scheduler with access to the backend release and private database.
- Frontend `npm start` runs `server.js`. It logs methods/status only, protects
  sensitive HTML from shared caching, and exposes `/health`. Do not replace it
  with the stock serve CLI: that CLI logs full token-bearing URLs.
- Configure the edge proxy to redact query strings and `/invitations/:token` paths
  in access logs. Apply HTTPS redirects, HSTS and request-rate/body-size limits at
  the edge. Do not trust arbitrary forwarded client IP headers. Arcjet production
  decisions should be smoke-tested on the chosen host's proxy chain.
- JWTs are bearer tokens in localStorage, not cookies. There is no cookie domain,
  SameSite or credentialed-CORS configuration to enable. Only the configured
  frontend origin receives API CORS permission. Keep both services on HTTPS.
- Logout now revokes all account sessions on the server; other tabs reload on
  token changes. Offline logout clears local state and explicitly reports that
  server revocation failed. Password changes/resets also revoke old sessions.
- Production builds reject absent/non-HTTPS/local API URLs. Build-time
  `VITE_API_URL` must match the final API origin; runtime injection cannot fix a
  previously built bundle. Development still uses local `.env` and `npm run dev`.
- `npm run check:config` validates the backend environment without connecting.
  `npm run check:startup` also validates replica-set/sharded support and indexes,
  then exits. Database unavailability fails startup within a bounded timeout.
- `HOST` (frontend only, default `0.0.0.0`) and `PORT` (frontend default `3000`,
  backend default `5000`) are runtime settings. Examples are in the respective
  `.env.example` files. Runtime NODE_ENV must be production on both services.
- Backend tests now include a temporary local MongoDB replica set. The first run
  downloads an official MongoDB test binary; CI needs network access/cache for it.
- Remaining migration notices are explained in [BUILD_WARNINGS.md](BUILD_WARNINGS.md).
  Follow [SMOKE_TEST.md](SMOKE_TEST.md) after deploying. Real provider configuration
  and inbox/scheduler/hosting checks remain unverified until you perform them.
