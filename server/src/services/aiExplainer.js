import { env } from '../config/env.js';

function buildDeterministicExplanation({
  repoFullName,
  environment,
  riskScore,
  decision,
  findings,
  impactedComponents,
}) {
  if (findings.length === 0) {
    return (
      `Release assessment for ${repoFullName} (${environment}) scored ${riskScore}/100 (${decision}). ` +
      `No significant deployment risks were detected across code changes, tests, dependencies, configuration, migrations, or rollback readiness.`
    );
  }

  const criticalOrHigh = findings.filter((f) => f.severity === 'critical' || f.severity === 'high');
  const topTitles = (criticalOrHigh.length > 0 ? criticalOrHigh : findings)
    .slice(0, 3)
    .map((f) => f.title.toLowerCase())
    .join('; ');

  const componentsText =
    impactedComponents.length > 0 ? impactedComponents.join(', ') : 'core application modules';

  const actionClause =
    decision === 'Not Ready'
      ? 'Deployment should be blocked until the critical issues are resolved.'
      : decision === 'Conditional'
      ? 'Proceed only after addressing the flagged warnings or documenting mitigations.'
      : 'Risk is within acceptable thresholds for release.';

  return (
    `This ${environment} release for ${repoFullName} received a risk score of ${riskScore}/100 (${decision}), ` +
    `affecting ${componentsText}. Primary risk drivers include: ${topTitles}. ${actionClause}`
  );
}

export async function generateRiskExplanation(assessmentContext) {
  const fallback = buildDeterministicExplanation(assessmentContext);

  if (!env.openaiApiKey) {
    return { explanation: fallback, source: 'deterministic' };
  }

  try {
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      signal: AbortSignal.timeout(8000),
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${env.openaiApiKey}`,
      },
      body: JSON.stringify({
        model: env.openaiModel,
        temperature: 0.3,
        max_tokens: 220,
        messages: [
          {
            role: 'system',
            content:
              'You are DeployGuard, a concise release-engineering advisor. Summarize deployment risks in 3-4 clear sentences for engineers.',
          },
          {
            role: 'user',
            content: JSON.stringify({
              repo: assessmentContext.repoFullName,
              environment: assessmentContext.environment,
              riskScore: assessmentContext.riskScore,
              decision: assessmentContext.decision,
              impactedComponents: assessmentContext.impactedComponents,
              findings: assessmentContext.findings.map((f) => ({
                severity: f.severity,
                title: f.title,
                points: f.points,
              })),
            }),
          },
        ],
      }),
    });

    if (!response.ok) {
      return { explanation: fallback, source: 'deterministic' };
    }

    const data = await response.json();
    const content = data?.choices?.[0]?.message?.content?.trim();
    if (!content) {
      return { explanation: fallback, source: 'deterministic' };
    }

    return { explanation: content, source: 'openai' };
  } catch {
    return { explanation: fallback, source: 'deterministic' };
  }
}

