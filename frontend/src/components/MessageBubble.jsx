import { useState } from 'react';
import { MoodBadge } from './MoodBadge.jsx';

const AGENT_META = {
  CEO:     { color: '#00d97e', role: 'Vision & Strategy' },
  CMO:     { color: '#4d9fff', role: 'Growth & Marketing' },
  CTO:     { color: '#ffaa00', role: 'Tech & Feasibility' },
  Critic:  { color: '#ff4d7d', role: "Devil's Advocate" },
  VERDICT: { color: '#a855f7', role: 'VC Partner' },
};

function hex(color, alpha) {
  return color + Math.round(alpha * 255).toString(16).padStart(2, '0');
}

/* ── Verdict card ─────────────────────────────────────────── */

function ScoreSegments({ score }) {
  return (
    <div className="score-segments">
      {Array.from({ length: 10 }, (_, i) => (
        <div
          key={i}
          className={`score-seg${i < score ? ' filled' : ''}`}
          style={{ '--seg-i': i }}
        />
      ))}
    </div>
  );
}

function VerdictCard({ text }) {
  const lines = text.split('\n').filter((l) => l.trim());

  const parse = (line) => {
    const idx = line.indexOf(':');
    if (idx === -1) return { label: '', value: line };
    return { label: line.slice(0, idx).trim(), value: line.slice(idx + 1).trim() };
  };

  const scoreEntry = lines.find((l) => l.startsWith('SCORE:'));
  const score = scoreEntry ? parseInt(scoreEntry.split(':')[1]) : 0;

  const decisionEntry = lines.find((l) => l.startsWith('DECISION:'));
  const decision = decisionEntry ? decisionEntry.split(':')[1].trim() : '';
  const decisionColor =
    decision === 'Fund'            ? 'var(--color-ceo)'    :
    decision === 'Pass'            ? 'var(--color-critic)' :
                                     'var(--color-cto)';

  return (
    <div className="verdict-card">
      <div className="verdict-header">━━ FINAL VERDICT ━━</div>
      <div className="verdict-rows">
        {lines.map((line, i) => {
          const { label, value } = parse(line);
          if (!label) return null;

          if (label === 'DECISION') {
            return (
              <div key={i} className="verdict-row">
                <span className="verdict-row-label">{label}</span>
                <div className="verdict-row-value decision-value">
                  <span className="decision-dot" style={{ background: decisionColor }} />
                  <span style={{ color: decisionColor }}>{value}</span>
                </div>
              </div>
            );
          }

          if (label === 'SCORE') {
            return (
              <div key={i} className="verdict-row">
                <span className="verdict-row-label">{label}</span>
                <div className="verdict-row-value score-block">
                  <span>{value}</span>
                  <ScoreSegments score={score} />
                </div>
              </div>
            );
          }

          return (
            <div key={i} className="verdict-row">
              <span className="verdict-row-label">{label}</span>
              <span className="verdict-row-value">{value}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ── Regular message bubble ───────────────────────────────── */

export function MessageBubble({ agent, text, round, isVerdict, isQA, timestamp, moodState }) {
  const [expanded, setExpanded] = useState(false);

  if (isVerdict) return <VerdictCard text={text} />;

  const meta    = AGENT_META[agent] || { color: '#666', role: '' };
  const color   = meta.color;
  const agentId = agent?.toLowerCase();
  const mood    = moodState?.[agentId];

  return (
    <div
      className="message-bubble"
      style={{
        '--bubble-color': color,
        '--badge-bg':     hex(color, 0.1),
        '--badge-color':  color,
      }}
    >
      <div className="bubble-header">
        <span className="bubble-dot" style={{ background: color }} />
        <span className="bubble-agent-name" style={{ color }}>{agent}</span>
        <span className="bubble-role">{meta.role}</span>
        <div className="bubble-meta">
          {mood && (
            <MoodBadge
              agentId={agentId}
              moodLabel={mood.label}
              moodScore={mood.score}
            />
          )}
          {isQA ? (
            <span className="qa-badge">Q&amp;A</span>
          ) : (
            <span className="bubble-round-badge">R{round}</span>
          )}
          {timestamp && (
            <span className="bubble-timestamp">{timestamp}</span>
          )}
        </div>
      </div>

      <div className="bubble-body">
        <p className={`bubble-text${expanded ? ' expanded' : ''}`}>
          {text}
        </p>
        <button
          className="expand-toggle"
          onClick={() => setExpanded((e) => !e)}
          style={{ color }}
        >
          {expanded ? '▲ collapse' : '▼ expand'}
        </button>
      </div>
    </div>
  );
}

/* ── Thinking bubble ──────────────────────────────────────── */

export function ThinkingBubble({ agent }) {
  const meta  = AGENT_META[agent] || { color: '#666' };
  const color = meta.color;

  return (
    <div
      className="thinking-bubble"
      style={{ '--bubble-color': color }}
    >
      <div className="thinking-dots">
        <span /><span /><span />
      </div>
      <span className="thinking-label" style={{ color }}>
        {agent} is thinking…
      </span>
    </div>
  );
}
