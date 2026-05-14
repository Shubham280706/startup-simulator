import { useState } from 'react';

export function IdeaInput({ onSubmit, isRunning }) {
  const [idea, setIdea] = useState('');
  const [rounds, setRounds] = useState(2);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!idea.trim() || isRunning) return;
    onSubmit(idea.trim(), rounds);
  };

  return (
    <form className="idea-form" onSubmit={handleSubmit}>
      <div>
        <div className="section-label">Startup Idea</div>
        <textarea
          className="idea-textarea"
          placeholder={"e.g. 'An AI-powered personal finance app that gamifies saving money for Gen Z'"}
          value={idea}
          onChange={(e) => setIdea(e.target.value)}
          disabled={isRunning}
          rows={3}
        />
      </div>

      <div className="rounds-control">
        <div className="section-label">Rounds</div>
        <div className="rounds-segments">
          {[1, 2, 3].map((n) => (
            <button
              key={n}
              type="button"
              className={`round-seg${rounds === n ? ' active' : ''}`}
              onClick={() => !isRunning && setRounds(n)}
              disabled={isRunning}
            >
              {n}
            </button>
          ))}
        </div>
      </div>

      <button
        className={`launch-btn${isRunning ? ' running' : ''}`}
        type="submit"
        disabled={isRunning || !idea.trim()}
      >
        {isRunning ? (
          <>
            RUNNING
            <span className="btn-dot">.</span>
            <span className="btn-dot">.</span>
            <span className="btn-dot">.</span>
          </>
        ) : 'LAUNCH DEBATE →'}
      </button>
    </form>
  );
}
