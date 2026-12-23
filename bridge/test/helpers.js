import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

export const NOW = Date.parse('2026-12-23T22:40:00+01:00');
export const SENTINELS = [
  'SECRET_PROMPT_DO_NOT_LEAK',
  'SECRET_ASSISTANT_TEXT_DO_NOT_LEAK',
  'SECRET_REASONING_DO_NOT_LEAK',
  'SECRET_FILE_CONTENT_DO_NOT_LEAK',
];

const SCHEMA = `
CREATE TABLE project (
  id TEXT PRIMARY KEY,
  worktree TEXT NOT NULL,
  name TEXT,
  time_created INTEGER NOT NULL,
  time_updated INTEGER NOT NULL
);
CREATE TABLE session_v2 (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL,
  parent_id TEXT,
  title TEXT,
  version TEXT NOT NULL,
  agent TEXT,
  model TEXT,
  cost REAL DEFAULT 0 NOT NULL,
  tokens_input INTEGER DEFAULT 0 NOT NULL,
  tokens_output INTEGER DEFAULT 0 NOT NULL,
  tokens_reasoning INTEGER DEFAULT 0 NOT NULL,
  tokens_cache_read INTEGER DEFAULT 0 NOT NULL,
  tokens_cache_write INTEGER DEFAULT 0 NOT NULL,
  time_created INTEGER NOT NULL,
  time_updated INTEGER NOT NULL,
  time_busy INTEGER,
  time_idle INTEGER,
  idle_outcome TEXT
);
CREATE TABLE session_message (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL,
  type TEXT NOT NULL,
  seq INTEGER NOT NULL,
  time_created INTEGER NOT NULL,
  time_updated INTEGER NOT NULL,
  data TEXT NOT NULL
);
CREATE TABLE session_part (
  message_id TEXT NOT NULL,
  session_id TEXT NOT NULL,
  ordinal INTEGER NOT NULL,
  type TEXT NOT NULL,
  call_id TEXT,
  time_created INTEGER NOT NULL,
  time_updated INTEGER NOT NULL,
  data TEXT NOT NULL,
  PRIMARY KEY (message_id, ordinal)
);
`;

function model(id, providerID, variant) {
  return JSON.stringify({ id, providerID, variant });
}

