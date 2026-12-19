# DeployGuard — Intelligent Deployment Risk Assessment Platform

**Live Demo:** [https://deployguard-six.vercel.app](https://deployguard-six.vercel.app/)

DeployGuard evaluates whether a software release is ready to be deployed into production. Instead of only checking whether code compiles, it inspects **code changes, test/CI results, dependencies, configuration, database migrations, and rollback readiness** to produce a weighted `0–100` risk score, a `Ready / Conditional / Not Ready` decision, and an AI/rule-based risk explanation.

---

## Features

- **Authenticated User Workspaces:** Users must register and sign in; all projects, GitHub tokens, and assessment reports are scoped and persisted per user in MongoDB.
- **Project Management:** Register and track software repositories with target environments (`development`, `staging`, `production`) and latest readiness status.
- **GitHub Integration:** Analyze any public GitHub repository URL immediately, or connect via **GitHub OAuth** / **Personal Access Token (PAT)** for private repositories and higher API rate limits.
- **6-Point Release Analysis:**
  1. **Code Change Analysis** — file count, diff size, and sensitive paths (`auth`, `payments`, `security`).
  2. **Test & CI Analysis** — GitHub Actions workflow status and test coverage in the diff.
  3. **Dependency Analysis** — `package.json` / manifest & lockfile changes and major version bumps.
  4. **Configuration Analysis** — `.env*`, Docker, and deployment config modifications.
  5. **Database Migration Analysis** — schema/migration files and potentially destructive SQL patterns.
  6. **Rollback Readiness Check** — verifies documented recovery procedures.
- **Environment-Aware Risk Scoring (`0–100`):** Applies target environment weights (`production: 1.2x`, `staging: 1.0x`, `development: 0.75x`) and classifies releases as:
  - **Ready** (`0–30`)
  - **Conditional** (`31–65`)
  - **Not Ready** (`66–100`)
- **Component Impact Map:** Maps modified files to affected architectural areas (`Auth`, `Payments`, `Database`, `API`, `Frontend`, `Config/Infra`, `Tests`).
- **AI Risk Explanation (with Deterministic Fallback):** Generates a clear summary via OpenAI when `OPENAI_API_KEY` is configured, and falls back seamlessly to a deterministic explainer when offline or unconfigured.
- **Assessment History & Markdown Export:** Persists all scans in MongoDB with score deltas and one-click Markdown report copy for PRs/Slack.

---

## Technologies Used

- **MongoDB & Mongoose** — Persistent storage for users, projects, and deployment risk assessments
- **Express.js** — REST API, Zod request validation, JWT authentication, centralized error handling
- **React.js (Vite)** — Interactive dashboard, risk gauge, component impact map, and What-If Simulator
- **Node.js** — Backend runtime & modular 6-analyzer risk engine
- **Vitest, Supertest & MongoDB Memory Server** — Automated unit and API integration testing

---

## Application Architecture

```mermaid
flowchart LR
    Client["React + Vite Client"] -->|"REST JSON + JWT"| API["Express.js API"]
    API -->|"Zod Validation"| Routes["Auth / Projects / GitHub / Assessments"]
    Routes -->|"Fetch Commits, Diffs, CI"| GitHub["GitHub REST API"]
    Routes -->|"Evaluate 6 Signals"| Engine["6-Point Risk Engine"]
    Engine -->|"Optional Summary"| AI["OpenAI / Deterministic Explainer"]
    Routes -->|"Mongoose ODM"| DB[("MongoDB")]
```

---

## Installation & Setup

### Prerequisites
- **Node.js** v18+ (tested on Node v26)
- **MongoDB** (local `mongod` or a free [MongoDB Atlas](https://www.mongodb.com/atlas) connection string)

### 1. Install Dependencies
```bash
npm run install:all
```

### 2. Configure Backend Environment
```bash
cp server/.env.example server/.env
```
Edit `server/.env`:
```env
PORT=5050
MONGODB_URI=mongodb://localhost:27017/deployguard
JWT_SECRET=your_strong_random_secret
CLIENT_URL=http://localhost:5173

# Optional: GitHub OAuth (public repo URLs and PATs work even if left blank)
GITHUB_CLIENT_ID=
GITHUB_CLIENT_SECRET=
GITHUB_CALLBACK_URL=http://localhost:5050/api/github/callback

# Optional: OpenAI API Key (falls back to deterministic explainer if left blank)
OPENAI_API_KEY=
```

---

## Running the Application

Start the backend and frontend in separate terminals:

```bash
# Terminal 1: Start Express API (http://localhost:5050)
npm run dev:server

# Terminal 2: Start React Client (http://localhost:5173)
npm run dev:client
```

Open **http://localhost:5173** in your browser, create an account (or sign in), and run your first repository scan.

### Deploying to Vercel

This repository includes [vercel.json](vercel.json) and a serverless API entrypoint ([api/index.mjs](api/index.mjs)) configured for Vercel:

1. Import `Sumeet2386/DeployGuard` into [Vercel](https://vercel.com/new).
2. Add the following **Environment Variables** in Vercel Project Settings:
   - `MONGODB_URI` — your MongoDB Atlas connection string
   - `JWT_SECRET` — a strong random secret
   - *(Optional)* `OPENAI_API_KEY`, `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`, `GITHUB_CALLBACK_URL`
3. Deploy — Vercel builds `client/dist` and routes `/api/*` to the Express serverless function automatically.

### Running Tests
```bash
npm test
```
Tests run against an isolated `mongodb-memory-server` instance via Vitest + Supertest, verifying risk scoring rules, input validation, auth protection, per-user data isolation, assessment creation, and MongoDB persistence.

---

## Known Limitations

- **Unauthenticated GitHub Rate Limit:** Without GitHub OAuth or a Personal Access Token, GitHub's public API allows 60 requests/hour per IP.
- **Heuristic Static Inspection:** Analyzers inspect commit file metadata, diff patches, and GitHub Actions workflow status rather than executing full target-repo test suites in a container.
- **Single-Commit Scope:** Analysis evaluates the selected commit/branch head rather than multi-commit PR ranges unless a specific commit SHA is supplied.

---

## AI Development Experience & Code0 Activities

During development, the **Code0 (CodeZero) VS Code Extension (`frigga.code0`)** was used with OpenRouter (`Auto (free)`) inside VS Code. Every suggested change was reviewed in diff view and independently verified via automated tests (`npm test`) and production frontend builds (`npm run build:client`).

### Activity 1: Commit SHA Hexadecimal Validation (`server/src/routes/assessments.js`)
- **Task performed using Code0:** Asked CodeZero to update `analyzeSchema` so `commitSha` (when provided and non-empty) must be 7–40 hexadecimal characters while keeping empty/optional values valid.
- **Suggestions/changes provided:** CodeZero added a Zod `.refine()` check on `commitSha` using `/^[0-9a-fA-F]{7,40}$/` while allowing `undefined` and `''`.
- **Independently verified:** Inspected the `git diff` on `server/src/routes/assessments.js` to confirm optional `commitSha` behavior was preserved for branch-head scans and ran `npm test` (`10/10` passing).
- **Final outcome:** Accepted and committed; invalid commit SHAs now fail fast with a `400 Validation failed` response.

### Activity 2: Major Dependency Version Bump Detection (`server/src/services/analyzers/dependencyAnalyzer.js` & `server/tests/riskEngine.test.js`)
- **Task performed using Code0:** Asked CodeZero to inspect `package.json` `patch` diffs in `analyzeDependencies` and flag major version upgrades as a `high` severity finding, along with unit tests.
- **Suggestions/changes provided:** CodeZero added `hasMajorVersionUpgrade(patch)` (+25 raw points, `high` severity) and added 3 unit tests in `server/tests/riskEngine.test.js` covering major bumps, minor bumps, and missing patches.
- **Independently verified:** Reviewed the implementation and ran `npm test` (`8/8` unit tests in `riskEngine.test.js` passed). Also noted during review that `hasMajorVersionUpgrade` compares `maxAdded > minRemoved` across added/removed version lines in the patch rather than pairing by package name—documented as a heuristic trade-off.
- **Final outcome:** Accepted and committed; major upgrades like `"^14.0.0"` → `"^17.2.0"` now trigger a `high` severity finding.

### Activity 3: Detailed Findings Severity Filter (`client/src/pages/ReportPage.jsx`)
- **Task performed using Code0:** Asked CodeZero to add severity filter buttons (`All`, `Critical/High`, `Medium/Low`) above the Detailed Risk Findings list on the report page.
- **Suggestions/changes provided:** CodeZero added `severityFilter` React state, a `filterFindings` helper, and filter toggle buttons in `client/src/pages/ReportPage.jsx`.
- **Independently verified:** Reviewed the diff in `ReportPage.jsx` to confirm all three filter states map cleanly to `critical`/`high` and `medium`/`low` severities, and verified the production bundle with `npm run build:client` (`vite build` succeeded in 591ms).
- **Final outcome:** Accepted and committed; users can interactively filter findings by severity on the report page.

