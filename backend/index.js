import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { runDebate, routeQuestion } from './orchestrator.js';
import { getAllDebates, getDebateById, deleteDebate, getMoodSnapshots } from './database.js';
import Groq from 'groq-sdk';

const app = express();
const PORT = 3001;

app.use(cors({ origin: 'http://localhost:5173' }));
app.use(express.json());

// ── Debate ───────────────────────────────────────────────────

app.post('/api/debate', async (req, res) => {
  if (!process.env.GROQ_API_KEY) {
    return res.status(500).json({ error: 'GROQ_API_KEY is not set. Add it to backend/.env' });
  }

  const { idea, rounds = 2, customAgents = [] } = req.body;

  if (!idea || !idea.trim()) {
    return res.status(400).json({ error: 'idea is required' });
  }

  const clampedRounds = Math.min(Math.max(parseInt(rounds) || 2, 1), 3);

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  const send = (data) => res.write(`data: ${JSON.stringify(data)}\n\n`);

  try {
    const { debateId, finalMoodState } = await runDebate(idea.trim(), clampedRounds, customAgents, send);
    send({ done: true, debateId, finalMoodState });
  } catch (err) {
    send({ error: err.message, done: true });
  } finally {
    res.end();
  }
});

// ── Q&A ──────────────────────────────────────────────────────

app.post('/api/question', async (req, res) => {
  if (!process.env.GROQ_API_KEY) {
    return res.status(500).json({ error: 'GROQ_API_KEY is not set. Add it to backend/.env' });
  }

  const { question, idea, sharedMemory, debateId } = req.body;

  if (!question || !idea) {
    return res.status(400).json({ error: 'question and idea are required' });
  }

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  try {
    const { routedTo, responses } = await routeQuestion(
      question, idea, sharedMemory || [], debateId || null
    );

    res.write(`data: ${JSON.stringify({ type: 'routing', routedTo })}\n\n`);

    for (const r of responses) {
      res.write(`data: ${JSON.stringify({
        type: 'answer', agent: r.agent, agentId: r.agentId, text: r.text, isQA: true,
      })}\n\n`);
      await new Promise((resolve) => setTimeout(resolve, 150));
    }

    res.write(`data: ${JSON.stringify({ type: 'done' })}\n\n`);
  } catch (err) {
    res.write(`data: ${JSON.stringify({ type: 'error', message: err.message })}\n\n`);
  } finally {
    res.end();
  }
});

// ── History ──────────────────────────────────────────────────

app.get('/api/debates', (_req, res) => {
  try {
    const debates = getAllDebates();
    res.json({ debates });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/debates/:id', (req, res) => {
  try {
    const result = getDebateById(req.params.id);
    if (!result) return res.status(404).json({ error: 'Debate not found' });
    const moodSnapshots = getMoodSnapshots(req.params.id);
    res.json({ ...result, moodSnapshots });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/debates/:id', (req, res) => {
  try {
    const result = getDebateById(req.params.id);
    if (!result) return res.status(404).json({ error: 'Debate not found' });
    deleteDebate(req.params.id);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── Agent prompt generator (Phase 2) ─────────────────────────

app.post('/api/generate-prompt', async (req, res) => {
  if (!process.env.GROQ_API_KEY) {
    return res.status(500).json({ error: 'GROQ_API_KEY is not set.' });
  }

  const { name, role, personalityDescription } = req.body;
  if (!name || !personalityDescription) {
    return res.status(400).json({ error: 'name and personalityDescription are required' });
  }

  try {
    const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });
    const response = await groq.chat.completions.create({
      model: 'llama-3.3-70b-versatile',
      max_tokens: 200,
      messages: [
        {
          role: 'system',
          content: 'You generate system prompts for AI debate agents. Output only the system prompt text, no explanation, no preamble, no quotes.',
        },
        {
          role: 'user',
          content: `Create a system prompt for a startup boardroom agent:
Name: ${name}, Role: ${role || name}
Personality: ${personalityDescription}
Requirements: max 2-3 sentence responses, direct and opinionated, references other agents in round 2+, never opens with agreement.
Output the system prompt only.`,
        },
      ],
    });
    const systemPrompt = response.choices[0]?.message?.content?.trim() || '';
    res.json({ systemPrompt });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.listen(PORT, () => {
  console.log(`Startup Boardroom backend running on http://localhost:${PORT}`);
});
