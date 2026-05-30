import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { schemaSql } from "./schema.js";

export type ZnovelDatabase = DatabaseSync;

function hasColumn(db: ZnovelDatabase, table: string, column: string): boolean {
  return db
    .prepare(`PRAGMA table_info(${table})`)
    .all()
    .some((row: any) => row.name === column);
}

function addColumnIfMissing(db: ZnovelDatabase, table: string, column: string, definition: string): void {
  if (!hasColumn(db, table, column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${definition}`);
  }
}

function applyDevMigrations(db: ZnovelDatabase): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS knowledge_chunks (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      document_id TEXT NOT NULL REFERENCES knowledge_documents(id) ON DELETE CASCADE,
      position INTEGER NOT NULL,
      content TEXT NOT NULL,
      token_estimate INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );
    CREATE VIRTUAL TABLE IF NOT EXISTS knowledge_chunks_fts USING fts5(
      content,
      chunk_id UNINDEXED,
      project_id UNINDEXED,
      document_id UNINDEXED
    );
    CREATE TABLE IF NOT EXISTS chapter_knowledge_references (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      chapter_id TEXT NOT NULL REFERENCES chapters(id) ON DELETE CASCADE,
      chunk_id TEXT NOT NULL REFERENCES knowledge_chunks(id) ON DELETE CASCADE,
      document_title TEXT NOT NULL,
      document_source TEXT NOT NULL DEFAULT '',
      snippet TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_knowledge_chunks_document ON knowledge_chunks(document_id, position);
    CREATE INDEX IF NOT EXISTS idx_knowledge_chunks_project ON knowledge_chunks(project_id, document_id);
    CREATE INDEX IF NOT EXISTS idx_chapter_knowledge_references_chapter ON chapter_knowledge_references(chapter_id, created_at);
    CREATE TABLE IF NOT EXISTS memory_suggestions (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      chapter_id TEXT REFERENCES chapters(id) ON DELETE SET NULL,
      category TEXT NOT NULL,
      subject TEXT NOT NULL,
      content TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      source TEXT NOT NULL DEFAULT 'finalize',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_memory_suggestions_project ON memory_suggestions(project_id, status, created_at);
    CREATE TABLE IF NOT EXISTS conversation_tool_runs (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      user_message_id TEXT REFERENCES conversation_messages(id) ON DELETE SET NULL,
      tool_name TEXT NOT NULL,
      status TEXT NOT NULL,
      risk_level TEXT NOT NULL,
      input_summary TEXT NOT NULL,
      output_summary TEXT NOT NULL DEFAULT '',
      error TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_conversation_tool_runs_project ON conversation_tool_runs(project_id, created_at);
  `);

  addColumnIfMissing(db, "projects", "genre", "genre TEXT NOT NULL DEFAULT ''");
  addColumnIfMissing(db, "projects", "target_chapters", "target_chapters INTEGER NOT NULL DEFAULT 20");
  addColumnIfMissing(db, "projects", "target_words_per_chapter", "target_words_per_chapter INTEGER NOT NULL DEFAULT 3000");
  addColumnIfMissing(db, "projects", "status", "status TEXT NOT NULL DEFAULT 'planning'");

  addColumnIfMissing(db, "chapters", "draft_markdown", "draft_markdown TEXT NOT NULL DEFAULT ''");
  addColumnIfMissing(db, "chapters", "accepted_markdown", "accepted_markdown TEXT NOT NULL DEFAULT ''");
  addColumnIfMissing(db, "chapters", "review_notes", "review_notes TEXT NOT NULL DEFAULT ''");
  addColumnIfMissing(db, "chapters", "generation_status", "generation_status TEXT NOT NULL DEFAULT 'idle'");

  db.prepare("UPDATE chapters SET draft_markdown = markdown WHERE draft_markdown = '' AND markdown <> ''").run();
  db.prepare("UPDATE chapters SET accepted_markdown = markdown WHERE accepted_markdown = '' AND status = 'accepted' AND markdown <> ''").run();
}

export function openZnovelDatabase(dbPath = ":memory:"): ZnovelDatabase {
  if (dbPath !== ":memory:") {
    mkdirSync(dirname(dbPath), { recursive: true });
  }

  const db = new DatabaseSync(dbPath);
  db.exec(schemaSql);
  applyDevMigrations(db);
  return db;
}
