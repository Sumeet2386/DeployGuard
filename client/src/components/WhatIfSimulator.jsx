import { useState } from 'react';
import { Sliders, RotateCcw } from 'lucide-react';
import { api } from '../api/client.js';
import { DecisionBadge } from './DecisionBadge.jsx';

export function WhatIfSimulator({ assessment }) {
  const [resolvedIds, setResolvedIds] = useState([]);
  const [simulation, setSimulation] = useState(null);
  const [loading, setLoading] = useState(false);

  if (!assessment.findings || assessment.findings.length === 0) {
    return null;
  }

  const runSimulation = async (nextIds) => {
    setLoading(true);
    try {
      const data = await api.simulateAssessment(assessment._id, {
        resolvedFindingIds: nextIds,
      });
      setSimulation(data.simulation);
    } catch {
      // Fallback to local preview if network fails
    } finally {
      setLoading(false);
    }
  };

  const toggleFinding = (id) => {
    const nextIds = resolvedIds.includes(id)
      ? resolvedIds.filter((item) => item !== id)
      : [...resolvedIds, id];
    setResolvedIds(nextIds);
    runSimulation(nextIds);
  };

  const reset = () => {
    setResolvedIds([]);
    setSimulation(null);
  };

  const previewScore = simulation ? simulation.simulatedRiskScore : assessment.riskScore;
  const previewDecision = simulation ? simulation.simulatedDecision : assessment.decision;
  const reduction = simulation ? simulation.scoreReduction : 0;

  return (
    <div className="card" style={{ borderColor: 'var(--border-strong)' }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 12,
          marginBottom: 14,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <Sliders size={18} color="#18181b" />
          <div>
            <h3 style={{ fontSize: 17 }}>What-If Simulator</h3>
            <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>
              Toggle issues you plan to fix before deploying to preview the updated score.
            </p>
          </div>
        </div>
        {resolvedIds.length > 0 && (
          <button onClick={reset} className="btn btn-secondary">
            <RotateCcw size={14} /> Reset
          </button>
        )}
      </div>

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 12,
          padding: 14,
          borderRadius: 10,
          background: 'var(--bg)',
          border: '1px solid var(--border)',
          marginBottom: 14,
        }}
      >
        <div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Simulated Score</div>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 10 }}>
            <span style={{ fontSize: 28, fontWeight: 800 }}>{previewScore}/100</span>
            {reduction > 0 && (
              <span style={{ color: 'var(--ready)', fontSize: 13, fontWeight: 600 }}>
                -{reduction} pts improved
              </span>
            )}
            {loading && (
              <span style={{ color: 'var(--text-muted)', fontSize: 12 }}>Updating...</span>
            )}
          </div>
        </div>
        <DecisionBadge decision={previewDecision} />
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {assessment.findings.map((finding) => {
          const checked = resolvedIds.includes(finding.id);
          return (
            <label
              key={finding.id}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
                padding: '10px 12px',
                borderRadius: 8,
                background: checked ? 'rgba(16, 185, 129, 0.08)' : 'var(--bg-elevated)',
                border: `1px solid ${checked ? 'rgba(16, 185, 129, 0.35)' : 'var(--border)'}`,
                cursor: 'pointer',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggleFinding(finding.id)}
                />
                <span style={{ fontSize: 14, textDecoration: checked ? 'line-through' : 'none' }}>
                  {finding.title}
                </span>
              </div>
              <span className="badge badge-neutral">-{finding.points} raw pts</span>
            </label>
          );
        })}
      </div>
    </div>
  );
}

