# FlowDesk

FlowDesk is an in-progress full-stack project-management application built
with React Router, TypeScript, Express, and MongoDB. The current version
contains authentication, protected workspaces, workspace collaboration,
workspace-scoped project management, and task/Kanban workflows.

## Current features

- Registration and login with server-side validation
- JWT-protected API routes and dashboard access with server logout revocation
- Email-verification and password-reset infrastructure through Resend
- Session restoration and automatic logout after unauthorized API responses
- Protected dashboard with a responsive, collapsible sidebar
- Protected Workspace CRUD APIs with centralized role authorization
- Workspace selector, creation flow, list, details, members, and settings UI
- Secure workspace invitations with seven-day expiry and development links
- Permission-aware member role changes, removal, and invitation revocation
- Public invitation preview and authenticated acceptance flow
- Workspace-scoped Project CRUD with search, status filters, and deadline sorting
- Permission-aware Project screens and real dashboard metrics
- Workspace-authorized Task CRUD, assignees, filters, My Tasks, and Kanban ordering
- Pointer, touch, and keyboard Kanban drag-and-drop with optimistic updates
- Direct task details with subtasks, comments, and an activity timeline
- Protected in-app notification storage and lifecycle APIs
- Event-driven notification bell, filters, unread state, and notification history
- Task-derived project progress with no stored or manually editable percentage

Production enforces email verification. Configure the verified sending domain before
launch. See [DEPLOYMENT.md](DEPLOYMENT.md) for the complete rollout checklist.

Account settings and dedicated archive management are implemented. Profile email
is read-only; password changes require the current password and revoke all sessions.

## Requirements

- Node.js 22.21 or newer within 22.x, or Node.js 24.5+
- npm
- MongoDB replica set running locally or a reachable MongoDB Atlas database
- No paid protection service: authentication abuse limits run locally
- A Resend API key to send verification, reset, and workspace-invitation emails

Use the Node version specified in package.json for development and deployment.

## Installation

Clone the repository, then install the frontend and backend dependencies in
separate directories:

```powershell
cd backend
npm install

cd ..\frontend
npm install
```

## Environment setup

Copy each example file before starting the services:

```powershell
Copy-Item backend\.env.example backend\.env
Copy-Item frontend\.env.example frontend\.env
```

Replace the placeholder values in `backend/.env`. Never commit either real
`.env` file.

### Backend variables

| Variable | Purpose |
| --- | --- |
| `NODE_ENV` | Runtime environment, normally `development` locally |
| `PORT` | Express port; defaults to `5000` |
| `FRONTEND_URL` | Allowed CORS origin and base URL used in email links |
| `MONGODB_URI` | Local MongoDB or Atlas connection string |
| `JWT_SECRET` | Long private value used to sign authentication tokens |
| `REMINDER_TRIGGER_SECRET` | Dedicated production secret shared with GitHub Actions |
| `RESEND_API` | Resend API key used by verification, reset, and invitation emails |

### Frontend variables

| Variable | Purpose |
| --- | --- |
| `VITE_API_URL` | Full backend API base URL, including `/api-v1` |

## Start the application

Start MongoDB first. Then open two terminals from the repository root.

Terminal 1:

```powershell
cd backend
npm run dev
```

Terminal 2:

```powershell
cd frontend
npm run dev
```

Open `http://localhost:5173`. The API runs at `http://localhost:5000` by
default.

The backend connects to MongoDB before it begins listening. If the database is
unreachable, it exits instead of reporting a misleading successful startup.

## Workspace backend

### Model

A workspace contains:

- `name`: required, trimmed, 2-80 characters
- `description`: optional, trimmed, up to 500 characters
- `color`: a 3- or 6-digit hex color, defaulting to `#3B82F6`
- `owner`: reference to the user who created the workspace
- `members`: user references with `owner`, `admin`, `member`, or `viewer` roles
- `createdAt` and `updatedAt` timestamps

