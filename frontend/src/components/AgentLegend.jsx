const AGENTS = [
  { id: 'ceo',    name: 'CEO',    role: 'Vision & Strategy',   color: '#00d97e', initials: 'CE' },
  { id: 'cmo',    name: 'CMO',    role: 'Growth & Marketing',  color: '#4d9fff', initials: 'CM' },
  { id: 'cto',    name: 'CTO',    role: 'Tech & Feasibility',  color: '#ffaa00', initials: 'CT' },
  { id: 'critic', name: 'Critic', role: "Devil's Advocate",    color: '#ff4d7d', initials: 'CR' },
];

function scoreColor(score) {
  if (score >= 8) return 'var(--color-ceo)';
  if (score >= 6) return 'var(--color-cto)';
  if (score >= 4) return 'var(--text-muted)';
  return 'var(--color-critic)';
}

function trendArrow(trend) {
  if (trend === 'rising')  return { symbol: '↑', color: 'var(--color-ceo)'    };
  if (trend === 'falling') return { symbol: '↓', color: 'var(--color-critic)' };
  return { symbol: '·', color: 'var(--text-muted)' };
}

export function AgentLegend({ thinking, moodState }) {
  const activeId = thinking?.agent?.toLowerCase();

  return (
    <div className="agent-legend">
      <div className="section-label">Agents</div>
      {AGENTS.map((agent) => {
        const isActive = activeId === agent.id;
        const mood     = moodState?.[agent.id];
        const arrow    = mood ? trendArrow(mood.trend) : null;
        const barColor = mood ? scoreColor(mood.score) : 'var(--border-subtle)';
        const barPct   = mood ? `${(mood.score / 10) * 100}%` : '50%';

        return (
          <div
            key={agent.id}
            className="agent-row"
            style={{ '--agent-color': agent.color }}
          >
            <div
              className="agent-avatar"
              style={{
                background: `${agent.color}26`,
                border:     `1px solid ${agent.color}66`,
                color:       agent.color,
              }}
            >
              {agent.initials}
            </div>

            <div className="agent-info">
              <div className="agent-name">{agent.name}</div>
              <div className="agent-role">{agent.role}</div>

              {mood && (
                <div
                  className="agent-mood"
                  title={`Mood: ${mood.score}/10 · ${mood.trend}`}
                >
                  <span className="agent-mood-row">
                    <span style={{ color: arrow.color, fontFamily: 'var(--font-mono)' }}>
                      {arrow.symbol}
                    </span>
                    <span
                      className="agent-mood-label"
                      style={{ color: scoreColor(mood.score) }}
                    >
                      {mood.label}
                    </span>
                  </span>
                  <div className="agent-mood-bar-track">
                    <div
                      className="agent-mood-bar-fill"
                      style={{ width: barPct, background: barColor }}
                    />
                  </div>
                </div>
              )}
            </div>

            <div className={`agent-status-dot${isActive ? ' active' : ''}`} />
          </div>
        );
      })}
    </div>
  );
}
