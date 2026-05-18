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
