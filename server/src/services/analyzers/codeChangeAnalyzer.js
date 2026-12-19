const SENSITIVE_PATH_PATTERNS = [
  { regex: /(auth|login|session|jwt|oauth|security|rbac|permission)/i, component: 'Auth' },
  { regex: /(payment|billing|stripe|checkout|invoice|refund|wallet)/i, component: 'Payments' },
  { regex: /(migration|schema|prisma|models\/|\.sql$)/i, component: 'Database' },
  { regex: /(config|\.env|docker|vercel\.json|nginx|k8s|helm)/i, component: 'Config/Infra' },
  { regex: /(route|controller|api|endpoint|middleware|server)/i, component: 'API' },
  { regex: /(client|frontend|src\/components|src\/pages|\.jsx?$|\.tsx?$)/i, component: 'Frontend' },
  { regex: /(\.test\.|\.spec\.|__tests__|tests\/)/i, component: 'Tests' },
];

export function detectImpactedComponents(files = []) {
  const components = new Set();
  for (const file of files) {
    const name = file.filename || '';
    for (const pattern of SENSITIVE_PATH_PATTERNS) {
      if (pattern.regex.test(name)) {
        components.add(pattern.component);
      }
    }
  }
  if (components.size === 0 && files.length > 0) {
    components.add('Core');
  }
  return Array.from(components);
}

export function analyzeCodeChanges({ files = [], stats = {} }) {
  const findings = [];
  const filesChanged = stats.filesChanged ?? files.length;
  const totalLines = (stats.additions || 0) + (stats.deletions || 0);

  const criticalFiles = files
    .filter((f) => /(auth|payment|billing|stripe|security|checkout|token)/i.test(f.filename))
    .map((f) => f.filename);

  if (criticalFiles.length > 0) {
    findings.push({
      id: 'code-sensitive-paths',
      category: 'code',
      severity: 'high',
      title: 'Sensitive business-critical modules modified',
      description: `${criticalFiles.length} file(s) in authentication, payment, or security paths were modified.`,
      points: 18,
      affectedFiles: criticalFiles,
      recommendation:
        'Require peer review from a senior domain owner and run targeted regression checks on auth/payment flows.',
    });
  }

  if (filesChanged >= 15 || totalLines >= 600) {
    findings.push({
      id: 'code-large-blast-radius',
      category: 'code',
      severity: 'medium',
      title: 'Large release blast radius',
      description: `Change spans ${filesChanged} files and ${totalLines} total lines, increasing regression probability.`,
      points: 12,
      affectedFiles: files.slice(0, 8).map((f) => f.filename),
      recommendation: 'Split large releases into smaller incremental deployments or gate behind a feature flag.',
    });
  }

  const scoreContribution = findings.reduce((sum, f) => sum + f.points, 0);
  const status = scoreContribution >= 18 ? 'fail' : scoreContribution > 0 ? 'warn' : 'pass';

  return {
    summary: {
      category: 'code',
      label: 'Code Change Analysis',
      status,
      scoreContribution,
      summary:
        findings.length > 0
          ? `${filesChanged} file(s) changed (${totalLines} lines); sensitive paths or large diff detected.`
          : `${filesChanged} file(s) changed (${totalLines} lines) with low structural blast radius.`,
      details: { filesChanged, totalLines, criticalFiles },
    },
    findings,
  };
}

