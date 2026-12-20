# DeployGuard — Intelligent Deployment Risk Assessment Platform

[![DeployGuard CI](https://github.com/Sumeet2386/DeployGuard/actions/workflows/ci.yml/badge.svg)](https://github.com/Sumeet2386/DeployGuard/actions/workflows/ci.yml)
[![Live Demo](https://img.shields.io/badge/Live%20Demo-Vercel-000000?logo=vercel)](https://deployguard-six.vercel.app/)
[![Stack](https://img.shields.io/badge/Stack-MERN-10b981)](#technologies-used)

**Live Application:** [https://deployguard-six.vercel.app](https://deployguard-six.vercel.app/)  
**Repository:** [https://github.com/Sumeet2386/DeployGuard](https://github.com/Sumeet2386/DeployGuard)

DeployGuard is a full-stack **MERN** pre-deployment release gate that evaluates whether a software release is safe to ship into production. Instead of only checking whether code compiles, DeployGuard inspects **code changes, CI/test runs, dependency upgrades, configuration changes, database migrations, and rollback readiness** to produce an environment-weighted `0–100` risk score, a clear `Ready / Conditional / Not Ready` decision, impacted component mapping, and actionable remediation guidance.

### Quick Navigation
[Problem & Approach](#problem-statement--engineering-approach) · [Features](#key-features) · [Architecture](#application-architecture) · [API Endpoints](#api-endpoints) · [Setup & Run](#installation--running-locally) · [Testing & Limitations](#testing--known-limitations) · [Screenshots](#screenshots--demonstration) · [Code0 Activities](#ai-development-experience--code0-activities)

---

## Problem Statement & Engineering Approach

Traditional CI/CD pipelines answer *"Does the code build?"* but not *"What is the operational risk of releasing this change right now?"* A release with a passing build can still cause an outage when:
- Sensitive modules (`auth`, `payments`, `migrations`) are modified without accompanying test updates.
- Environment templates or infrastructure configs change without verifying target secrets.
- A dependency undergoes a major version bump with breaking API changes.
- A database migration is introduced without a documented rollback procedure.

**DeployGuard** solves this by analyzing real GitHub commit diffs, GitHub Actions workflow runs, and repository runbooks (`ROLLBACK.md` / `RUNBOOK.md`) across **6 modular analyzers**, weighting the raw risk score by target environment (`production: 1.2x`, `staging: 1.0x`, `development: 0.75x`), and persisting every assessment per authenticated user in MongoDB.

---

## Key Features

- **Strict User Authentication & Data Isolation:** Users register and explicitly sign in with email/password (JWT-authenticated, rate-limited). All projects, encrypted GitHub tokens, and assessment reports are scoped per user in MongoDB.
- **Public & Private GitHub Repository Scanning:** Inspects any public GitHub repository immediately, or connects private repositories via **GitHub OAuth** or a **Personal Access Token (PAT)** encrypted at rest with **AES-256-GCM**.
- **6-Point Release Risk Engine:**

| Analyzer | Signals Evaluated | Risk Weighting |
| :--- | :--- | :--- |
| **1. Code Changes** | Sensitive paths (`auth`, `payment`, `billing`, `security`, `token`), large diff blast radius (`>= 15` files or `>= 600` lines), and impacted component mapping | `+18` (high), `+12` (medium) |
| **2. Tests & CI** | Latest GitHub Actions workflow conclusion (`failure`, `timed_out`, in-progress) and whether source edits include test updates | `+28` (critical), `+14` / `+10` (medium) |
| **3. Dependencies** | Manifest changes (`package.json`, `requirements.txt`, etc.), **per-package major version bumps**, and missing lockfile updates | `+25` (high), `+12` (medium), `+6` (low) |
| **4. Configuration** | `.env*` modifications and infrastructure/config changes (`Dockerfile`, `vercel.json`, `config/`, `.yml`) | `+14` (high), `+8` (medium) |
| **5. DB Migrations** | Schema/migration/model edits and potentially breaking SQL (`DROP TABLE`, `DROP COLUMN`, `ALTER TABLE`, `NOT NULL`) | `+18` (high), `+10` (medium) |
| **6. Rollback Readiness** | Release rollback notes, plus automatic detection of `ROLLBACK.md` / `RUNBOOK.md` in the repository root | `+16` prod (`+22` w/ migrations), `+8` non-prod |

- **Environment-Aware Decisions (`0–100`):**
  - `0–30` → **Ready**
  - `31–65` → **Conditional**
  - `66–100` → **Not Ready**
- **Closed-Loop Remediation & Re-scan:** Document a missing rollback plan directly on an assessment report (`PATCH /api/assessments/:id/rollback`) to persist notes and re-score immediately, or click **Re-scan Latest** to evaluate newly pushed commits with score-delta tracking.
- **AI Risk Explanation with Deterministic Fallback:** Generates concise release summaries via OpenAI when `OPENAI_API_KEY` is configured, and falls back seamlessly to a deterministic rule-based explainer when offline or unconfigured.
- **Markdown Report Export:** One-click **Copy Markdown Report** for pasting directly into pull requests or Slack channels.

---

## Technologies Used

| Layer | Technology | Purpose |
| :--- | :--- | :--- |
| **Database** | MongoDB Atlas & Mongoose ODM | Persistent storage for users, projects, and assessment history with compound indexing |
| **Backend** | Node.js & Express.js | Modular REST API, JWT auth, rate limiting, and centralized error handling |
| **Validation & Security** | Zod, `bcryptjs`, `helmet`, `crypto` (AES-256-GCM) | Strict input validation, password hashing, HTTP security headers, and encrypted token storage |
| **Frontend** | React 18, Vite, React Router, `lucide-react` | Responsive DevOps console, risk gauge, severity filter, and assessment history |
| **Testing & CI** | Vitest, Supertest, `mongodb-memory-server`, GitHub Actions | Isolated unit & API integration testing + automated CI on every push |
| **Deployment** | Vercel (`vercel.json` + serverless `api/index.mjs`) | Production SPA hosting and serverless Express API |

---

## Application Architecture

```mermaid
flowchart LR
    Client["React 18 + Vite SPA"] -->|"REST JSON + Bearer JWT"| API["Express.js API / Vercel Serverless"]
    API -->|"Zod Validation & Rate Limit"| Routes["Auth / Projects / GitHub / Assessments"]
    Routes -->|"Parallel Fetch (8s Timeout)"| GitHub["GitHub REST API (Commits, Actions, Runbooks)"]
    Routes -->|"Evaluate 6 Signals"| Engine["6-Point Risk Engine"]
    Engine -->|"Optional LLM / Deterministic Fallback"| Explainer["Risk Explainer"]
    Routes -->|"Mongoose ODM (AES-256-GCM Tokens)"| DB[("MongoDB Atlas")]
```

### Project Structure

```text
DeployGuard/
├── api/index.mjs                  # Vercel serverless Express entrypoint
├── client/                        # React 18 + Vite frontend
│   └── src/
│       ├── api/client.js          # Fetch wrapper with JWT handling
│       ├── components/            # Navbar, DecisionBadge, RiskGauge
│       ├── context/AuthContext.jsx
│       └── pages/                 # Landing, Auth, Dashboard, Scan, Report
├── server/                        # Node.js + Express backend
│   ├── src/
│   │   ├── config/                # env.js, db.js (cached serverless connection)
│   │   ├── middleware/            # auth.js, validate.js, rateLimit.js, errorHandler.js
│   │   ├── models/                # User, Project, Assessment
│   │   ├── routes/                # auth, github, projects, assessments
│   │   ├── services/              # githubService, riskEngine, aiExplainer, 6 analyzers
│   │   └── utils/                 # AES-256-GCM crypto helper
│   └── tests/                     # riskEngine.test.js, api.test.js, security.test.js
├── .github/workflows/ci.yml       # Automated test & build CI
├── ROLLBACK.md                    # Production recovery runbook
└── vercel.json                    # Vercel build & SPA/API routing config
```

---

## API Endpoints

| Method & Endpoint | Auth | Description |
| :--- | :---: | :--- |
| `GET /api/health` | Public | API & MongoDB connection health check |
| `POST /api/auth/register` | Public | Register a new user account (rate-limited; requires subsequent login) |
| `POST /api/auth/login` | Public | Authenticate user and issue JWT (rate-limited) |
| `GET /api/auth/me` | JWT | Fetch current authenticated user profile |
| `GET /api/github/status` | JWT | Check GitHub OAuth / PAT connection status |
| `POST /api/github/token` | JWT | Validate and store encrypted GitHub PAT for private repos |
| `GET/POST/DELETE /api/projects` | JWT | Manage user-scoped software projects |
| `POST /api/assessments/analyze` | JWT | Fetch GitHub release signals, run 6 analyzers, and save assessment |
| `GET /api/assessments` | JWT | List assessment history for the logged-in user |
| `PATCH /api/assessments/:id/rollback` | JWT | Document rollback notes and re-score the assessment |

---

## Installation & Running Locally

### Prerequisites
- **Node.js** v18+ (tested on Node v26)
- **MongoDB** (local instance or [MongoDB Atlas](https://www.mongodb.com/atlas) URI)

### 1. Clone & Install Dependencies
```bash
git clone https://github.com/Sumeet2386/DeployGuard.git
cd DeployGuard
npm run install:all
```

### 2. Configure Environment Variables
```bash
cp server/.env.example server/.env
```
Update `server/.env`:
```env
PORT=5050
NODE_ENV=development
MONGODB_URI=mongodb://localhost:27017/deployguard
JWT_SECRET=replace_with_strong_random_secret
CLIENT_URL=http://localhost:5173

# Optional: GitHub OAuth & OpenAI API Key
GITHUB_CLIENT_ID=
GITHUB_CLIENT_SECRET=
GITHUB_CALLBACK_URL=http://localhost:5050/api/github/callback
OPENAI_API_KEY=
```

### 3. Run Development Servers
Start backend and frontend in two separate terminals:
```bash
# Terminal 1 — Express API (http://localhost:5050)
npm run dev:server

# Terminal 2 — React Client (http://localhost:5173)
npm run dev:client
```
Open **http://localhost:5173**, register an account, sign in, and scan any public or private GitHub repository.

### 4. Deploying to Vercel
This repository is pre-configured with [vercel.json](vercel.json) and [api/index.mjs](api/index.mjs):
1. Import `Sumeet2386/DeployGuard` into Vercel using the **Other** Application Preset.
2. Set `MONGODB_URI` and `JWT_SECRET` in Vercel Environment Variables (and allow `0.0.0.0/0` in MongoDB Atlas Network Access).
3. Deploy — Vercel builds `client/dist` and routes `/api/*` to the serverless Express function.

---

## Testing & Known Limitations

### Automated Tests
```bash
npm test
```
Runs **3 test suites (14 tests)** via **Vitest**, **Supertest**, and **`mongodb-memory-server`**:
- `riskEngine.test.js` (9 tests): Repo URL parsing, `Ready`/`Conditional`/`Not Ready` scoring, environment multipliers, and per-package major version upgrade detection.
- `api.test.js` (3 tests): Health check, registration-before-login flow, `401` unauthenticated rejection, private repo token forwarding, rollback re-scoring, cascade project/assessment deletion, and strict cross-user data isolation.
- `security.test.js` (2 tests): AES-256-GCM encryption/decryption round-trips for stored GitHub tokens.

### Known Limitations
- **Unauthenticated GitHub Rate Limit:** Public GitHub API calls without OAuth or a PAT are limited to 60 requests/hour per IP.
- **Static & Metadata Inspection:** Analyzers evaluate commit diffs, file paths, and GitHub Actions workflow status rather than executing target-repository test suites in an isolated container.
- **Single-Commit Scope:** Assessments inspect the selected commit or branch head rather than multi-commit pull request ranges unless a specific commit SHA is provided.

---

## Screenshots & Demonstration

- **Live Deployment:** [https://deployguard-six.vercel.app](https://deployguard-six.vercel.app/)

### 1. Landing Page & Release Gate Preview
![DeployGuard Landing Page](docs/screenshots/01-landing.jpg)

### 2. User Registration & Authentication
Users register and explicitly sign in to access their isolated project and assessment workspace.
![Create DeployGuard Account](docs/screenshots/02-auth.jpg)

### 3. Deployment Risk Dashboard
Displays registered repositories, aggregate risk metrics, and recent assessment history stored per user in MongoDB Atlas.
![Deployment Risk Dashboard](docs/screenshots/03-dashboard.jpg)

### 4. New Deployment Assessment
Supports public GitHub repositories, private repositories via encrypted Personal Access Token / OAuth, target environment weighting, and rollback confirmation.
![New Deployment Assessment](docs/screenshots/04-new-scan.jpg)

### 5. Assessment Report — Score, Decision & Impacted Components
Shows the `0–100` risk score, readiness decision, score delta, risk explanation, impacted components, and one-click **Re-scan Latest** / **Copy Markdown Report**.
![Assessment Report Overview](docs/screenshots/05-report-overview.jpg)

### 6. 6-Point Release Analysis & Rollback Documentation
Breaks down Code Changes, Tests & CI, Dependencies, Configuration, DB Migrations, and Rollback Readiness, with inline rollback documentation and re-scoring.
![6-Point Release Analysis](docs/screenshots/06-six-point-analysis.jpg)

### 7. Detailed Risk Findings & Severity Filter
Lists each finding with affected files, severity filtering (`All`, `Critical/High`, `Medium/Low`), and concrete remediation recommendations.
![Detailed Risk Findings](docs/screenshots/07-detailed-findings.jpg)

---

## AI Development Experience & Code0 Activities

During development, the **Code0 (CodeZero) VS Code Extension (`frigga.code0`)** was used inside VS Code. Rather than accepting suggestions blindly, every change was inspected via `git diff`, evaluated for edge cases, and verified with `npm test` and `npm run build:client`.

### Activity 1: Commit SHA Hexadecimal Validation (`server/src/routes/assessments.js`)
- **Task performed using Code0:** Used CodeZero to tighten `analyzeSchema` so `commitSha` (when provided and non-empty) must be 7–40 hexadecimal characters while still allowing optional empty strings for branch-head scans.
- **Suggestions/changes provided:** CodeZero added a Zod `.refine()` check on `commitSha` matching `/^[0-9a-fA-F]{7,40}$/` when non-empty.
- **Independently verified:** Inspected the diff to verify branch-head scans without a SHA remained valid and ran `npm test` to confirm all validation and API tests passed.
- **Final outcome:** Accepted and committed; malformed commit SHAs now fail fast with a `400 Validation failed` response.

### Activity 2: Major Dependency Version Bump Detection (`server/src/services/analyzers/dependencyAnalyzer.js` & `server/tests/riskEngine.test.js`)
- **Task performed using Code0:** Asked CodeZero to inspect `package.json` patch diffs in `analyzeDependencies` and flag major version upgrades as a `high` severity finding with unit tests.
- **Suggestions/changes provided:** CodeZero added `hasMajorVersionUpgrade(patch)` (`+25` raw points, `high` severity) and added 3 unit tests in `riskEngine.test.js`.
- **Independently verified:** Reviewed the implementation and noticed a subtle edge case: the initial helper compared `maxAdded > minRemoved` across *all* version lines in a patch, which could falsely flag swapping two unrelated packages (e.g., removing `lodash ^4` and adding `zod ^5`). Refactored it to match versions **per package name** and added a regression test in `riskEngine.test.js`.
- **Final outcome:** Verified `9/9` unit tests passing in `riskEngine.test.js`; major upgrades on the same package are flagged accurately without false positives.

### Activity 3: Detailed Findings Severity Filter (`client/src/pages/ReportPage.jsx`)
- **Task performed using Code0:** Asked CodeZero to add severity filter buttons (`All`, `Critical/High`, `Medium/Low`) above the Detailed Risk Findings list on the report page.
- **Suggestions/changes provided:** CodeZero added `severityFilter` state, a `filterFindings` helper, and interactive filter buttons in `client/src/pages/ReportPage.jsx`.
- **Independently verified:** Checked the rendered UI and filter logic for all severity levels, aligned styling with the light-mode DevOps theme, and verified the production bundle with `npm run build:client`.
- **Final outcome:** Accepted and deployed; users can filter findings by severity directly on the live report page.

### Activity 4: Cascade Project & Assessment Deletion Test (`server/tests/api.test.js`)
- **Task performed using Code0:** Asked CodeZero to add an integration test verifying that deleting a project via `DELETE /api/projects/:id` also removes its associated assessments from MongoDB.
- **Suggestions/changes provided:** CodeZero added a full end-to-end test in `server/tests/api.test.js` that registers/logs in a user, creates a project and assessment, calls `DELETE /api/projects/:id`, and asserts both `Project.findById` and `Assessment.findById` return `null`.
- **Independently verified:** Inspected `git diff` across the workspace (catching and reverting an unrelated accidental removal in `ReportPage.jsx`) and ran `npm test` (`14/14` tests passing).
- **Final outcome:** Accepted and committed; cascade deletion behavior is now covered by automated integration tests.
