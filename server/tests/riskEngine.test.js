import { describe, expect, it } from 'vitest';
import {
  computeWeightedScore,
  evaluateReleaseRisk,
  getDecisionFromScore,
} from '../src/services/riskEngine.js';
import { parseRepoIdentifier } from '../src/services/githubService.js';

const RISKY_RELEASE_FIXTURE = {
  files: [
    { filename: 'src/payments/stripeWebhook.js', status: 'modified', additions: 145, deletions: 62 },
    { filename: 'src/auth/tokenMiddleware.js', status: 'modified', additions: 34, deletions: 12 },
    {
      filename: 'db/migrations/20261219_add_billing_ledger.sql',
      status: 'added',
      additions: 48,
      deletions: 0,
      patch: '+ ALTER TABLE invoices ADD COLUMN ledger_status VARCHAR(32) NOT NULL;',
    },
    {
      filename: 'package.json',
      status: 'modified',
      additions: 4,
      deletions: 1,
      patch: '- "stripe": "^14.0.0",\n+ "stripe": "^17.2.0",',
    },
    { filename: '.env.example', status: 'modified', additions: 2, deletions: 0 },
  ],
  stats: { filesChanged: 5, additions: 233, deletions: 75 },
  workflowRuns: [{ name: 'CI / Payment Tests', status: 'completed', conclusion: 'failure' }],
};

const SAFE_RELEASE_FIXTURE = {
  files: [
    { filename: 'client/src/components/PricingFAQ.jsx', status: 'modified', additions: 18, deletions: 9 },
    { filename: 'client/src/components/PricingFAQ.test.jsx', status: 'modified', additions: 14, deletions: 2 },
  ],
  stats: { filesChanged: 2, additions: 32, deletions: 11 },
  workflowRuns: [{ name: 'CI / Build & Test', status: 'completed', conclusion: 'success' }],
};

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

describe('riskEngine', () => {
  it('scores risky production payment hotfix as Not Ready', () => {
    const result = evaluateReleaseRisk({
      ...RISKY_RELEASE_FIXTURE,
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
    const result = evaluateReleaseRisk({
      ...SAFE_RELEASE_FIXTURE,
      environment: 'staging',
      rollbackPlanProvided: true,
      rollbackNotes: 'Revert commit on staging branch.',
    });

    expect(result.riskScore).toBeLessThanOrEqual(30);
    expect(result.decision).toBe('Ready');
    expect(result.findings).toHaveLength(0);
  });

  it('applies environment multipliers accurately', () => {
    expect(computeWeightedScore(50, 'development')).toBe(38);
    expect(computeWeightedScore(50, 'staging')).toBe(50);
    expect(computeWeightedScore(50, 'production')).toBe(60);
    expect(getDecisionFromScore(25)).toBe('Ready');
    expect(getDecisionFromScore(45)).toBe('Conditional');
    expect(getDecisionFromScore(80)).toBe('Not Ready');
  });

  it('detects major dependency version upgrades as high severity', () => {
    const result = evaluateReleaseRisk({
      files: [
        {
          filename: 'package.json',
          status: 'modified',
          additions: 1,
          deletions: 1,
          patch: '-    "stripe": "^14.0.0",\n+    "stripe": "^17.2.0",',
        },
      ],
      stats: { filesChanged: 1, additions: 1, deletions: 1 },
      workflowRuns: [{ name: 'CI', status: 'completed', conclusion: 'success' }],
      environment: 'production',
      rollbackPlanProvided: true,
      rollbackNotes: 'Rollback ready',
    });

    const majorFinding = result.findings.find((f) => f.id === 'deps-major-version-upgrade');
    expect(majorFinding).toBeDefined();
    expect(majorFinding.severity).toBe('high');
    expect(majorFinding.points).toBe(25);
  });

  it('does not flag minor/patch dependency upgrades as major', () => {
    const result = evaluateReleaseRisk({
      files: [
        {
          filename: 'package.json',
          status: 'modified',
          additions: 1,
          deletions: 1,
          patch: '-    "express": "^4.18.0",\n+    "express": "^4.21.2",',
        },
      ],
      stats: { filesChanged: 1, additions: 1, deletions: 1 },
      workflowRuns: [{ name: 'CI', status: 'completed', conclusion: 'success' }],
      environment: 'production',
      rollbackPlanProvided: true,
      rollbackNotes: 'Rollback ready',
    });

    const majorFinding = result.findings.find((f) => f.id === 'deps-major-version-upgrade');
    expect(majorFinding).toBeUndefined();
  });

  it('does not falsely flag unrelated package additions as major upgrades', () => {
    const result = evaluateReleaseRisk({
      files: [
        {
          filename: 'package.json',
          status: 'modified',
          additions: 1,
          deletions: 1,
          patch: '-    "lodash": "^4.17.21",\n+    "zod": "^5.0.0",',
        },
      ],
      stats: { filesChanged: 1, additions: 1, deletions: 1 },
      workflowRuns: [{ name: 'CI', status: 'completed', conclusion: 'success' }],
      environment: 'production',
      rollbackPlanProvided: true,
      rollbackNotes: 'Rollback ready',
    });

    const majorFinding = result.findings.find((f) => f.id === 'deps-major-version-upgrade');
    expect(majorFinding).toBeUndefined();
  });

  it('handles missing patch gracefully in package.json', () => {
    const result = evaluateReleaseRisk({
      files: [{ filename: 'package.json', status: 'modified', additions: 1, deletions: 1 }],
      stats: { filesChanged: 1, additions: 1, deletions: 1 },
      workflowRuns: [{ name: 'CI', status: 'completed', conclusion: 'success' }],
      environment: 'production',
      rollbackPlanProvided: true,
      rollbackNotes: 'Rollback ready',
    });

    const majorFinding = result.findings.find((f) => f.id === 'deps-major-version-upgrade');
    expect(majorFinding).toBeUndefined();
  });
});
