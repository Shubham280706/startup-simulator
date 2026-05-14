const AGENT_COLORS = {
  ceo:    '#00d97e',
  cmo:    '#4d9fff',
  cto:    '#ffaa00',
  critic: '#ff4d7d',
};

const NEUTRAL_LABELS = new Set(['confident', 'focused', 'measured', 'skeptical']);

function moodSymbol(score) {
  if (score >= 8) return '▲';
  if (score >= 6) return '→';
  if (score >= 4) return '·';
  return '▼';
}

export function MoodBadge({ agentId, moodLabel, moodScore }) {
  if (!moodLabel || NEUTRAL_LABELS.has(moodLabel)) return null;

  const color = AGENT_COLORS[agentId] || '#666';
  const symbol = moodSymbol(moodScore ?? 5);

  return (
    <span
      className="mood-badge"
      style={{
        background: color + '14',
        color,
      }}
    >
      {symbol} {moodLabel}
    </span>
  );
}
