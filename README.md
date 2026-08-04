# FlowDesk

FlowDesk is an in-progress full-stack project-management application built
with React Router, TypeScript, Express, and MongoDB. The current version
contains the authentication foundation and protected dashboard shell.
The backend Workspace foundation is implemented; frontend workspace
integration, projects, and tasks are planned for later phases.

## Current features

- Registration and login with server-side validation
- JWT-protected API routes and dashboard access
- Email-verification and password-reset infrastructure through Resend
- Session restoration and automatic logout after unauthorized API responses
- Protected dashboard with a responsive, collapsible sidebar
- Protected Workspace CRUD APIs with centralized role authorization
- Workspace selector, creation flow, list, details, members, and settings UI

Email-verification enforcement during login is intentionally disabled until a
production Resend domain is configured. The email functionality remains in
place; this is a deferred production configuration, not a removed feature.

## Requirements

- Node.js 20 or newer
- npm
- MongoDB running locally or a reachable MongoDB Atlas database
- An Arcjet key for the authentication endpoints
- A Resend API key to send verification and password-reset emails

The repository was verified with Node.js 22 and npm 10.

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
| `ARCJET_ENV` | Arcjet environment, normally `development` locally |
| `ARCJET_KEY` | Arcjet site key used by authentication protection |
| `RESEND_API` | Resend API key used by verification and reset emails |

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
| Manage non-owner members later | Yes | Yes | No | No |
| Remove or change the owner | Yes | No | No | No |
| Delete workspace | Yes | No | No | No |

Permission resolution is centralized in
`backend/middleware/workspace-auth.js`. Invitation and member-management
endpoints are intentionally deferred to the next workspace slice.

## Workspace frontend

Authenticated users can manage workspaces through these screens:

| Route | Screen |
| --- | --- |
| `/dashboard/workspaces` | Workspace list, empty state, selection, and creation |
| `/dashboard/workspaces/:workspaceId` | Workspace details and read-only members list |
| `/dashboard/workspaces/:workspaceId/settings` | Permission-aware editing and deletion |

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

Membership is read-only in this phase. Invitations, role changes, member
removal, and ownership transfer are intentionally deferred.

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

There is no lint command configured yet.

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
- Logout clears the stored token and authenticated user state.
- Resend's default onboarding sender is suitable only for its allowed test
  recipients. Configure a verified production domain before enforcing email
  verification during login.

## Arcjet and Atlas verification

- `ARCJET_KEY` is loaded from `backend/.env`; it is never committed.
- Arcjet remains applied to registration, login, and forgot-password. Workspace
  endpoints use JWT authentication plus workspace role authorization.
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
