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
    response = await fetch(`${GITHUB_API_BASE}${path}`, {
      headers,
      signal: AbortSignal.timeout(8000),
    });
  } catch (err) {
    if (err.name === 'TimeoutError' || err.name === 'AbortError') {
      throw new AppError('GitHub API request timed out after 8 seconds', 504);
    }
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

  const commitPromise = commitSha
    ? githubFetch(`/repos/${repoFullName}/commits/${encodeURIComponent(commitSha)}`, token)
    : githubFetch(
        `/repos/${repoFullName}/commits?sha=${encodeURIComponent(targetBranch)}&per_page=1`,
        token
      ).then((commits) => {
        if (!commits.length) {
          throw new AppError(`No commits found on branch "${targetBranch}"`, 404);
        }
        return githubFetch(`/repos/${repoFullName}/commits/${commits[0].sha}`, token);
      });

  const workflowPromise = githubFetch(
    `/repos/${repoFullName}/actions/runs?branch=${encodeURIComponent(targetBranch)}&per_page=5`,
    token
  )
    .then((runsResp) =>
      (runsResp.workflow_runs || []).map((run) => ({
        name: run.name,
        status: run.status,
        conclusion: run.conclusion,
        createdAt: run.created_at,
        htmlUrl: run.html_url,
      }))
    )
    .catch(() => []);

  const runbookPromise = Promise.any([
    githubFetch(
      `/repos/${repoFullName}/contents/ROLLBACK.md?ref=${encodeURIComponent(targetBranch)}`,
      token
    ).then(() => 'ROLLBACK.md'),
    githubFetch(
      `/repos/${repoFullName}/contents/RUNBOOK.md?ref=${encodeURIComponent(targetBranch)}`,
      token
    ).then(() => 'RUNBOOK.md'),
  ]).catch(() => '');

  const [commitData, workflowRuns, detectedRunbook] = await Promise.all([
    commitPromise,
    workflowPromise,
    runbookPromise,
  ]);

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
    detectedRunbook,
    stats: {
      filesChanged: files.length,
      additions: commitData.stats?.additions ?? files.reduce((s, f) => s + f.additions, 0),
      deletions: commitData.stats?.deletions ?? files.reduce((s, f) => s + f.deletions, 0),
    },
  };
}

