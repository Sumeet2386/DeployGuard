import { describe, expect, it } from 'vitest';
import {
  computeWeightedScore,
  evaluateReleaseRisk,
  getDecisionFromScore,
  simulateWhatIf,
} from '../src/services/riskEngine.js';
import { getSampleReleaseContext, parseRepoIdentifier } from '../src/services/githubService.js';
import { analyzeDependencies } from '../src/services/analyzers/dependencyAnalyzer.js';

describe('parseRepoIdentifier', () => {
  it('parses GitHub HTTPS URLs and owner/repo strings', () => {
    expect(parseRepoIdentifier('https://github.com/expressjs/express')).toBe('expressjs/express');
    expect(parseRepoIdentifier('https://github.com/expressjs/express.git')).toBe('expressjs/express');
    expect(parseRepoIdentifier('expressjs/express')).toBe('expressjs/express');
  });

  it('throws on invalid repository formats', () => {
    expect(() => parseRepoIdentifier('not-a-valid-repo')).toThrow();
  });
});

describe('analyzeDependencies', () => {
  it('flags major version upgrade in package.json patch as high severity', () => {
    const files = [
      {
        filename: 'package.json',
        status: 'modified',
        additions: 1,
        deletions: 1,
        changes: 2,
        patch: '+ "stripe": "^17.2.0",\n- "stripe": "^14.0.0",',
      },
    ];
    const result = analyzeDependencies({ files });
    const majorUpgrade = result.findings.find((f) => f.id === 'deps-major-version-upgrade');
    expect(majorUpgrade).toBeDefined();
    expect(majorUpgrade.severity).toBe('high');
    expect(majorUpgrade.points).toBe(25);
    expect(majorUpgrade.title).toBe('Major dependency version upgrade detected');
  });

  it('does not flag minor or patch version changes', () => {
    const files = [
      {
        filename: 'package.json',
        status: 'modified',
        additions: 1,
        deletions: 1,
        changes: 2,
        patch: '+ "stripe": "^14.2.0",\n- "stripe": "^14.0.0",',
      },
    ];
    const result = analyzeDependencies({ files });
    const majorUpgrade = result.findings.find((f) => f.id === 'deps-major-version-upgrade');
    expect(majorUpgrade).toBeUndefined();
  });

  it('does not flag when no package.json patch present', () => {
    const files = [
      {
        filename: 'src/main.js',
        status: 'modified',
        additions: 10,
        deletions: 5,
        changes: 15,
        patch: '+ console.log("hello");',
      },
    ];
    const result = analyzeDependencies({ files });
    const majorUpgrade = result.findings.find((f) => f.id === 'deps-major-version-upgrade');
    expect(majorUpgrade).toBeUndefined();
  });
});

describe('riskEngine', () => {
  it('scores risky production payment hotfix as Not Ready', () => {
    const sample = getSampleReleaseContext('payment-hotfix-risky');
    const result = evaluateReleaseRisk({
      files: sample.files,
      stats: sample.stats,
      workflowRuns: sample.workflowRuns,
      environment: 'production',
      rollbackPlanProvided: false,
      rollbackNotes: '',
    });

    expect(result.riskScore).toBeGreaterThanOrEqual(66);
    expect(result.decision).toBe('Not Ready');
    expect(result.impactedComponents).toEqual(
      expect.arrayContaining(['Payments', 'Auth', 'Database', 'Config/Infra'])
    );
    expect(result.analyzers).toHaveLength(6);
  });

  it('scores safe UI release with passing CI and rollback plan as Ready', () => {
    const sample = getSampleReleaseContext('safe-ui-release');
    const result = evaluateReleaseRisk({
      files: sample.files,
      stats: sample.stats,
      workflowRuns: sample.workflowRuns,
      environment: 'staging',
      rollbackPlanProvided: true,
      rollbackNotes: 'Revert commit on staging branch.',
    });

    expect(result.riskScore).toBeLessThanOrEqual(30);
    expect(result.decision).toBe('Ready');
    expect(result.findings).toHaveLength(0);
  });

  it('applies environment multipliers and simulates what-if reductions accurately', () => {
    expect(computeWeightedScore(50, 'development')).toBe(38);
    expect(computeWeightedScore(50, 'staging')).toBe(50);
    expect(computeWeightedScore(50, 'production')).toBe(60);
    expect(getDecisionFromScore(25)).toBe('Ready');
    expect(getDecisionFromScore(45)).toBe('Conditional');
    expect(getDecisionFromScore(80)).toBe('Not Ready');

    const sample = getSampleReleaseContext('payment-hotfix-risky');
    const evaluated = evaluateReleaseRisk({
      files: sample.files,
      stats: sample.stats,
      workflowRuns: sample.workflowRuns,
      environment: 'production',
      rollbackPlanProvided: false,
    });

    const allIds = evaluated.findings.map((f) => f.id);
    const sim = simulateWhatIf(evaluated.findings, allIds, 'production');
    expect(sim.simulatedRiskScore).toBe(0);
    expect(sim.simulatedDecision).toBe('Ready');
    expect(sim.scoreReduction).toBe(evaluated.riskScore);
  });
});

