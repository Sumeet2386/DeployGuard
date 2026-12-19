export function analyzeTests({ files = [], workflowRuns = [] }) {
  const findings = [];

  const isTestFile = (name) => /(\.test\.|\.spec\.|__tests__|\/tests\/)/i.test(name);
  const isCodeFile = (name) =>
    /\.(js|jsx|ts|tsx|py|go|java|rb|php)$/i.test(name) && !isTestFile(name);

  const codeFiles = files.filter((f) => isCodeFile(f.filename));
  const testFiles = files.filter((f) => isTestFile(f.filename));

  const latestRun = workflowRuns[0];
  if (latestRun) {
    if (latestRun.conclusion === 'failure' || latestRun.conclusion === 'timed_out') {
      findings.push({
        id: 'tests-ci-failing',
        category: 'tests',
        severity: 'critical',
        title: 'CI / automated test workflow is failing',
        description: `Latest GitHub Actions workflow "${latestRun.name}" finished with "${latestRun.conclusion}".`,
        points: 28,
        affectedFiles: [],
        recommendation: 'Fix failing CI test suites and verify a green workflow run before deploying.',
      });
    } else if (latestRun.status !== 'completed') {
      findings.push({
        id: 'tests-ci-in-progress',
        category: 'tests',
        severity: 'medium',
        title: 'CI workflow has not completed yet',
        description: `Workflow "${latestRun.name}" is currently "${latestRun.status}".`,
        points: 10,
        affectedFiles: [],
        recommendation: 'Wait for all CI checks to finish before promoting the release.',
      });
    }
  } else if (codeFiles.length > 0 && testFiles.length === 0) {
    findings.push({
      id: 'tests-no-ci-no-test-diff',
      category: 'tests',
      severity: 'medium',
      title: 'No CI runs detected and no test files updated',
      description: 'Source code changed without accompanying test updates or CI verification.',
      points: 14,
      affectedFiles: codeFiles.map((f) => f.filename),
      recommendation: 'Run automated tests locally or configure GitHub Actions CI and add tests for changed behavior.',
    });
  }

  if (codeFiles.length > 0 && testFiles.length === 0 && latestRun?.conclusion === 'failure') {
    findings.push({
      id: 'tests-missing-coverage-for-changes',
      category: 'tests',
      severity: 'medium',
      title: 'Source files modified without test updates',
      description: `${codeFiles.length} source file(s) changed, but 0 test files were updated in this commit.`,
      points: 10,
      affectedFiles: codeFiles.map((f) => f.filename),
      recommendation: 'Add unit or integration tests covering the modified source files.',
    });
  }

  const scoreContribution = findings.reduce((sum, f) => sum + f.points, 0);
  const status = findings.some((f) => f.severity === 'critical')
    ? 'fail'
    : scoreContribution > 0
    ? 'warn'
    : 'pass';

  return {
    summary: {
      category: 'tests',
      label: 'Test & CI Analysis',
      status,
      scoreContribution,
      summary: latestRun
        ? `CI "${latestRun.name}": ${latestRun.conclusion || latestRun.status}; ${testFiles.length} test file(s) in diff.`
        : `${testFiles.length} test file(s) updated; no GitHub Actions runs found.`,
      details: {
        latestRun: latestRun || null,
        testFilesCount: testFiles.length,
        codeFilesCount: codeFiles.length,
      },
    },
    findings,
  };
}

