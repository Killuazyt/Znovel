import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { schemaSql } from "./schema.js";

export type ZnovelDatabase = DatabaseSync;

export function openZnovelDatabase(dbPath = ":memory:"): ZnovelDatabase {
  if (dbPath !== ":memory:") {
    mkdirSync(dirname(dbPath), { recursive: true });
  }

  const db = new DatabaseSync(dbPath);
  db.exec(schemaSql);
  return db;
}