export function createSyntheticDb(dir) {
  const dbPath = path.join(dir, 'opencode.db');
  const db = new DatabaseSync(dbPath);
  db.exec(SCHEMA);

  const insertProject = db.prepare(
    'INSERT INTO project (id, worktree, name, time_created, time_updated) VALUES (?, ?, ?, ?, ?)',
  );
  insertProject.run('p1', '/repos/botanica-api', 'botanica-api', NOW - 5000000, NOW - 5000000);
  insertProject.run('p2', '/repos/cauce-ios', null, NOW - 5000000, NOW - 5000000);

  const insertSession = db.prepare(`
    INSERT INTO session_v2 (
      id, project_id, parent_id, title, version, agent, model, cost,
      tokens_input, tokens_output, tokens_reasoning, tokens_cache_read, tokens_cache_write,
      time_created, time_updated, time_busy, time_idle, idle_outcome
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const insertMessage = db.prepare(`
    INSERT INTO session_message (id, session_id, type, seq, time_created, time_updated, data)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  const insertPart = db.prepare(`
    INSERT INTO session_part (message_id, session_id, ordinal, type, call_id, time_created, time_updated, data)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);

  // Fixed local times in Europe/Madrid (UTC+1 in December).
  const s4User = Date.UTC(2026, 11, 22, 9, 0, 0);
  const s1User = Date.UTC(2026, 11, 23, 19, 0, 0);
  const s2User = Date.UTC(2026, 11, 23, 20, 0, 0);

  const s1Base = s1User + 5000;
  const a1Created = s1Base;
  const a1Streamed = a1Created + 2000;
  const a1Completed = a1Created + 2050;
  const a2Created = s1Base + 300000;
  const a2Completed = a2Created + 1500;
  const a3Created = s1Base + 600000;
  const a3Completed = a3Created + 500;

  const s2Base = s2User + 5000;
  const a4Created = s2Base;
  const a4Completed = a4Created + 1020;

  const s4Base = s4User + 5000;
  const a6Created = s4Base;
  const a6Completed = a6Created + 1020;

  // s1: top-level completed session with 3 steps (one error step) and tools.
  insertSession.run(
    's1', 'p1', null, 'Migrar checkout a Stripe', '2.6.4', 'build',
    model('deepseek-v4.1-flash', 'opencode-go', 'max'),
    0.03, 3000, 300, 150, 10000, 500,
    s1User, a3Completed, s1User, a3Completed, 'succeeded',
  );
  // s2: subagent completed session.
  insertSession.run(
    's2', 'p2', 's1', 'Explorar rutas', '2.6.4', 'explore',
    model('gpt-6-luna', 'opencode-go', 'default'),
    0.005, 500, 50, 25, 4000, 0,
    s2User, a4Completed, s2User, a4Completed, 'succeeded',
  );
  // s3: active session with no messages; exercises session_v2 fallback columns.
  insertSession.run(
    's3', 'p1', null, 'Sesión activa', '2.9.1', 'build',
    model('qwen/qwen4-35b-a3b', 'nvidia', 'default'),
    0.001, 100, 10, 5, 500, 0,
    NOW - 600000, NOW - 300000, NOW - 600000, null, null,
  );
  // s4: yesterday completed session for previous-window deltas.
  insertSession.run(
    's4', 'p1', null, 'Revisar caché', '2.6.4', 'build',
    model('claude-haiku-5-5', 'opencode-go', 'default'),
    0.012, 1000, 50, 10, 5000, 0,
    s4User, a6Completed, s4User, a6Completed, 'succeeded',
  );

  const userMessage = (id, sessionId, seq, at) => {
    insertMessage.run(
      id, sessionId, 'user', seq, at, at,
      JSON.stringify({ time: { created: at }, text: `SECRET_PROMPT_DO_NOT_LEAK ${id}` }),
    );
  };

  const assistantMessage = (id, sessionId, seq, rowTime, data) => {
    insertMessage.run(id, sessionId, 'assistant', seq, rowTime, rowTime, JSON.stringify(data));
  };

  userMessage('u1', 's1', 1, s1User);
  assistantMessage('a1', 's1', 2, a1Created, {
    time: { created: a1Created, firstToken: a1Created + 300, streamed: a1Streamed, completed: a1Completed },
    agent: 'build',
    model: { id: 'deepseek-v4.1-flash', providerID: 'opencode-go', variant: 'max' },
    tokens: { input: 1000, output: 100, reasoning: 50, cache: { read: 9000, write: 500 } },
    cost: 0.01,
    finish: 'tool-calls',
    rawFinish: 'tool_calls',
    content: { text: 'SECRET_ASSISTANT_TEXT_DO_NOT_LEAK' },
    reasoning: 'SECRET_REASONING_DO_NOT_LEAK',
  });
  assistantMessage('a2', 's1', 3, a2Created, {
    time: { created: a2Created, firstToken: a2Created + 400, completed: a2Completed },
    agent: 'build',
    model: { id: 'deepseek-v4.1-flash', providerID: 'opencode-go', variant: 'max' },
    tokens: { input: 2000, output: 200, reasoning: 100, cache: { read: 1000, write: 0 } },
    cost: 0.02,
    finish: 'stop',
    rawFinish: 'end_turn',
    text: 'SECRET_ASSISTANT_TEXT_DO_NOT_LEAK',
  });
  assistantMessage('a3', 's1', 4, a3Created, {
    time: { created: a3Created, completed: a3Completed },
    agent: 'build',
    model: { id: 'deepseek-v4.1-flash', providerID: 'opencode-go', variant: 'max' },
    finish: 'error',
    cost: 0,
    error: { message: 'SECRET_ASSISTANT_TEXT_DO_NOT_LEAK' },
  });

  userMessage('u2', 's2', 1, s2User);
  assistantMessage('a4', 's2', 2, a4Created, {
    time: { created: a4Created, firstToken: a4Created + 500, streamed: a4Created + 1000, completed: a4Completed },
    agent: 'explore',
    model: { id: 'gpt-6-luna', providerID: 'opencode-go', variant: 'default' },
    tokens: { input: 500, output: 50, reasoning: 25, cache: { read: 4000, write: 0 } },
    cost: 0.005,
    finish: 'tool-calls',
    rawFinish: 'tool_calls',
    content: [{ type: 'text', text: 'SECRET_ASSISTANT_TEXT_DO_NOT_LEAK' }],
  });

  userMessage('u4', 's4', 1, s4User);
  assistantMessage('a6', 's4', 2, a6Created, {
    time: { created: a6Created, firstToken: a6Created + 200, streamed: a6Created + 1000, completed: a6Completed },
    agent: 'build',
    model: { id: 'claude-haiku-5-5', providerID: 'opencode-go', variant: 'default' },
    tokens: { input: 1000, output: 50, reasoning: 10, cache: { read: 5000, write: 0 } },
    cost: 0.012,
    finish: 'tool-calls',
    rawFinish: 'tool_calls',
  });

  // System/synthetic noise should never count as prompts or leak text.
  insertMessage.run(
    'sys1', 's1', 'system', 99, s1User, s1User,
    JSON.stringify({ time: { created: s1User }, text: 'SECRET_PROMPT_DO_NOT_LEAK system' }),
  );

  const toolPart = (messageId, sessionId, ordinal, name, status, created, endAt, extra = {}) => {
    const data = {
      type: 'tool',
      name,
      state: {
        status,
        input: { command: 'SECRET_FILE_CONTENT_DO_NOT_LEAK' },
        output: 'SECRET_FILE_CONTENT_DO_NOT_LEAK',
        ...extra,
      },
      time: { created, ran: created + 50, completed: endAt },
    };
    insertPart.run(
      messageId, sessionId, ordinal, 'tool', null, created, created,
      JSON.stringify(data),
    );
  };

  toolPart('a1', 's1', 0, 'shell', 'completed', a1Created + 500, a1Created + 900);
  toolPart('a1', 's1', 1, 'read', 'error', a1Created + 1100, a1Created + 1400);
  toolPart('a2', 's1', 0, 'edit', 'completed', a2Created + 500, a2Created + 800);
  toolPart('a2', 's1', 1, 'grep', 'running', a2Created + 900, a2Created + 1100);
  toolPart('a4', 's2', 0, 'webfetch', 'completed', a4Created + 400, a4Created + 800);
  toolPart('a6', 's4', 0, 'shell', 'completed', a6Created + 300, a6Created + 700);

  // A text/reasoning part in s1 to prove part content is never returned.
  insertPart.run(
    'a1', 's1', 10, 'reasoning', null, a1Created + 100, a1Created + 500,
    JSON.stringify({ type: 'reasoning', text: 'SECRET_REASONING_DO_NOT_LEAK' }),
  );

  db.close();
  return { dbPath, times: { s1User, s2User, s4User, a1Created, a2Created, a3Created, a3Completed, a4Created, a4Completed, a6Created, a6Completed } };
}

export function makeTempDir(fsMod, osMod, pathMod) {
  return fsMod.mkdtempSync(pathMod.join(osMod.tmpdir(), 'cauce-test-'));
}
