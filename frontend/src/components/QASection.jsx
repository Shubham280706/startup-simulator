import { useState } from 'react';
import { useQA } from '../hooks/useQA.js';
import { MessageBubble } from './MessageBubble.jsx';

const AGENT_COLORS = {
  ceo:    '#00d97e',
  cmo:    '#4d9fff',
  cto:    '#ffaa00',
  critic: '#ff4d7d',
};

export function QASection({ idea, sharedMemory, debateComplete }) {
  const [input, setInput] = useState('');
  const { qaMessages, isAsking, routingInfo, qaStatus, askQuestion } = useQA();

  if (!debateComplete) return null;

  function handleSubmit(e) {
    e.preventDefault();
    if (!input.trim() || isAsking) return;
    askQuestion(input.trim(), idea, sharedMemory);
    setInput('');
  }

  return (
    <div className="qa-section">
      <div className="qa-section-header">━━ INVESTOR Q&amp;A ━━</div>

      {/* Message history */}
      <div className="qa-messages">
        {qaMessages.map((msg, i) => {
          if (msg.type === 'question') {
            return (
              <div key={i} className="user-q-bubble">
                {msg.text}
              </div>
            );
          }
          return (
            <MessageBubble
              key={i}
              agent={msg.agent}
              text={msg.text}
              round={null}
              isQA
            />
          );
        })}
      </div>

      {/* Routing indicator */}
      {routingInfo && (
        <div className="routing-indicator">
          <span>→ routed to</span>
          {routingInfo.map((id) => (
            <span
              key={id}
              className="routing-chip"
              style={{
                background: `${AGENT_COLORS[id]}1a`,
                color: AGENT_COLORS[id],
                border: `1px solid ${AGENT_COLORS[id]}44`,
              }}
            >
              {id.toUpperCase()}
            </span>
          ))}
        </div>
      )}

      {/* Input row */}
      <form className="qa-input-row" onSubmit={handleSubmit}>
        <input
          className="qa-input"
          type="text"
          placeholder="Ask a follow-up question…"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          disabled={isAsking}
        />
        <button
          className="qa-ask-btn"
          type="submit"
          disabled={isAsking || !input.trim()}
        >
          ASK →
        </button>
      </form>

      {qaStatus && (
        <div className={`qa-status-line${isAsking ? ' asking' : ''}`}>
          {qaStatus}
        </div>
      )}
    </div>
  );
}
