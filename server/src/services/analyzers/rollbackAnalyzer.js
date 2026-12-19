export function analyzeRollback({
  rollbackPlanProvided = false,
  rollbackNotes = '',
  environment = 'production',
  hasMigrations = false,
}) {
  const findings = [];
  const hasNotes = Boolean(rollbackPlanProvided && String(rollbackNotes).trim().length >= 5);

  if (!rollbackPlanProvided) {
    const points = environment === 'production' ? (hasMigrations ? 22 : 16) : 8;
    findings.push({
      id: 'rollback-plan-missing',
      category: 'rollback',
      severity: environment === 'production' ? 'high' : 'medium',
      title: 'No rollback or recovery plan documented',
      description:
        hasMigrations
          ? 'Database/schema changes are included without a documented rollback procedure.'
          : 'No rollback strategy or recovery plan was confirmed for this release.',
      points,
      affectedFiles: [],
      recommendation:
        'Document a clear rollback procedure (e.g., revert commit, previous container tag, or DB down-migration) before deploying.',
    });
  } else if (!hasNotes) {
    findings.push({
      id: 'rollback-notes-thin',
      category: 'rollback',
      severity: 'low',
      title: 'Rollback plan confirmed without specific steps',
      description: 'Rollback checkbox was marked, but detailed recovery instructions were omitted.',
      points: 4,
      affectedFiles: [],
      recommendation: 'Add specific rollback commands or tag references so any on-call engineer can execute it.',
    });
  }

  const scoreContribution = findings.reduce((sum, f) => sum + f.points, 0);
  const status = scoreContribution >= 16 ? 'fail' : scoreContribution > 0 ? 'warn' : 'pass';

  return {
    summary: {
      category: 'rollback',
      label: 'Rollback Readiness Check',
      status,
      scoreContribution,
      summary: rollbackPlanProvided
        ? hasNotes
          ? 'Rollback plan confirmed with recovery notes.'
          : 'Rollback plan confirmed (add detailed steps for best practice).'
        : 'Rollback plan is missing.',
      details: { rollbackPlanProvided, hasNotes },
    },
    findings,
  };
}

