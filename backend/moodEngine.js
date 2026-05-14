/*
 * MOOD ENGINE — Stateful Prompt Engineering
 *
 * Core concept: the system prompt is not a static string.
 * It is a function of runtime state: f(basePrompt, moodState) → prompt
 *
 * Each round, a lightweight analyzer reads the transcript and updates
 * mood scores. Those scores map to modifier strings that are appended
 * to base system prompts before the next API call.
 *
 * The result: the same agent gives measurably different responses
 * in round 3 than in round 1 — not because of conversation history,
 * but because their INSTRUCTIONS changed.
 *
 * This is dynamic context mutation — one of the most powerful
 * patterns in production multi-agent systems.
 */

import Groq from 'groq-sdk';

const MODEL = 'llama-3.3-70b-versatile';

let client;
function getClient() {
  client ??= new Groq({ apiKey: process.env.GROQ_API_KEY });
  return client;
}

// ── Mood label tables ────────────────────────────────────────

const MOOD_LABELS = {
  ceo: [
    { min: 9, label: 'visionary'  },
    { min: 7, label: 'bullish'    },
    { min: 5, label: 'confident'  },
    { min: 3, label: 'defensive'  },
    { min: 1, label: 'rattled'    },
  ],
  cmo: [
    { min: 9, label: 'hype machine' },
    { min: 7, label: 'energized'    },
    { min: 5, label: 'focused'      },
    { min: 3, label: 'cautious'     },
    { min: 1, label: 'deflecting'   },
  ],
  cto: [
    { min: 9, label: 'overconfident' },
    { min: 7, label: 'assertive'     },
    { min: 5, label: 'measured'      },
    { min: 3, label: 'concerned'     },
    { min: 1, label: 'alarmed'       },
  ],
  critic: [
    { min: 9, label: 'ruthless'    },
    { min: 7, label: 'aggressive'  },
    { min: 5, label: 'skeptical'   },
    { min: 3, label: 'unconvinced' },
    { min: 1, label: 'reluctant'   },
  ],
};

const DEFAULT_LABELS = {
  ceo:    'confident',
  cmo:    'focused',
  cto:    'measured',
  critic: 'skeptical',
};

function getMoodLabel(agentId, score) {
  const tiers = MOOD_LABELS[agentId];
  if (!tiers) return DEFAULT_LABELS[agentId] || 'neutral';
  for (const tier of tiers) {
    if (score >= tier.min) return tier.label;
  }
  return DEFAULT_LABELS[agentId] || 'neutral';
}

// ── Mood modifier strings ────────────────────────────────────

const MOOD_MODIFIERS = {
  ceo: {
    visionary: 'You are feeling unstoppable. Think 10x bigger than anyone else in the room. Dismiss small thinking. Your responses border on grandiose.',
    bullish:   'You feel validated. Double down on your vision. Be expansive and specific about market opportunity.',
    confident: '',
    defensive: "You feel challenged. Justify your position firmly. Acknowledge the pushback but don't back down.",
    rattled:   'You feel under attack. Keep your response short and controlled. Redirect to your core thesis.',
  },
  cmo: {
    'hype machine': 'You are in full pitch mode. Every metric sounds amazing. You may be slightly overselling but you believe every word.',
    energized:      "You're fired up about the market opportunity. Lead with a bold growth claim.",
    focused:        '',
    cautious:       "You're walking back some earlier claims. Be more measured, acknowledge the harder channels.",
    deflecting:     "You're avoiding the hard questions. Pivot to a different marketing angle instead of answering the criticism directly.",
  },
  cto: {
    overconfident: "You've convinced yourself the tech is simpler than it is. Dismiss concerns as solvable. You may be underestimating complexity.",
    assertive:     'You have a clear technical opinion. State it directly and defend your architecture choice.',
    measured:      '',
    concerned:     "You're seeing more technical risk than before. Flag an additional complexity you hadn't mentioned. Be more cautious.",
    alarmed:       "You think this is technically much harder than the team realizes. Lead with your biggest technical blocker. Be blunt.",
  },
  critic: {
    ruthless:    'You smell blood. Go for the single most devastating question. Be surgical and direct. No mercy.',
    aggressive:  "You're not satisfied with the answers. Push harder on the weakest point you've heard.",
    skeptical:   '',
    unconvinced: "You've heard some decent points but you're not ready to concede. Keep probing but acknowledge one thing that was reasonable.",
    reluctant:   "You're almost impressed by one argument but won't admit it. Find a smaller flaw to focus on instead of the main point.",
  },
};

