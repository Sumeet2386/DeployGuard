import { analyzeCodeChanges, detectImpactedComponents } from './analyzers/codeChangeAnalyzer.js';
import { analyzeTests } from './analyzers/testAnalyzer.js';
import { analyzeDependencies } from './analyzers/dependencyAnalyzer.js';
import { analyzeConfig } from './analyzers/configAnalyzer.js';
import { analyzeMigrations } from './analyzers/migrationAnalyzer.js';
import { analyzeRollback } from './analyzers/rollbackAnalyzer.js';

const ENVIRONMENT_MULTIPLIERS = {
  development: 0.75,
  staging: 1.0,
  production: 1.2,
};

export function getDecisionFromScore(score) {
  if (score <= 30) return 'Ready';
  if (score <= 65) return 'Conditional';
  return 'Not Ready';
}

export function computeWeightedScore(rawScore, environment = 'production') {
  const multiplier = ENVIRONMENT_MULTIPLIERS[environment] ?? 1.0;
  return Math.min(100, Math.max(0, Math.round(rawScore * multiplier)));
}

export function evaluateReleaseRisk({
  files = [],
  stats = {},
  workflowRuns = [],
  environment = 'production',
  rollbackPlanProvided = false,
  rollbackNotes = '',
}) {
  const codeResult = analyzeCodeChanges({ files, stats });
  const testResult = analyzeTests({ files, workflowRuns });
  const depResult = analyzeDependencies({ files });
  const configResult = analyzeConfig({ files });
  const migrationResult = analyzeMigrations({ files });
  const rollbackResult = analyzeRollback({
    rollbackPlanProvided,
    rollbackNotes,
    environment,
    hasMigrations: migrationResult.findings.length > 0,
  });

  const analyzers = [
    codeResult.summary,
    testResult.summary,
    depResult.summary,
    configResult.summary,
    migrationResult.summary,
    rollbackResult.summary,
  ];

  const findings = [
    ...codeResult.findings,
    ...testResult.findings,
    ...depResult.findings,
    ...configResult.findings,
    ...migrationResult.findings,
    ...rollbackResult.findings,
  ];

  const rawScore = findings.reduce((sum, f) => sum + f.points, 0);
  const riskScore = computeWeightedScore(rawScore, environment);
  const decision = getDecisionFromScore(riskScore);
  const impactedComponents = detectImpactedComponents(files);
  const recommendations = Array.from(new Set(findings.map((f) => f.recommendation)));

  return {
    rawScore,
    riskScore,
    decision,
    impactedComponents,
    analyzers,
    findings,
    recommendations,
    environmentMultiplier: ENVIRONMENT_MULTIPLIERS[environment] ?? 1.0,
  };
}

export function simulateWhatIf(findings = [], resolvedFindingIds = [], environment = 'production') {
  const resolvedSet = new Set(resolvedFindingIds);
  const remainingFindings = findings.filter((f) => !resolvedSet.has(f.id));
  const simulatedRawScore = remainingFindings.reduce((sum, f) => sum + f.points, 0);
  const simulatedRiskScore = computeWeightedScore(simulatedRawScore, environment);
  const simulatedDecision = getDecisionFromScore(simulatedRiskScore);

  const originalRawScore = findings.reduce((sum, f) => sum + f.points, 0);
  const originalRiskScore = computeWeightedScore(originalRawScore, environment);

  return {
    originalRiskScore,
    simulatedRiskScore,
    scoreReduction: originalRiskScore - simulatedRiskScore,
    simulatedDecision,
    remainingFindingsCount: remainingFindings.length,
    resolvedCount: findings.length - remainingFindings.length,
  };
}

