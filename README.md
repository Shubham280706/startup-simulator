# Startup Boardroom Simulator

A multi-agent AI web app where four executives — CEO, CMO, CTO, and a Critic — debate your startup idea across multiple rounds. Each agent reads the full conversation before responding, demonstrating the **shared in-context memory** pattern for multi-agent systems.

---

## Quick Start

### 1. Install dependencies

```bash
# Backend
cd backend
npm install

# Frontend (in a second terminal)
cd frontend
npm install
```

### 2. Add your Anthropic API key

```bash
cp backend/.env.example backend/.env
# Open backend/.env and replace 'your_key_here' with your actual key
```

Get a key at https://console.anthropic.com/

### 3. Run both servers

```bash
# Terminal 1 — backend (port 3001)
cd backend
node index.js

# Terminal 2 — frontend (port 5173)
cd frontend
npm run dev
```

Open http://localhost:5173 in your browser.

---

## What Each File Does

| File | Purpose | Concept Taught |
|---|---|---|
| `backend/agents.js` | Defines the 4 agents — name, color, system prompt | Agent identity & persona via system prompts |
| `backend/orchestrator.js` | Runs the debate loop, builds shared context, calls the API | **Shared in-context memory**, turn-based agent orchestration |
| `backend/index.js` | Express server with SSE streaming endpoint | Server-Sent Events, streaming AI responses to the frontend |
| `frontend/src/hooks/useDebate.js` | Connects to the SSE stream, updates state per message | Consuming streaming APIs with ReadableStream |
| `frontend/src/components/ChatLog.jsx` | Renders messages grouped by round | UI for multi-agent conversation threads |
| `frontend/src/components/MessageBubble.jsx` | Individual agent message with color accent + animation | Agent identity in UI, CSS animations |
| `frontend/src/components/IdeaInput.jsx` | Idea textarea + rounds slider + launch button | Controlled form with range input |
| `frontend/src/components/StatusBar.jsx` | Live status: which agent is thinking / done / error | Real-time feedback for async AI operations |

---

## The Core Concept: Shared In-Context Memory

This is the key learning. There is no database, no vector store, no special memory API.

Each time an agent speaks, the **full transcript of everything said so far** is injected directly into the `user` message sent to Claude:

```
Startup idea: 'your idea here'

Discussion so far:
CEO: We should target the SMB market first…
CMO: The viral loop here is referrals…
CTO: The real bottleneck is real-time sync…

Now give your response.
```

This means every agent has access to every previous statement — it reads the room just like a human in a meeting would. This pattern is called **in-context memory**, and it is the simplest and most effective form of multi-agent communication for short-to-medium length conversations.

---

## Architecture

```
Browser (React/Vite :5173)
    │
    │  POST /api/debate  { idea, rounds }
    ▼
Express Server (:3001)
    │
    │  SSE stream: data: { agent, text, round, done }
    ▼
Orchestrator Loop
    │  Round 1..N
    │    CEO → CMO → CTO → Critic
    │    Each call: agent.systemPrompt + full transcript
    ▼
Anthropic API (claude-sonnet-4-20250514)
```

---

## Configuration

- **Rounds**: 1–3 (slider in the UI). More rounds = deeper debate, more API calls.
- **Model**: `claude-sonnet-4-20250514` in `orchestrator.js` — swap for any Claude model.
- **Agent prompts**: Edit `backend/agents.js` to change any agent's personality.
- **Rate limit buffer**: 150ms delay between agent calls (configurable in `orchestrator.js`).
# startup-simulator
