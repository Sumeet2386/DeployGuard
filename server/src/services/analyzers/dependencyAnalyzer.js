const PACKAGE_VERSION_LINE_REGEX = /^([+-])\s*"([^"]+)":\s*"[\^~>=<]*(\d+)\.\d+/;

function hasMajorVersionUpgrade(patch) {
  if (!patch) return false;
  const addedByPkg = new Map();
  const removedByPkg = new Map();

  for (const line of patch.split('\n')) {
    if (line.startsWith('+++') || line.startsWith('---')) continue;
    const match = line.match(PACKAGE_VERSION_LINE_REGEX);
    if (!match) continue;

    const [, sign, pkgName, majorStr] = match;
    const major = parseInt(majorStr, 10);
    if (sign === '+') {
      addedByPkg.set(pkgName, major);
    } else if (sign === '-') {
      removedByPkg.set(pkgName, major);
    }
  }

  for (const [pkgName, newMajor] of addedByPkg.entries()) {
    const oldMajor = removedByPkg.get(pkgName);
    if (oldMajor !== undefined && newMajor > oldMajor) {
      return true;
    }
  }

  return false;
}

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

      // Check for major version upgrades in package.json patches
      for (const fileObj of manifestFiles) {
        if (!/package\.json/i.test(fileObj.filename)) continue;
        if (hasMajorVersionUpgrade(fileObj.patch)) {
          findings.push({
            id: 'deps-major-version-upgrade',
            category: 'dependencies',
            severity: 'high',
            title: 'Major dependency version upgrade detected',
            description:
              'A major dependency version was upgraded (e.g., ^14.x to ^17.x), which may introduce breaking changes.',
            points: 25,
            affectedFiles: [fileObj.filename],
            recommendation:
              'Review the changelog for the upgraded dependency, run compatibility tests, and verify no breaking changes in production.',
          });
        }
      }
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