The creation endpoint always adds its authenticated user as both the `owner`
and the single owner-role member. A user cannot appear twice in one membership
array. Workspace names are unique per owner, compared case-insensitively.

### Endpoints

All Workspace endpoints require a valid bearer token.

| Method | Endpoint | Required workspace access | Purpose |
| --- | --- | --- | --- |
| `POST` | `/api-v1/workspaces` | Authenticated user | Create a workspace |
| `GET` | `/api-v1/workspaces` | Authenticated user | List the user's workspaces |
| `GET` | `/api-v1/workspaces/:workspaceId` | Any member role | Read workspace details |
| `PUT` | `/api-v1/workspaces/:workspaceId` | Owner or admin | Update name, description, or color |
| `DELETE` | `/api-v1/workspaces/:workspaceId` | Owner only | Delete the workspace document |
| `GET` | `/api-v1/workspaces/:workspaceId/members` | Any member role | Read membership |
| `PATCH` | `/api-v1/workspaces/:workspaceId/members/:memberId/role` | Owner or admin | Change a permitted non-owner role |
| `DELETE` | `/api-v1/workspaces/:workspaceId/members/:memberId` | Owner or admin | Remove a permitted non-owner member |
| `POST` | `/api-v1/workspaces/:workspaceId/invitations` | Owner or admin | Invite a user with a permitted role |
| `GET` | `/api-v1/workspaces/:workspaceId/invitations` | Owner or admin | List pending invitations |
| `DELETE` | `/api-v1/workspaces/:workspaceId/invitations/:invitationId` | Owner or admin | Revoke a permitted invitation |
| `GET` | `/api-v1/invitations/:token` | Public token holder | Preview an invitation |
| `POST` | `/api-v1/invitations/:token/accept` | Authenticated invited user | Accept an invitation |

Creating a workspace:

```json
{
  "name": "Product Engineering",
  "description": "Planning and delivery for the product team",
  "color": "#2563EB"
}
```

Updating workspace information:

```json
{
  "name": "Platform Engineering",
  "color": "#16A34A"
}
```

At least one update field is required. Owner and membership changes are not
accepted by the general update endpoint.

### Role permissions

| Capability | Owner | Admin | Member | Viewer |
| --- | :---: | :---: | :---: | :---: |
| Read workspace and members | Yes | Yes | Yes | Yes |
| Manage normal workspace content later | Yes | Yes | Yes | No |
| Manage workspace settings | Yes | Yes | No | No |
| Invite admins | Yes | No | No | No |
| Invite members or viewers | Yes | Yes | No | No |
| Manage admins | Yes | No | No | No |
| Manage members or viewers | Yes | Yes | No | No |
| Remove or change the owner | No | No | No | No |
| Delete workspace | Yes | No | No | No |

Permission resolution is centralized in
`backend/middleware/workspace-auth.js`. Admins cannot create or manage admin
invitations, promote users to admin, or modify another admin. Ownership
transfer remains intentionally outside this phase.

### Invitation security

Workspace invitations are stored in a separate collection. FlowDesk generates
a cryptographically secure 32-byte token, stores only its SHA-256 hash, and
places the raw token only in the acceptance URL. Invitations expire after
seven days and move through `pending`, `accepted`, `revoked`, or `expired`
states. One pending invitation is allowed per workspace and normalized email.

Acceptance requires a signed-in account with the exact normalized invited
email. A MongoDB transaction adds the membership and marks the invitation
accepted together. Revoked, expired, accepted, mismatched-email, and duplicate
membership attempts are rejected.

In non-production environments, the create endpoint returns an
`invitationUrl` so invitation flows can be tested while the Resend production
domain is unavailable. Production responses never include that URL.

## Project backend

A project belongs to exactly one workspace and contains a trimmed 2–100
character name, optional description up to 1,000 characters, hexadecimal
color, optional ISO deadline, creator reference, and timestamps. Status is one
of `active`, `on-hold`, `completed`, or `archived`. Project progress is not
stored; project details derive it from completed and total Task documents.

