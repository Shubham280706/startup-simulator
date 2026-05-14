import { useState } from 'react';

export function useQA() {
  const [qaMessages, setQaMessages] = useState([]);
  const [isAsking, setIsAsking] = useState(false);
  const [routingInfo, setRoutingInfo] = useState(null);
  const [qaStatus, setQaStatus] = useState('');

  async function askQuestion(question, idea, sharedMemory) {
    if (!question.trim() || isAsking) return;

    setIsAsking(true);
    setRoutingInfo(null);
    setQaStatus('Routing your question…');

    // Show user question immediately
    setQaMessages((prev) => [...prev, { type: 'question', text: question }]);

    try {
      const response = await fetch('http://localhost:3001/api/question', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question, idea, sharedMemory }),
      });

      if (!response.ok) {
        const err = await response.json().catch(() => ({ error: `HTTP ${response.status}` }));
        throw new Error(err.error || `Request failed with status ${response.status}`);
      }

      const reader = response.body.getReader();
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

          let data;
          try {
            data = JSON.parse(raw);
          } catch {
            continue;
          }

          if (data.type === 'routing') {
            setRoutingInfo(data.routedTo);
            setQaStatus(`Routing to: ${data.routedTo.map((id) => id.toUpperCase()).join(', ')}…`);
          }

          if (data.type === 'answer') {
            setQaMessages((prev) => [...prev, {
              type: 'answer',
              agent: data.agent,
              agentId: data.agentId,
              text: data.text,
              isQA: true,
            }]);
            setQaStatus(`${data.agent} answered.`);
          }

          if (data.type === 'done') {
            setQaStatus('Q&A complete. Ask another question.');
            setIsAsking(false);
            setRoutingInfo(null);
          }

          if (data.type === 'error') {
            setQaStatus(`Error: ${data.message}`);
            setIsAsking(false);
            setRoutingInfo(null);
          }
        }
      }
    } catch (err) {
      setQaStatus(`Error: ${err.message}`);
      setIsAsking(false);
      setRoutingInfo(null);
    }
  }

  return { qaMessages, isAsking, routingInfo, qaStatus, askQuestion };
}
