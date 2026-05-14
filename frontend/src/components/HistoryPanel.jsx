import { useState } from 'react';
import { MessageBubble } from './MessageBubble.jsx';
import { MoodTimeline } from './MoodTimeline.jsx';

function timeAgo(dateString) {
  const diffMs = Date.now() - new Date(dateString).getTime();
  const diffSecs  = Math.floor(diffMs / 1000);
  const diffMins  = Math.floor(diffSecs / 60);
  const diffHours = Math.floor(diffMins / 60);
  const diffDays  = Math.floor(diffHours / 24);
  if (diffSecs < 60)  return 'just now';
  if (diffMins < 60)  return `${diffMins}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  return `${diffDays}d ago`;
}

function scoreColor(score) {
  if (!score) return 'var(--border-default)';
  if (score >= 8) return 'var(--color-ceo)';
  if (score >= 5) return 'var(--color-cto)';
  return 'var(--color-critic)';
}

function DecisionBadge({ decision }) {
  if (!decision) return null;
  const d = decision.toUpperCase();
  const style =
    d === 'FUND'
      ? { background: 'rgba(0,217,126,0.1)', color: 'var(--color-ceo)' }
      : d === 'PASS'
      ? { background: 'rgba(255,77,125,0.1)', color: 'var(--color-critic)' }
      : { background: 'rgba(255,170,0,0.1)',  color: 'var(--color-cto)'    };
  const label = d === 'FUND' ? 'FUND' : d === 'PASS' ? 'PASS' : 'MORE INFO';
  return <span className="hist-decision-badge" style={style}>{label}</span>;
}

function SkeletonRows() {
  return (
    <>
      {[1, 2, 3].map((i) => (
        <div key={i} className="hist-skeleton-row">
          <div className="hist-skeleton-line wide" />
          <div className="hist-skeleton-line narrow" />
        </div>
      ))}
    </>
  );
}

function snapshotsToMoodHistory(snapshots) {
  if (!snapshots?.length) return [];
  return snapshots.map((s) => ({
    ceo:    { score: s.ceo_score,    label: s.ceo_label,    trend: 'neutral' },
    cmo:    { score: s.cmo_score,    label: s.cmo_label,    trend: 'neutral' },
    cto:    { score: s.cto_score,    label: s.cto_label,    trend: 'neutral' },
    critic: { score: s.critic_score, label: s.critic_label, trend: 'neutral' },
  }));
}

function DebateDetail({ data, onBack, loadingDetail }) {
  if (loadingDetail) {
    return (
      <div className="hist-detail">
        <button className="hist-back-btn" onClick={onBack}>← back</button>
        <SkeletonRows />
      </div>
    );
  }

  const { debate, messages, moodSnapshots } = data;
  const moodHistory = snapshotsToMoodHistory(moodSnapshots);

  return (
    <div className="hist-detail">
      <button className="hist-back-btn" onClick={onBack}>← back</button>

      <div className="hist-detail-header">
        <div className="hist-detail-idea">{debate.idea}</div>
        <div className="hist-detail-meta">
          {new Date(debate.created_at).toLocaleDateString()} ·{' '}
          {debate.rounds} round{debate.rounds !== 1 ? 's' : ''} ·{' '}
          {debate.message_count} messages
        </div>
        <div className="hist-detail-badges">
          <DecisionBadge decision={debate.verdict_decision} />
          {debate.verdict_score && (
            <span className="hist-score-text">
              {debate.verdict_score}/10
            </span>
          )}
        </div>
      </div>

      <div className="hist-replay">
        {messages.map((msg) => (
          <MessageBubble
            key={msg.id}
            agent={msg.agent_name}
            text={msg.text}
            round={msg.round_number}
            isVerdict={msg.is_verdict === 1}
            isQA={msg.is_qa === 1}
          />
        ))}
        <MoodTimeline moodHistory={moodHistory} isReadOnly={true} />
      </div>
    </div>
  );
}

export function HistoryPanel({ open, onClose, debates, loading, selectedDebate, loadingDetail, loadDebate, removeDebate, setSelectedDebate }) {
  const [confirmId, setConfirmId] = useState(null);

  function handleDelete(e, id) {
    e.stopPropagation();
    if (confirmId === id) {
      removeDebate(id);
      setConfirmId(null);
    } else {
      setConfirmId(id);
    }
  }

  function handleRowClick(id) {
    setConfirmId(null);
    loadDebate(id);
  }

  return (
    <div className={`history-panel${open ? ' open' : ''}`}>
      {/* Header */}
      <div className="hist-header">
        <span className="hist-title">Debate History</span>
        <button
          className="hist-close-btn"
          onClick={() => { onClose(); setSelectedDebate(null); setConfirmId(null); }}
        >
          ✕
        </button>
      </div>

      {/* Content */}
      {selectedDebate ? (
        <DebateDetail
          data={selectedDebate}
          onBack={() => setSelectedDebate(null)}
          loadingDetail={loadingDetail}
        />
      ) : (
        <div className="hist-list">
          {loading ? (
            <SkeletonRows />
          ) : debates.length === 0 ? (
            <div className="hist-empty">No debates yet.</div>
          ) : (
            debates.map((d) => (
              <div
                key={d.id}
                className={`hist-row${selectedDebate?.debate?.id === d.id ? ' selected' : ''}`}
                onClick={() => handleRowClick(d.id)}
              >
                <div
                  className="hist-score-bar"
                  style={{ background: scoreColor(d.verdict_score) }}
                />
                <div className="hist-row-body">
                  <div className="hist-idea">{d.idea}</div>
                  <div className="hist-row-meta">
                    <DecisionBadge decision={d.verdict_decision} />
                    {d.verdict_score && (
                      <span className="hist-meta-item">{d.verdict_score}/10</span>
                    )}
                    <span className="hist-meta-item">{timeAgo(d.created_at)}</span>
                    <span className="hist-meta-item">{d.message_count} msgs</span>
                  </div>
                </div>
                <button
                  className={`hist-delete-btn${confirmId === d.id ? ' confirm' : ''}`}
                  onClick={(e) => handleDelete(e, d.id)}
                  title="Delete debate"
                >
                  {confirmId === d.id ? 'sure?' : '✕'}
                </button>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