Indexes support workspace listing, status filtering, created/deadline sorting,
and workspace project-name lookup. Deleting a workspace also removes its
projects. Deleting a project never modifies users or workspace membership.

All Project endpoints require a bearer token and workspace membership.

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| `POST` | `/api-v1/workspaces/:workspaceId/projects` | Owner, admin, member | Create a project |
| `GET` | `/api-v1/workspaces/:workspaceId/projects` | Any member role | List workspace projects |
| `GET` | `/api-v1/projects/:projectId` | Any member role | Read project details |
| `PATCH` | `/api-v1/projects/:projectId` | Owner, admin, member | Update supported fields |
| `DELETE` | `/api-v1/projects/:projectId` | Owner or admin | Delete a project |

Creating a project:

```json
{
  "name": "Website launch",
  "description": "Prepare and publish the new product website",
  "status": "active",
  "deadline": "2026-09-30T12:00:00.000Z",
  "color": "#2563EB"
}
```

Updates accept any non-empty combination of `name`, `description`, `status`,
`deadline`, and `color`. Send `deadline: null` to clear it. Workspace and
creator values come from the authenticated route and cannot be overridden.

Lists accept `status`, `search`, `sort`, and `order`. Search matches project
names and descriptions. `sort` is `created` or `deadline`; `order` is `asc` or
`desc`.

| Capability | Owner | Admin | Member | Viewer |
| --- | :---: | :---: | :---: | :---: |
| Read and list projects | Yes | Yes | Yes | Yes |
| Create projects | Yes | Yes | Yes | No |
| Update projects | Yes | Yes | Yes | No |
| Delete projects | Yes | Yes | No | No |

Project-ID routes load the project’s workspace before applying centralized
workspace role middleware, so changing an ID cannot bypass authorization.

## Task backend

A task belongs to one Project and that Project's Workspace. It stores a trimmed
2-150 character title, optional description, status, priority, Workspace-member
assignees, optional due date, up to ten normalized labels, creator, numeric
order, embedded checklist items, an optimistic-concurrency version, and
timestamps. Status is `todo`, `in-progress`, `review`, or `done`; priority is
`low`, `medium`, `high`, or `critical`. Comments and activity entries are stored
separately and remain scoped through Task to Project to Workspace.

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| `POST` | `/api-v1/projects/:projectId/tasks` | Owner, admin, member | Create a task |
| `GET` | `/api-v1/projects/:projectId/tasks` | Any member role | List and filter project tasks |
| `GET` | `/api-v1/tasks/:taskId` | Any member role | Read a task |
| `PATCH` | `/api-v1/tasks/:taskId` | Owner, admin, member | Update supported fields |
| `PATCH` | `/api-v1/tasks/:taskId/move` | Owner, admin, member | Change task status and order |
| `DELETE` | `/api-v1/tasks/:taskId` | Owner/admin; creator if member | Delete a task |
| `POST` | `/api-v1/tasks/:taskId/subtasks` | Owner, admin, member | Add a checklist item |
| `PATCH` | `/api-v1/tasks/:taskId/subtasks/:subtaskId` | Owner, admin, member | Rename or complete a checklist item |
| `DELETE` | `/api-v1/tasks/:taskId/subtasks/:subtaskId` | Owner, admin, member | Delete a checklist item |
| `GET` | `/api-v1/tasks/:taskId/comments` | Any member role | List task comments |
| `POST` | `/api-v1/tasks/:taskId/comments` | Owner, admin, member | Add a plain-text comment |
| `PATCH` | `/api-v1/tasks/:taskId/comments/:commentId` | Comment author | Edit a comment |
| `DELETE` | `/api-v1/tasks/:taskId/comments/:commentId` | Author, owner, or admin | Delete a comment |
| `GET` | `/api-v1/tasks/:taskId/activity` | Any member role | Read the task activity timeline |
| `GET` | `/api-v1/workspaces/:workspaceId/my-tasks` | Any member role | List the caller's assigned tasks |

