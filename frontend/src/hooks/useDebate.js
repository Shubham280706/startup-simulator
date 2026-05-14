import { useState, useCallback } from 'react';

export function useDebate() {
  const [messages, setMessages] = useState([]);
  const [sharedMemory, setSharedMemory] = useState([]);
  const [status, setStatus] = useState('');
  const [statusType, setStatusType] = useState('idle');
  const [isRunning, setIsRunning] = useState(false);
  const [thinking, setThinking] = useState(null);
  const [debateComplete, setDebateComplete] = useState(false);
  const [currentIdea, setCurrentIdea] = useState('');
  const [debateId, setDebateId] = useState(null);
  const [moodState, setMoodState] = useState(null);
  const [moodHistory, setMoodHistory] = useState([]);

  const startDebate = useCallback(async (idea, rounds, customAgents = [], onDebateComplete) => {
    setMessages([]);
    setSharedMemory([]);
    setThinking(null);
    setIsRunning(true);
    setDebateComplete(false);
    setDebateId(null);
    setMoodState(null);
    setMoodHistory([]);
    setCurrentIdea(idea);
    setStatus('Starting the boardroom debate…');
    setStatusType('running');

    try {
      const res = await fetch('http://localhost:3001/api/debate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idea, rounds, customAgents }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({ error: `HTTP ${res.status}` }));
        throw new Error(err.error || `Request failed with status ${res.status}`);
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop();

        for (const line of lines) {
          if (!line.startsWith('data: ')) continue;
          const raw = line.slice(6).trim();
          if (!raw) continue;

          let payload;
          try {
            payload = JSON.parse(raw);
          } catch {
            continue;
          }

          if (payload.error) {
            setStatus(`Error: ${payload.error}`);
            setStatusType('error');
            setThinking(null);
            setIsRunning(false);
            return;
          }

          if (payload.type === 'mood_update') {
            setMoodState(payload.moodState);
            setMoodHistory((prev) => [...prev, payload.moodState]);
            continue;
          }

          if (payload.done) {
            setThinking(null);
            setStatus('Debate complete — verdict is in.');
            setStatusType('done');
            setIsRunning(false);
            setDebateComplete(true);
            if (payload.finalMoodState) setMoodState(payload.finalMoodState);
            if (payload.debateId) {
              setDebateId(payload.debateId);
              onDebateComplete?.(payload.debateId);
            }
            return;
          }

          if (payload.isVerdictPending) {
            setThinking(null);
            setStatus('Compiling verdict…');
            setStatusType('running');
            continue;
          }

          setThinking(null);
          setMessages((prev) => [...prev, payload]);
          // accumulate every message (debate + verdict) into sharedMemory for Q&A context
          setSharedMemory((prev) => [...prev, { agent: payload.agent, text: payload.text }]);

          if (payload.isVerdict) {
            setStatus('Compiling verdict…');
            setStatusType('running');
            continue;
          }

          setStatus(`Round ${payload.round} — ${payload.agent} responded`);
          setStatusType('running');

          const debateAgents = ['CEO', 'CMO', 'CTO', 'Critic'];
          const nextIdx = debateAgents.indexOf(payload.agent) + 1;
          if (nextIdx < debateAgents.length) {
            setThinking({ agent: debateAgents[nextIdx], round: payload.round });
          }
        }
      }
    } catch (err) {
      setThinking(null);
      setStatus(`Error: ${err.message}`);
      setStatusType('error');
      setIsRunning(false);
    }
  }, []);

  return { messages, sharedMemory, status, statusType, isRunning, thinking, debateComplete, currentIdea, debateId, moodState, moodHistory, startDebate };
}
