import Database from 'better-sqlite3';
import { v4 as uuidv4 } from 'uuid';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const db = new Database(path.join(__dirname, 'boardroom.db'));

db.pragma('journal_mode = WAL');

db.exec(`
  CREATE TABLE IF NOT EXISTS debates (
    id TEXT PRIMARY KEY,
    idea TEXT NOT NULL,
    rounds INTEGER NOT NULL,
    verdict_decision TEXT,
    verdict_score INTEGER,
    message_count INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    debate_id TEXT NOT NULL,
    agent_id TEXT NOT NULL,
    agent_name TEXT NOT NULL,
    text TEXT NOT NULL,
    round_number INTEGER,
    is_verdict INTEGER DEFAULT 0,
    is_qa INTEGER DEFAULT 0,
    sequence INTEGER NOT NULL,
    FOREIGN KEY (debate_id) REFERENCES debates(id)
  );

  CREATE TABLE IF NOT EXISTS mood_snapshots (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    debate_id TEXT NOT NULL,
    round_number INTEGER NOT NULL,
    ceo_score INTEGER,
    cmo_score INTEGER,
    cto_score INTEGER,
    critic_score INTEGER,
    ceo_label TEXT,
    cmo_label TEXT,
    cto_label TEXT,
    critic_label TEXT,
    FOREIGN KEY (debate_id) REFERENCES debates(id)
  );
`);

const stmts = {
  insertDebate: db.prepare(
    'INSERT INTO debates (id, idea, rounds) VALUES (?, ?, ?)'
  ),
  insertMessage: db.prepare(`
    INSERT INTO messages (debate_id, agent_id, agent_name, text, round_number, is_verdict, is_qa, sequence)
    VALUES (@debateId, @agentId, @agentName, @text, @roundNumber, @isVerdict, @isQA, @sequence)
  `),
  updateDebate: db.prepare(`
    UPDATE debates SET verdict_decision = ?, verdict_score = ?, message_count = ? WHERE id = ?
  `),
  allDebates: db.prepare(`
    SELECT id, idea, rounds, verdict_decision, verdict_score, message_count, created_at
    FROM debates ORDER BY created_at DESC LIMIT 20
  `),
  debateById: db.prepare('SELECT * FROM debates WHERE id = ?'),
  messagesByDebate: db.prepare(
    'SELECT * FROM messages WHERE debate_id = ? ORDER BY sequence ASC'
  ),
  maxSequence: db.prepare(
    'SELECT COALESCE(MAX(sequence), 0) AS seq FROM messages WHERE debate_id = ?'
  ),
  deleteMessages: db.prepare('DELETE FROM messages WHERE debate_id = ?'),
  deleteDebate: db.prepare('DELETE FROM debates WHERE id = ?'),
  insertMoodSnapshot: db.prepare(`
    INSERT INTO mood_snapshots
      (debate_id, round_number, ceo_score, cmo_score, cto_score, critic_score,
       ceo_label, cmo_label, cto_label, critic_label)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `),
  moodSnapshotsByDebate: db.prepare(
    'SELECT * FROM mood_snapshots WHERE debate_id = ? ORDER BY round_number ASC'
  ),
};

export function createDebate(idea, rounds) {
  const id = uuidv4();
  stmts.insertDebate.run(id, idea, rounds);
  return id;
}

export function saveMessage(debateId, { agentId, agentName, text, roundNumber, isVerdict, isQA, sequence }) {
  stmts.insertMessage.run({
    debateId,
    agentId,
    agentName,
    text,
    roundNumber: roundNumber ?? null,
    isVerdict: isVerdict ? 1 : 0,
    isQA: isQA ? 1 : 0,
    sequence,
  });
}

export function finalizeDebate(debateId, { verdictDecision, verdictScore, messageCount }) {
  stmts.updateDebate.run(verdictDecision ?? null, verdictScore ?? null, messageCount, debateId);
}

export function getAllDebates() {
  return stmts.allDebates.all();
}

export function getDebateById(id) {
  const debate = stmts.debateById.get(id);
  if (!debate) return null;
  const messages = stmts.messagesByDebate.all(id);
  return { debate, messages };
}

export function deleteDebate(id) {
  const del = db.transaction((debateId) => {
    stmts.deleteMessages.run(debateId);
    stmts.deleteDebate.run(debateId);
  });
  del(id);
}

export function getMessageCount(debateId) {
  return stmts.maxSequence.get(debateId)?.seq ?? 0;
}

export function saveMoodSnapshot(debateId, roundNumber, moodState) {
  stmts.insertMoodSnapshot.run(
    debateId, roundNumber,
    moodState.ceo.score,    moodState.cmo.score,
    moodState.cto.score,    moodState.critic.score,
    moodState.ceo.label,    moodState.cmo.label,
    moodState.cto.label,    moodState.critic.label,
  );
}

export function getMoodSnapshots(debateId) {
  return stmts.moodSnapshotsByDebate.all(debateId);
}