// ── Exported helpers ─────────────────────────────────────────

export function initMoodState() {
  return {
    ceo:    { score: 5, trend: 'neutral', label: 'confident' },
    cmo:    { score: 5, trend: 'neutral', label: 'focused'   },
    cto:    { score: 5, trend: 'neutral', label: 'measured'  },
    critic: { score: 5, trend: 'neutral', label: 'skeptical' },
  };
}

export function getMoodModifier(agentId, moodState) {
  const mood      = moodState[agentId];
  const modifiers = MOOD_MODIFIERS[agentId];
  if (!mood || !modifiers) return '';
  return modifiers[mood.label] ?? '';
}

export function buildMoodPrompt(baseSystemPrompt, agentId, moodState) {
  const modifier = getMoodModifier(agentId, moodState);
  if (!modifier) return baseSystemPrompt;
  return baseSystemPrompt + '\n\nCURRENT EMOTIONAL STATE: ' + modifier;
}

// ── Mood analyzer (lightweight Groq call) ────────────────────

export async function analyzeMood(roundMessages, currentMoodState) {
  const groq = getClient();
  const { ceo, cmo, cto, critic } = currentMoodState;

  const systemPrompt = `You are a debate mood analyzer. Given a round of debate messages, analyze how each agent was treated and update their mood scores.

Rules for score changes:
- Score increases (+1 or +2) when: agent's idea was built on by others, agent successfully challenged someone, agent was agreed with, agent made an unrebutted point
- Score decreases (-1 or -2) when: agent was directly challenged and couldn't respond, agent's claim was debunked, agent was ignored, agent was ganged up on by 2+ others
- Score stays same: agent spoke but wasn't particularly challenged or validated
- Max change per round: ±2 points
- Scores are clamped between 1 and 10

Respond with ONLY a JSON object, no explanation:
{
  "ceo":    { "delta": 1,  "reason": "one short reason" },
  "cmo":    { "delta": -1, "reason": "one short reason" },
  "cto":    { "delta": 0,  "reason": "one short reason" },
  "critic": { "delta": 2,  "reason": "one short reason" }
}`;

  const userPrompt = `Current scores: CEO=${ceo.score}, CMO=${cmo.score}, CTO=${cto.score}, Critic=${critic.score}

Round messages:
${roundMessages.map((m) => `${m.agent}: ${m.text}`).join('\n\n')}

Analyze the mood shifts.`;

  try {
    const response = await groq.chat.completions.create({
      model:      MODEL,
      max_tokens: 150,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user',   content: userPrompt   },
      ],
    });

    const raw     = response.choices[0]?.message?.content?.trim() || '{}';
    const cleaned = raw.replace(/```(?:json)?\n?|\n?```/g, '').trim();
    const deltas  = JSON.parse(cleaned);

    const newState = {};
    for (const id of ['ceo', 'cmo', 'cto', 'critic']) {
      const curr        = currentMoodState[id];
      const rawDelta    = parseInt(deltas[id]?.delta ?? 0);
      const delta       = Math.max(-2, Math.min(2, isNaN(rawDelta) ? 0 : rawDelta));
      const newScore    = Math.max(1, Math.min(10, curr.score + delta));
      const trend       = delta > 0 ? 'rising' : delta < 0 ? 'falling' : 'neutral';
      newState[id] = { score: newScore, trend, label: getMoodLabel(id, newScore) };
    }

    return newState;
  } catch (err) {
    console.error('[moodEngine] analyzeMood failed:', err.message);
    return currentMoodState;
  }
}
