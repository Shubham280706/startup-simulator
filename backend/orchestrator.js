/*
 * SHARED MEMORY PATTERN
 * Each agent receives the full transcript of everything said before it.
 * This is injected into the user message on every API call.
 * No special memory API needed — the conversation history IS the memory.
 * This is called "in-context memory" and is the simplest form of
 * multi-agent communication.
 */

import Groq from 'groq-sdk';
import { agents } from './agents.js';
import { createDebate, saveMessage, finalizeDebate, getMessageCount, saveMoodSnapshot } from './database.js';
import { initMoodState, analyzeMood, buildMoodPrompt } from './moodEngine.js';

const MODEL = 'llama-3.3-70b-versatile';

let client;
function getClient() {
  client ??= new Groq({ apiKey: process.env.GROQ_API_KEY });
  return client;
}

const DEFAULT_DEBATE_AGENTS = agents.filter((a) => !['verdict', 'router'].includes(a.id));
const VERDICT_AGENT = agents.find((a) => a.id === 'verdict');
const ROUTER_AGENT  = agents.find((a) => a.id === 'router');

function buildContext(idea, sharedMemory) {
  if (sharedMemory.length === 0) {
    return `Startup idea: '${idea}'\n\nYou are speaking first. State your position in 2-3 sentences. Be direct. No preamble.`;
  }
  const transcript = sharedMemory.map((m) => `${m.agent}: ${m.text}`).join('\n');
  return `Startup idea: '${idea}'\n\nDebate so far:\n${transcript}\n\nYour turn. Rules: max 2-3 sentences. Disagree with at least one thing said above. Never open with 'I agree' or compliments. Name something specific from the debate and challenge it.`;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function parseVerdict(text) {
  const decisionMatch = text.match(/^DECISION:\s*(.+)$/m);
  const scoreMatch    = text.match(/^SCORE:\s*(\d+)/m);
  return {
    verdictDecision: decisionMatch ? decisionMatch[1].trim() : null,
    verdictScore:    scoreMatch    ? parseInt(scoreMatch[1]) : null,
  };
}

// customAgents: array of agent objects passed from the frontend (Phase 2)
export async function runDebate(idea, rounds, customAgents = [], onMessage) {
  const groq = getClient();
  const debateId = createDebate(idea, rounds);

  const debateAgents = [...DEFAULT_DEBATE_AGENTS, ...customAgents];
  const sharedMemory = [];
  let sequence = 0;
  let moodState = initMoodState();
  let roundMessages = [];

  for (let round = 1; round <= rounds; round++) {
    for (const agent of debateAgents) {
      const context = buildContext(idea, sharedMemory);

      let reply = '';
      try {
        const response = await groq.chat.completions.create({
          model: MODEL,
          max_tokens: 150,
          messages: [
            { role: 'system', content: buildMoodPrompt(agent.systemPrompt, agent.id, moodState) },
            { role: 'user', content: context },
          ],
        });
        reply = response.choices[0]?.message?.content || '(no response)';
        reply = reply.trim();
      } catch (err) {
        reply = `[Error from ${agent.name}: ${err.message}]`;
      }

      sequence++;
      saveMessage(debateId, {
        agentId: agent.id,
        agentName: agent.name,
        text: reply,
        roundNumber: round,
        isVerdict: false,
        isQA: false,
        sequence,
      });

      const entry = { agent: agent.name, agentId: agent.id, agentColor: agent.color, text: reply, round };
      sharedMemory.push(entry);
      roundMessages.push({ agent: agent.name, agentId: agent.id, text: reply });
      onMessage({ ...entry, done: false });

      await sleep(150);
    }

    // Analyze mood after each round except the last (feeds into next round's prompts)
    if (round < rounds) {
      try {
        moodState = await analyzeMood(roundMessages, moodState);
        saveMoodSnapshot(debateId, round, moodState);
      } catch (err) {
        console.error('[orchestrator] mood analysis failed:', err.message);
      }
      roundMessages = [];
      onMessage({ type: 'mood_update', moodState });
    }
  }

  // Verdict agent — runs once after all rounds
  if (VERDICT_AGENT) {
    onMessage({ isVerdictPending: true, done: false });

    const verdictContext = `Full debate:\n${sharedMemory.map((m) => `${m.agent}: ${m.text}`).join('\n')}\n\nGive your verdict now.`;
    let verdictReply = '';
    try {
      const response = await groq.chat.completions.create({
        model: MODEL,
        max_tokens: 300,
        messages: [
          { role: 'system', content: VERDICT_AGENT.systemPrompt },
          { role: 'user', content: verdictContext },
        ],
      });
      verdictReply = response.choices[0]?.message?.content || '(no response)';
      verdictReply = verdictReply.trim();
    } catch (err) {
      verdictReply = `[Error from VERDICT: ${err.message}]`;
    }

    sequence++;
    saveMessage(debateId, {
      agentId: 'verdict',
      agentName: 'VERDICT',
      text: verdictReply,
      roundNumber: null,
      isVerdict: true,
      isQA: false,
      sequence,
    });

    const { verdictDecision, verdictScore } = parseVerdict(verdictReply);
    finalizeDebate(debateId, { verdictDecision, verdictScore, messageCount: sequence });

    const verdictEntry = { agent: 'VERDICT', agentId: 'verdict', text: verdictReply, round: rounds, isVerdict: true };
    sharedMemory.push(verdictEntry);
    onMessage({ ...verdictEntry, done: false });
  }

  return { debateId, finalMoodState: moodState };
}

/*
 * AGENT ROUTING PATTERN
 * Instead of sending every question to every agent (expensive + noisy),
 * we use a lightweight "router" agent whose only job is to read the
 * question and return a JSON array of which agents should respond.
 *
 * This is called conditional agent routing — a core multi-agent pattern.
 * The router acts as a traffic controller. Each downstream agent only
 * runs if the router selects it, saving API calls and keeping responses
 * focused and relevant.
 *
 * Router → [cmo, cto]     → both agents answer in sequence
 *        → [critic]       → only critic answers
 *        → [ceo, critic]  → default fallback
 */
export async function routeQuestion(question, idea, sharedMemory, debateId = null) {
  const groq = getClient();
  const validIds = ['ceo', 'cmo', 'cto', 'critic'];

  // Step 1: router agent selects which agents respond
  let agentIds = ['ceo', 'critic'];
  try {
    const routerResponse = await groq.chat.completions.create({
      model: MODEL,
      max_tokens: 50,
      messages: [
        { role: 'system', content: ROUTER_AGENT.systemPrompt },
        { role: 'user', content: `Startup idea: "${idea}"\nQuestion: "${question}"\nWhich agents should answer this?` },
      ],
    });
    const raw = routerResponse.choices[0]?.message?.content || '[]';
    agentIds = JSON.parse(raw.trim());
  } catch {
    agentIds = ['ceo', 'critic'];
  }

  agentIds = agentIds.filter((id) => validIds.includes(id)).slice(0, 2);
  if (agentIds.length === 0) agentIds = ['ceo', 'critic'];

  // Step 2: get starting sequence for Q&A messages
  let sequence = debateId ? getMessageCount(debateId) : 0;

  // Step 3: call each routed agent
  const results = [];
  for (const agentId of agentIds) {
    const agent = agents.find((a) => a.id === agentId);
    const context = `Startup idea: "${idea}"

Original debate summary:
${sharedMemory.map((m) => `${m.agent}: ${m.text}`).join('\n')}

Investor follow-up question: "${question}"

Answer this specific question in character. Max 2-3 sentences. Be direct.`;

    let reply = '(no response)';
    try {
      const response = await groq.chat.completions.create({
        model: MODEL,
        max_tokens: 150,
        messages: [
          { role: 'system', content: agent.systemPrompt },
          { role: 'user', content: context },
        ],
      });
      reply = (response.choices[0]?.message?.content || '(no response)').trim();
    } catch (err) {
      reply = `[Error from ${agent.name}: ${err.message}]`;
    }

    if (debateId) {
      sequence++;
      saveMessage(debateId, {
        agentId: agent.id,
        agentName: agent.name,
        text: reply,
        roundNumber: null,
        isVerdict: false,
        isQA: true,
        sequence,
      });
    }

    results.push({ agent: agent.name, agentId: agent.id, text: reply });
    await sleep(150);
  }

  return { routedTo: agentIds, responses: results };
}