Task-ID routes resolve Task to Project to Workspace and reject mismatched
references before role checks. Only current Workspace members can be assigned.
Viewers are read-only. Owners and admins may delete any task; members may
delete only tasks they created.

Ordering uses sparse numeric values with a default gap of 1,024. Move requests
send the task version plus nullable previous/next neighbor IDs. The server
validates that those neighbors belong to the target Project and status, derives
the new position, and normalizes only that column when gaps become too small.
Stale versions return `409` instead of silently overwriting another move.
Queries use `(order, _id)` as a deterministic sort.

Task lists support status, priority, assignee, due-date range, search, sorting,
and completed-task inclusion. Project progress is calculated as
`done tasks / total tasks x 100`, with an empty project reported as zero.

## Workspace frontend

Authenticated users can manage workspaces through these screens:

| Route | Screen |
| --- | --- |
| `/dashboard/workspaces` | Workspace list, empty state, selection, and creation |
| `/dashboard/workspaces/:workspaceId` | Workspace details and read-only members list |
| `/dashboard/workspaces/:workspaceId/settings` | Permission-aware editing and deletion |
| `/dashboard/members` | Members, roles, removal, invitations, and invite dialog |
| `/invitations/:token` | Public preview, authentication handoff, and acceptance |

The header selector is backed by TanStack Query and the real Workspace API.
The selected workspace ID is stored under `flowdesk:selected-workspace` in
`localStorage`. On startup, FlowDesk checks that the stored ID still belongs to
the fetched workspace list. Missing or deleted selections fall back to the
first available workspace, or to the empty state when the user has none.

Workspace creation and editing use React Hook Form with Zod constraints that
match the backend. Successful mutations update relevant query caches and the
header selector. Only owners and admins receive editing controls, and only the
owner receives workspace deletion controls. These UI checks improve usability;
the backend remains the source of truth for authorization.

Owners receive controls for every non-owner member. Admins receive controls
only for member and viewer accounts. Members and viewers see a read-only list.
Pending invitations are visible to owners and admins, with revocation controls
matching backend permissions. The backend remains the authorization source of
truth.

## Project frontend

| Route | Screen |
| --- | --- |
| `/dashboard/projects` | Selected-workspace project list, search, filters, sorting, and creation |
| `/dashboard/projects/:projectId` | Project metadata, task progress, and Kanban board |
| `/dashboard/projects/:projectId/settings` | Permission-aware editing and deletion |
| `/dashboard/my-tasks` | Selected-workspace tasks assigned to the current user |
| `/dashboard/tasks/:taskId` | Direct task details, checklist, comments, and activity |

The Project list uses the existing workspace context. Changing the header
selection changes the query key and visible projects, and no Project request is
issued without a selected workspace. React Hook Form and Zod validate project
forms; TanStack Query updates detail caches and invalidates the relevant
workspace lists after mutations.

The dashboard derives total, active, completed, and seven-day deadline counts
from real selected-workspace Project data. The Project board supports pointer,
touch, and keyboard drag-and-drop through `@dnd-kit`, with a drag overlay and
accessible move buttons as a reliable fallback. TanStack Query updates project,
My Tasks, and task-detail caches optimistically, rolls back failed moves, and
reconciles the server's authoritative order and version. Create, edit, delete,
search, and priority filtering remain permission-aware; the backend is the
authorization source of truth for every action.

Task details expose the task's project/workspace context, status, priority,
assignees, dates, labels, creator, description, and overdue state. Owners,
admins, and members can manage checklist items and add comments. Comment authors
can edit their own comments, while owners and admins can moderate deletions.
Viewers can read task data, checklists, comments, and activity but receive no
mutation controls. Checklist completion is intentionally independent of
top-level Project progress, which continues to count only Tasks in `done`.

## Notification backend

