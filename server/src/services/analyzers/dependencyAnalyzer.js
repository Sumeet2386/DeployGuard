const MAJOR_VERSION_REGEX = /(\^|~)(\d+)\.(\d+)/;

function hasMajorVersionUpgrade(patch) {
  if (!patch) return false;
  // Look for a pattern like "+ \"name\": \"^14.0.0\"" followed by "- \"name\": \"^17.0.0\""
  // or any addition of a major version bump (^N.M -> ^(N+1).M)
  const additions = patch.split('\n').filter((line) => line.startsWith('+') && !line.startsWith('+++'));
  const removals = patch.split('\n').filter((line) => line.startsWith('-') && !line.startsWith('---'));

  const addedVersions = additions
    .map((line) => {
      const m = line.match(MAJOR_VERSION_REGEX);
      return m ? parseInt(m[2], 10) : null;
    })
    .filter((v) => v !== null);

  const removedVersions = removals
    .map((line) => {
      const m = line.match(MAJOR_VERSION_REGEX);
      return m ? parseInt(m[2], 10) : null;
    })
    .filter((v) => v !== null);

  if (addedVersions.length === 0 || removedVersions.length === 0) return false;

  // Flag if any added version is strictly greater than any removed version (major bump)
  const maxAdded = Math.max(...addedVersions);
  const minRemoved = Math.min(...removedVersions);
  return maxAdded > minRemoved;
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

