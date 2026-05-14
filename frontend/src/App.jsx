import { useEffect, useRef, useState } from 'react';
import { AgentLegend } from './components/AgentLegend.jsx';
import { IdeaInput } from './components/IdeaInput.jsx';
import { StatusBar } from './components/StatusBar.jsx';
import { ChatLog } from './components/ChatLog.jsx';
import { QASection } from './components/QASection.jsx';
import { HistoryPanel } from './components/HistoryPanel.jsx';
import { MoodTimeline } from './components/MoodTimeline.jsx';
import { useDebate } from './hooks/useDebate.js';
import { useHistory } from './hooks/useHistory.js';

export default function App() {
  const {
    messages, sharedMemory, status, statusType,
    isRunning, thinking, debateComplete, currentIdea,
    moodState, moodHistory, startDebate,
  } = useDebate();

  const {
    debates, loading: histLoading, selectedDebate, loadingDetail,
    fetchDebates, loadDebate, removeDebate, setSelectedDebate,
  } = useHistory();

  const [historyOpen, setHistoryOpen] = useState(false);

  // Flash left panel border when debate launches
  const [panelFlash, setPanelFlash] = useState(false);
  const wasRunning = useRef(false);
  useEffect(() => {
    if (isRunning && !wasRunning.current) {
      setPanelFlash(true);
      const t = setTimeout(() => setPanelFlash(false), 400);
      return () => clearTimeout(t);
    }
    wasRunning.current = isRunning;
  }, [isRunning]);

  // Local clear state — hides feed without touching hook logic
  const [feedVisible, setFeedVisible] = useState(true);
  useEffect(() => {
    if (messages.length > 0) setFeedVisible(true);
  }, [messages.length]);

  const visibleMessages = feedVisible ? messages : [];
  const visibleThinking = feedVisible ? thinking : null;

  return (
    <div className="app-layout" style={{ position: 'relative', overflow: 'hidden' }}>
      {/* ── Left panel ──────────────────────────────── */}
      <aside className={`left-panel${panelFlash ? ' panel-flash' : ''}`}>
        <div className="left-panel-content">

          {/* Header */}
          <div className="app-header">
            <div className="app-logo" />
            <div className="app-title-block">
              <div className="app-title">Boardroom</div>
              <div className="app-subtitle">AI Startup Simulator</div>
            </div>
            <div className="app-header-right">
              <button
                className="hist-open-btn"
                onClick={() => setHistoryOpen(true)}
                title="Debate history"
              >
                ⏱
              </button>
              <div className={`app-status-dot${isRunning ? ' running' : ''}`} />
            </div>
          </div>

          {/* Agent legend */}
          <AgentLegend thinking={thinking} moodState={moodState} />

          {/* Idea input */}
          <IdeaInput
            onSubmit={(idea, rounds) => startDebate(idea, rounds, [], fetchDebates)}
            isRunning={isRunning}
          />

        </div>

        {/* Status bar pinned to bottom */}
        <StatusBar status={status} statusType={statusType} isRunning={isRunning} />
      </aside>

      {/* ── History panel (slide-in overlay) ────────── */}
      <HistoryPanel
        open={historyOpen}
        onClose={() => setHistoryOpen(false)}
        debates={debates}
        loading={histLoading}
        selectedDebate={selectedDebate}
        loadingDetail={loadingDetail}
        loadDebate={loadDebate}
        removeDebate={removeDebate}
        setSelectedDebate={setSelectedDebate}
      />

      {/* ── Right panel ─────────────────────────────── */}
      <main className="right-panel">
        <div className="right-panel-header">
          <span className="panel-label">Debate Feed</span>
          <div className="panel-header-right">
            {visibleMessages.length > 0 && (
              <span key={visibleMessages.length} className="msg-count">
                {visibleMessages.length} messages
              </span>
            )}
            {visibleMessages.length > 0 && (
              <button className="clear-btn" onClick={() => setFeedVisible(false)}>
                Clear
              </button>
            )}
          </div>
        </div>

        <div className="right-panel-body">
          <ChatLog messages={visibleMessages} thinking={visibleThinking} moodState={moodState} />
          <MoodTimeline moodHistory={moodHistory} />
          <QASection
            idea={currentIdea}
            sharedMemory={sharedMemory}
            debateComplete={debateComplete}
          />
        </div>
      </main>
    </div>
  );
}
