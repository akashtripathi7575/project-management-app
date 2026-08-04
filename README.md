# FlowDesk

FlowDesk is an in-progress full-stack project-management application built
with React Router, TypeScript, Express, and MongoDB. The current version
contains the authentication foundation and protected dashboard shell.
Workspace, project, and task management are planned for later phases.

## Current features

- Registration and login with server-side validation
- JWT-protected API routes and dashboard access
- Email-verification and password-reset infrastructure through Resend
- Session restoration and automatic logout after unauthorized API responses
- Protected dashboard with a responsive, collapsible sidebar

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