The Notification foundation stores one recipient, an optional actor and
Workspace, a fixed notification type, plain display title/message text, an
optional internal application link, optional related entity IDs, read state,
an optional read timestamp, an optional deduplication key, and timestamps.
Supported initial types are `task-assigned`, `task-status-changed`,
`comment-added`, `workspace-invitation`, `invitation-accepted`,
`member-role-changed`, `member-removed`, and `task-due-soon`.

Related records are represented only by optional identifiers. Notification
listing does not require or populate those records, so deleting a Task,
Project, invitation, Workspace, comment, actor, or other related entity does
not prevent the stored notification text from rendering. Links must be
internal paths. Arbitrary metadata and secret business data are not stored.

`backend/libs/notification-service.js` is the central creation boundary. It
creates one notification or a deduplicated set for multiple unique recipients,
can exclude users such as the action actor, and treats a recipient-scoped
duplicate key as an already-handled notification. Other creation failures are
logged with only safe operational identifiers and return without throwing, so
future business-event integrations can avoid corrupting their primary action.

`backend/libs/notification-events.js` defines the safe display text and
recipient rules used by application controllers. Task creation and updates
notify only newly assigned users. Real status changes notify current assignees
and the Task creator, while same-status Kanban reorders remain silent. New
comments notify those same stakeholders with a short plain-text preview.
Workspace invitation creation notifies an invitee only when the normalized
email already belongs to a FlowDesk account; email invitations still work for
unregistered addresses. Successful invitation acceptance notifies the owner
and distinct inviter only after the membership transaction commits. Role
changes notify the affected user, and successful member removals create a
durable notification without a now-inaccessible Workspace link.

Notification event calls occur after their primary writes succeed. The central
service absorbs and safely logs creation failures, so notification storage does
not turn a successful Task, comment, invitation, role, or removal operation into
a failed business response. Actor exclusions and recipient normalization avoid
self-notifications and duplicates. Assignment/status/invitation events use
event-specific deduplication keys; separate comments remain separate events.

All Notification endpoints require JWT authentication:

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/api-v1/notifications` | List the authenticated user's notifications |
| `GET` | `/api-v1/notifications/unread-count` | Return the user's accurate unread count |
| `PATCH` | `/api-v1/notifications/:notificationId/read` | Idempotently mark one owned notification read |
| `PATCH` | `/api-v1/notifications/read-all` | Mark only the caller's unread notifications read |
| `DELETE` | `/api-v1/notifications/:notificationId` | Delete one owned notification |

Listing is newest-first using `createdAt` and `_id` as a stable tie-breaker.
It accepts `page` (default `1`), `limit` (default `20`, maximum `100`),
`unreadOnly=true|false`, and one supported `type`. Responses include the page,
limit, total result count, total pages, and next/previous-page flags. Compound
indexes support recipient timelines, unread queries, type filtering, and
recipient-scoped deduplication.

Every read and mutation filter includes the authenticated user's ID as the
recipient. Another user's notification therefore returns the same not-found
response as an unavailable notification. Invalid IDs and query values are
rejected through Zod before controllers run. Phase 3A.1 intentionally stopped
at this protected storage and lifecycle boundary; the following sections
describe the later event and frontend integration.

## Due-soon notifications

`backend/libs/due-notification-service.js` scans incomplete Tasks with a due
date inside a configurable future window, defaulting to 24 hours. It intersects
Task assignees with current Workspace membership before notification creation,
so removed users are ignored. A recipient-scoped key containing the Task and
window prevents duplicate reminders from repeated scans.

A host-managed scheduled command and systemd timer configuration are provided in
`deploy/`; see [DEPLOYMENT.md](DEPLOYMENT.md) to enable them. You can also invoke
one scan manually; an optional numeric argument overrides the window in hours:

```powershell
cd backend
npm run notifications:due
npm run notifications:due -- 48
```

The command reports aggregate counts and exits nonzero on storage failures.
Production timer activation remains an operator action.

## Notification frontend

Authenticated dashboards expose a notification bell with a polling unread
badge, five-item newest-first preview, mark-all-read action, safe navigation,
loading/error/empty states, and a link to the full history. The full page is
available at `/dashboard/notifications` and from the sidebar. It supports all
or unread-only visibility, type filtering, server pagination, marking an item
read when opened, mark-all-read, deletion, retry states, and responsive layouts.

TanStack Query owns notification list and unread-count caches. Read, read-all,
and delete mutations invalidate the shared notification key so the header and
full page converge on the same server state. The unread badge refreshes every
30 seconds and visible lists every 60 seconds; no WebSocket, push, or email
notification delivery was introduced.

## Verification commands

Backend tests and syntax:

```powershell
cd backend
npm test
node --check index.js
```

Frontend type-check and production build:

```powershell
cd frontend
npm run typecheck
npm run build
```

Both folders support `npm run lint` and `npm test`. Frontend tests cover profile,
password, and archive UI; GitHub Actions runs the checks on pushes and PRs.

## Project structure

```text
FlowDesk/
|-- backend/     Express API, Mongoose models, auth middleware, and tests
|-- frontend/    React Router application, UI components, and API client
`-- README.md    Project setup and development notes
```

