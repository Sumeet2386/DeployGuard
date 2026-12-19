import { CheckCircle2, AlertTriangle, XCircle } from 'lucide-react';

export function DecisionBadge({ decision }) {
  if (decision === 'Ready') {
    return (
      <span className="badge badge-ready">
        <CheckCircle2 size={14} /> Ready
      </span>
    );
  }
  if (decision === 'Conditional') {
    return (
      <span className="badge badge-conditional">
        <AlertTriangle size={14} /> Conditional
      </span>
    );
  }
  return (
    <span className="badge badge-not-ready">
      <XCircle size={14} /> Not Ready
    </span>
  );
}

