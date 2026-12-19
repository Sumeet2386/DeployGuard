# DeployGuard — Intelligent Deployment Risk Assessment Platform

DeployGuard evaluates whether a software release is ready to be deployed into production. Instead of only checking whether code compiles, it inspects **code changes, test/CI results, dependencies, configuration, database migrations, and rollback readiness** to produce a weighted `0–100` risk score, a `Ready / Conditional / Not Ready` decision, an AI/rule-based risk explanation, and an interactive **What-If Simulator**.

---

## Features

- **Project Management:** Register and track software repositories with target environments (`development`, `staging`, `production`) and latest readiness status.
- **GitHub Integration:** Analyze any public GitHub repository URL immediately, or connect via **GitHub OAuth** / **Personal Access Token (PAT)** for private repositories and higher API rate limits. Includes instant sample release presets for zero-setup demos.
- **6-Point Release Analysis:**
  1. **Code Change Analysis** — file count, diff size, and sensitive paths (`auth`, `payments`, `security`).
  2. **Test & CI Analysis** — GitHub Actions workflow status and test coverage in the diff.
  3. **Dependency Analysis** — `package.json` / manifest & lockfile changes.
  4. **Configuration Analysis** — `.env*`, Docker, and deployment config modifications.
  5. **Database Migration Analysis** — schema/migration files and potentially destructive SQL patterns.
  6. **Rollback Readiness Check** — verifies documented recovery procedures.
- **Environment-Aware Risk Scoring (`0–100`):** Applies target environment weights (`production: 1.2x`, `staging: 1.0x`, `development: 0.75x`) and classifies releases as:
  - **Ready** (`0–30`)
  - **Conditional** (`31–65`)
  - **Not Ready** (`66–100`)
- **Component Impact Map:** Maps modified files to affected architectural areas (`Auth`, `Payments`, `Database`, `API`, `Frontend`, `Config/Infra`, `Tests`).
- **AI Risk Explanation (with Deterministic Fallback):** Generates a clear summary via OpenAI when `OPENAI_API_KEY` is configured, and falls back seamlessly to a deterministic explainer when offline or unconfigured.
- **Interactive What-If Simulator:** Toggle remediation items to preview how fixing issues reduces the risk score and changes the deployment decision.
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
    Routes -->|"Evaluate 6 Signals"| Engine["Risk Engine + What-If Simulator"]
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
PORT=5000
MONGODB_URI=mongodb://localhost:27017/deployguard
JWT_SECRET=your_strong_random_secret
CLIENT_URL=http://localhost:5173

# Optional: GitHub OAuth (public repo URLs and PATs work even if left blank)
GITHUB_CLIENT_ID=
GITHUB_CLIENT_SECRET=
GITHUB_CALLBACK_URL=http://localhost:5000/api/github/callback

# Optional: OpenAI API Key (falls back to deterministic explainer if left blank)
OPENAI_API_KEY=
```

---

## Running the Application

Start the backend and frontend in separate terminals:

```bash
# Terminal 1: Start Express API (http://localhost:5000)
npm run dev:server

# Terminal 2: Start React Client (http://localhost:5173)
npm run dev:client
```

Open **http://localhost:5173** in your browser and click **Instant 1-Click Demo Login** (or register a new account).

### Running Tests
```bash
npm test
```
Tests run against an isolated `mongodb-memory-server` instance via Vitest + Supertest, verifying risk scoring rules, input validation, auth protection, assessment creation, What-If simulation, and MongoDB persistence.

---

## Known Limitations

- **Unauthenticated GitHub Rate Limit:** Without GitHub OAuth or a Personal Access Token, GitHub's public API allows 60 requests/hour per IP.
- **Heuristic Static Inspection:** Analyzers inspect commit file metadata, diff patches, and GitHub Actions workflow status rather than executing full target-repo test suites in a container.
- **Single-Commit Scope:** Analysis evaluates the selected commit/branch head rather than multi-commit PR ranges unless a specific commit SHA is supplied.

---

## AI Development Experience & Code0 Activities

> **Note for Submission:** Document 3–5 real development activities performed using the **Code0 VS Code Extension (`frigga.code0`)** below after completing them in VS Code.

### Activity 1: [e.g., Input Validation Refinement with Zod]
- **Task performed using Code0:**
- **Suggestions/changes provided:**
- **Independently verified:**
- **Final outcome:**

### Activity 2: [e.g., Risk Analyzer Edge-Case Handling]
- **Task performed using Code0:**
- **Suggestions/changes provided:**
- **Independently verified:**
- **Final outcome:**

### Activity 3: [e.g., Unit & API Integration Test Generation]
- **Task performed using Code0:**
- **Suggestions/changes provided:**
- **Independently verified:**
- **Final outcome:**