## Authentication notes

- The browser stores the JWT under the `token` key in `localStorage`.
- Axios attaches the token as an `Authorization: Bearer ...` header.
- The frontend restores a session by requesting `/api-v1/user/profile`.
- A `401` API response clears the frontend session.
- Logout revokes all account JWT sessions, clears cached data and synchronizes other tabs.
- Resend's default onboarding sender is suitable only for its allowed test
  recipients. Configure a verified production domain before enforcing email
  verification in development; production always enforces it.

## Historical Arcjet and Atlas verification

These are historical development results, not verification of your future deployment.
The $0 deployment replaces Arcjet with local rate limits and retains workspace
JWT/role authorization. See [DEPLOYMENT.md](DEPLOYMENT.md) for current configuration.
- A Phase 1 live smoke request reached Arcjet successfully for registration
  and login. This confirms initialization and request handling, but is not a
  comprehensive rate-limit or bot-detection test.
- The updated MongoDB URI was verified against Atlas. Startup connected before
  the API began listening.
- A temporary live user completed registration, login, profile retrieval, and
  workspace create/read/update/delete. The user and workspace were confirmed
  in Atlas and removed after the smoke test.
- The Phase 1B browser smoke test also confirmed header selection, refresh
  persistence, workspace navigation, populated member display, immediate cache
  updates after editing, safe empty-state fallback after deletion, and logout
  after a profile `401`.
- The Phase 1C browser smoke test used two new temporary Atlas users. It
  confirmed invitation creation through a development URL, authenticated
  acceptance, selector persistence, two-user membership display, member-to-
  viewer role changes, permission-aware read-only UI, owner removal, access
  revocation, invitation revocation, protected-route redirects, and profile
  `401` force logout.
- Arcjet returned live decisions for the Phase 1C registration and login
  requests. An initial reserved-domain address was rejected as expected; the
  valid smoke registrations and logins were allowed.
- Resend invitation delivery was attempted but not verified in an inbox. The
  development invitation URL was used, as intended until a production domain
  is configured.
- Phase 1C cleanup removed both temporary users, the workspace, and both
  invitation documents. Atlas follow-up counts were zero for all three record
  types.
- Phase 2C live checks covered real pointer and keyboard reordering, movement
  into an empty column, fallback buttons, same-column persistence, optimistic
  rollback after a forced stale-version conflict, direct Task navigation,
  checklist and comment editing, activity generation, and viewer read-only
  rendering. Temporary Atlas records created for this checkpoint were removed
  after verification.

## Pre-launch verification

See [DEPLOYMENT.md](DEPLOYMENT.md), [SMOKE_TEST.md](SMOKE_TEST.md), and
[BUILD_WARNINGS.md](BUILD_WARNINGS.md). Production builds require an explicit public
HTTPS `VITE_API_URL`; run the development server for localhost testing.
