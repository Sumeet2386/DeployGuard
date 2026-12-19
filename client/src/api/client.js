const API_BASE = import.meta.env.VITE_API_URL || '/api';

export function getStoredToken() {
  return localStorage.getItem('deployguard_token') || '';
}

export function setStoredToken(token) {
  if (token) {
    localStorage.setItem('deployguard_token', token);
  } else {
    localStorage.removeItem('deployguard_token');
  }
}

async function request(path, options = {}) {
  const token = getStoredToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok || payload.success === false) {
    const message =
      payload?.error?.message || `Request failed with status ${response.status}`;
    const err = new Error(message);
    err.status = response.status;
    err.details = payload?.error?.details;
    throw err;
  }

  return payload.data;
}

export const api = {
  // Auth
  register: (body) => request('/auth/register', { method: 'POST', body: JSON.stringify(body) }),
  login: (body) => request('/auth/login', { method: 'POST', body: JSON.stringify(body) }),
  demoLogin: () => request('/auth/demo', { method: 'POST' }),
  me: () => request('/auth/me'),

  // GitHub
  githubStatus: () => request('/github/status'),
  githubAuthUrl: () => request('/github/auth'),
  saveGithubToken: (token) =>
    request('/github/token', { method: 'POST', body: JSON.stringify({ token }) }),
  disconnectGithub: () => request('/github/token', { method: 'DELETE' }),
  listGithubRepos: () => request('/github/repos'),
  listBranches: (repo) =>
    request(`/github/branches?repo=${encodeURIComponent(repo)}`),

  // Projects
  listProjects: () => request('/projects'),
  createProject: (body) =>
    request('/projects', { method: 'POST', body: JSON.stringify(body) }),
  getProject: (id) => request(`/projects/${id}`),
  deleteProject: (id) => request(`/projects/${id}`, { method: 'DELETE' }),

  // Assessments
  listAssessments: (projectId = '') =>
    request(`/assessments${projectId ? `?projectId=${encodeURIComponent(projectId)}` : ''}`),
  analyzeRelease: (body) =>
    request('/assessments/analyze', { method: 'POST', body: JSON.stringify(body) }),
  getAssessment: (id) => request(`/assessments/${id}`),
  simulateAssessment: (id, body) =>
    request(`/assessments/${id}/simulate`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  deleteAssessment: (id) => request(`/assessments/${id}`, { method: 'DELETE' }),
};

