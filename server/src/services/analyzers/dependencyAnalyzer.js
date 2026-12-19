export function analyzeDependencies({ files = [] }) {
  const findings = [];
  const manifestFiles = files.filter((f) =>
    /(package\.json|package-lock\.json|yarn\.lock|pnpm-lock\.yaml|requirements\.txt|go\.mod|pom\.xml)$/i.test(
      f.filename
    )
  );

  if (manifestFiles.length > 0) {
    const hasMajorOrPackageJson = manifestFiles.some((f) => /package\.json|requirements\.txt/i.test(f.filename));
    const hasLockfile = manifestFiles.some((f) => /lock|yarn\.lock|pnpm-lock/i.test(f.filename));

    if (hasMajorOrPackageJson) {
      findings.push({
        id: 'deps-manifest-updated',
        category: 'dependencies',
        severity: 'medium',
        title: 'Runtime dependencies modified',
        description:
          'Dependency manifest files changed, which can introduce breaking API changes or supply-chain/compatibility issues.',
        points: 12,
        affectedFiles: manifestFiles.map((f) => f.filename),
        recommendation:
          'Run `npm audit`, verify changelog for major dependency bumps, and test cold install in staging.',
      });
    }

    if (hasMajorOrPackageJson && !hasLockfile && files.length > 1) {
      findings.push({
        id: 'deps-lockfile-missing',
        category: 'dependencies',
        severity: 'low',
        title: 'Manifest changed without lockfile update',
        description: 'package.json was modified without updating a lockfile, risking non-deterministic builds.',
        points: 6,
        affectedFiles: manifestFiles.map((f) => f.filename),
        recommendation: 'Commit the updated lockfile so production installs exact tested versions.',
      });
    }
  }

  const scoreContribution = findings.reduce((sum, f) => sum + f.points, 0);
  const status = scoreContribution >= 12 ? 'warn' : 'pass';

  return {
    summary: {
      category: 'dependencies',
      label: 'Dependency Analysis',
      status,
      scoreContribution,
      summary:
        manifestFiles.length > 0
          ? `${manifestFiles.length} dependency file(s) modified.`
          : 'No dependency manifest changes detected.',
      details: { manifestFiles: manifestFiles.map((f) => f.filename) },
    },
    findings,
  };
}

