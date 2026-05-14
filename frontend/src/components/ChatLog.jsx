import { useEffect, useRef } from 'react';
import { MessageBubble, ThinkingBubble } from './MessageBubble.jsx';

export function ChatLog({ messages, thinking, moodState }) {
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, thinking]);

  const debateMessages = messages.filter((m) => !m.isVerdict);
  const verdictMessage = messages.find((m) => m.isVerdict);
  const rounds = [...new Set(debateMessages.map((m) => m.round))];

  if (messages.length === 0 && !thinking) {
    return (
      <div className="empty-state">
        <div className="empty-card">
          <span className="empty-icon">⬡</span>
          <div className="empty-title">No debate running</div>
          <div className="empty-body">Enter your startup idea and hit Launch.</div>
        </div>
      </div>
    );
  }

  // Compute a rough relative timestamp per message (≈6s per agent)
  let msgCounter = 0;
  const getTimestamp = () => {
    const secs = msgCounter++ * 6;
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
  };

  return (
    <div className="chat-feed">
      {rounds.map((round) => (
        <div key={round}>
          <div className="round-separator">
            <div className="round-separator-line" />
            <span className="round-separator-label">Round {round}</span>
            <div className="round-separator-line" />
          </div>
          {debateMessages
            .filter((m) => m.round === round)
            .map((msg, i) => (
              <MessageBubble
                key={`${round}-${i}`}
                agent={msg.agent}
                text={msg.text}
                round={msg.round}
                timestamp={getTimestamp()}
                moodState={moodState}
              />
            ))}
        </div>
      ))}

      {thinking && <ThinkingBubble agent={thinking.agent} />}

      {verdictMessage && (
        <MessageBubble
          agent={verdictMessage.agent}
          text={verdictMessage.text}
          round={verdictMessage.round}
          isVerdict
        />
      )}

      <div ref={bottomRef} />
    </div>
  );
}
