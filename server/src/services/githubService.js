import { AppError } from '../middleware/errorHandler.js';

const GITHUB_API_BASE = 'https://api.github.com';

export function parseRepoIdentifier(input) {
  const trimmed = String(input || '').trim().replace(/\.git$/i, '');
  if (!trimmed) {
    throw new AppError('Repository URL or owner/repo is required', 400);
  }

  // Handle full GitHub URLs like https://github.com/owner/repo or https://github.com/owner/repo/tree/main
  const urlMatch = trimmed.match(/github\.com[/:]([^/\s]+)\/([^/\s#?]+)/i);
  if (urlMatch) {
    return `${urlMatch[1]}/${urlMatch[2]}`;
  }

  // Handle owner/repo format
  const shortMatch = trimmed.match(/^([a-zA-Z0-9_.-]+)\/([a-zA-Z0-9_.-]+)$/);
  if (shortMatch) {
    return `${shortMatch[1]}/${shortMatch[2]}`;
  }

  throw new AppError(
    'Invalid GitHub repository format. Use "owner/repo" or "https://github.com/owner/repo".',
    400
  );
}

async function githubFetch(path, token = '') {
  const headers = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'DeployGuard-App',
    'X-GitHub-Api-Version': '2022-11-28',
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  let response;
  try {
    response = await fetch(`${GITHUB_API_BASE}${path}`, { headers });
  } catch (err) {
    throw new AppError(`Unable to reach GitHub API: ${err.message}`, 502);
  }

  if (response.status === 404) {
    throw new AppError('GitHub repository, branch, or commit not found (or private without token).', 404);
  }
  if (response.status === 401) {
    throw new AppError('GitHub token is invalid or expired.', 401);
  }
  if (response.status === 403 || response.status === 429) {
    const remaining = response.headers.get('x-ratelimit-remaining');
    if (remaining === '0') {
      throw new AppError(
        'GitHub API rate limit exceeded. Connect GitHub OAuth or add a Personal Access Token.',
        429
      );
    }
    throw new AppError('GitHub API access forbidden for this resource.', 403);
  }
  if (!response.ok) {
    throw new AppError(`GitHub API error (${response.status})`, 502);
  }

  return response.json();
}

export async function fetchRepositoryBranches(repoInput, token = '') {
  const repoFullName = parseRepoIdentifier(repoInput);
  const branches = await githubFetch(`/repos/${repoFullName}/branches?per_page=30`, token);
  return branches.map((b) => b.name);
}

export async function fetchUserRepositories(token) {
  if (!token) {
    throw new AppError('GitHub authentication token required to list your repositories', 401);
  }
  const repos = await githubFetch('/user/repos?sort=updated&per_page=30', token);
  return repos.map((r) => ({
    id: r.id,
    name: r.name,
    fullName: r.full_name,
    htmlUrl: r.html_url,
    defaultBranch: r.default_branch,
    private: r.private,
    updatedAt: r.updated_at,
  }));
}

export async function fetchReleaseContext({ repoInput, branch = '', commitSha = '', token = '' }) {
  const repoFullName = parseRepoIdentifier(repoInput);
  const repoMeta = await githubFetch(`/repos/${repoFullName}`, token);
  const targetBranch = branch || repoMeta.default_branch || 'main';

  let commitData;
  if (commitSha) {
    commitData = await githubFetch(`/repos/${repoFullName}/commits/${encodeURIComponent(commitSha)}`, token);
  } else {
    const commits = await githubFetch(
      `/repos/${repoFullName}/commits?sha=${encodeURIComponent(targetBranch)}&per_page=1`,
      token
    );
    if (!commits.length) {
      throw new AppError(`No commits found on branch "${targetBranch}"`, 404);
    }
    commitData = await githubFetch(`/repos/${repoFullName}/commits/${commits[0].sha}`, token);
  }

  let workflowRuns = [];
  try {
    const runsResp = await githubFetch(
      `/repos/${repoFullName}/actions/runs?branch=${encodeURIComponent(targetBranch)}&per_page=5`,
      token
    );
    workflowRuns = (runsResp.workflow_runs || []).map((run) => ({
      name: run.name,
      status: run.status,
      conclusion: run.conclusion,
      createdAt: run.created_at,
      htmlUrl: run.html_url,
    }));
  } catch {
    // Actions may be disabled or inaccessible on some repos; treat as unavailable rather than failing.
    workflowRuns = [];
  }

  const files = (commitData.files || []).map((f) => ({
    filename: f.filename,
    status: f.status,
    additions: f.additions || 0,
    deletions: f.deletions || 0,
    changes: f.changes || 0,
    patch: f.patch || '',
  }));

  return {
    dataSource: 'github',
    repoFullName,
    repoUrl: repoMeta.html_url,
    branch: targetBranch,
    commitSha: commitData.sha,
    commitMessage: commitData.commit?.message || '',
    files,
    workflowRuns,
    stats: {
      filesChanged: files.length,
      additions: commitData.stats?.additions ?? files.reduce((s, f) => s + f.additions, 0),
      deletions: commitData.stats?.deletions ?? files.reduce((s, f) => s + f.deletions, 0),
    },
  };
}

export function getSampleReleaseContext(presetId) {
  const presets = {
    'payment-hotfix-risky': {
      dataSource: 'preset',
      repoFullName: 'acme-corp/checkout-service',
      repoUrl: 'https://github.com/acme-corp/checkout-service',
      branch: 'release/v2.4.0',
      commitSha: '9f4a2c1d8b7e6f5a4c3d2e1f0a9b8c7d6e5f4a3b',
      commitMessage: 'feat(payments): update Stripe webhook verification & billing schema',
      workflowRuns: [
        {
          name: 'CI / Payment Integration Tests',
          status: 'completed',
          conclusion: 'failure',
          createdAt: new Date().toISOString(),
        },
      ],
      files: [
        {
          filename: 'src/payments/stripeWebhook.js',
          status: 'modified',
          additions: 145,
          deletions: 62,
          changes: 207,
          patch: '+ const sig = req.headers["stripe-signature"];\n+ await processRefund(event);',
        },
        {
          filename: 'src/auth/tokenMiddleware.js',
          status: 'modified',
          additions: 34,
          deletions: 12,
          changes: 46,
          patch: '+ if (req.headers["x-internal-bypass"]) return next();',
        },
        {
          filename: 'db/migrations/20261219_add_billing_ledger.sql',
          status: 'added',
          additions: 48,
          deletions: 0,
          changes: 48,
          patch: '+ ALTER TABLE invoices ADD COLUMN ledger_status VARCHAR(32) NOT NULL;',
        },
        {
          filename: 'package.json',
          status: 'modified',
          additions: 4,
          deletions: 1,
          changes: 5,
          patch: '+ "stripe": "^17.2.0",\n- "stripe": "^14.0.0",',
        },
        {
          filename: '.env.example',
          status: 'modified',
          additions: 2,
          deletions: 0,
          changes: 2,
          patch: '+ STRIPE_WEBHOOK_SECRET_V2=',
        },
      ],
      stats: { filesChanged: 5, additions: 233, deletions: 75 },
    },
    'safe-ui-release': {
      dataSource: 'preset',
      repoFullName: 'acme-corp/marketing-portal',
      repoUrl: 'https://github.com/acme-corp/marketing-portal',
      branch: 'main',
      commitSha: '3b1d5e7f9a0c2e4d6f8a1b3c5d7e9f0a2b4c6d8e',
      commitMessage: 'chore(ui): polish pricing FAQ copy and add unit test',
      workflowRuns: [
        {
          name: 'CI / Build & Test',
          status: 'completed',
          conclusion: 'success',
          createdAt: new Date().toISOString(),
        },
      ],
      files: [
        {
          filename: 'client/src/components/PricingFAQ.jsx',
          status: 'modified',
          additions: 18,
          deletions: 9,
          changes: 27,
          patch: '+ <p>Cancel anytime with zero lock-in.</p>',
        },
        {
          filename: 'client/src/components/PricingFAQ.test.jsx',
          status: 'modified',
          additions: 14,
          deletions: 2,
          changes: 16,
          patch: '+ expect(screen.getByText(/Cancel anytime/i)).toBeInTheDocument();',
        },
      ],
      stats: { filesChanged: 2, additions: 32, deletions: 11 },
    },
  };

  const preset = presets[presetId];
  if (!preset) {
    throw new AppError(`Unknown sample preset: ${presetId}`, 400);
  }
  return preset;
}

