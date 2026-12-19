export function analyzeConfig({ files = [] }) {
  const findings = [];
  const configFiles = files.filter((f) =>
    /(\.env|config\/|dockerfile|docker-compose|vercel\.json|netlify\.toml|nginx|\.ya?ml$)/i.test(
      f.filename
    )
  );

  const envFiles = configFiles.filter((f) => /\.env/i.test(f.filename));

  if (envFiles.length > 0) {
    findings.push({
      id: 'config-env-changed',
      category: 'config',
      severity: 'high',
      title: 'Environment variable configuration changed',
      description:
        'Environment template or config files changed. Missing secrets in the target environment can cause startup crashes.',
      points: 14,
      affectedFiles: envFiles.map((f) => f.filename),
      recommendation:
        'Verify all new environment variables and secrets are provisioned in the target environment before deploy.',
    });
  } else if (configFiles.length > 0) {
    findings.push({
      id: 'config-infra-changed',
      category: 'config',
      severity: 'medium',
      title: 'Infrastructure or runtime configuration modified',
      description: `${configFiles.length} configuration/deployment file(s) were modified.`,
      points: 8,
      affectedFiles: configFiles.map((f) => f.filename),
      recommendation: 'Validate configuration changes in staging before promoting to production.',
    });
  }

  const scoreContribution = findings.reduce((sum, f) => sum + f.points, 0);
  const status = scoreContribution >= 14 ? 'fail' : scoreContribution > 0 ? 'warn' : 'pass';

  return {
    summary: {
      category: 'config',
      label: 'Configuration Analysis',
      status,
      scoreContribution,
      summary:
        configFiles.length > 0
          ? `${configFiles.length} config/environment file(s) modified.`
          : 'No configuration or environment changes detected.',
      details: { configFiles: configFiles.map((f) => f.filename) },
    },
    findings,
  };
}

