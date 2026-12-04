import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";

// Standalone development adapter. Production supplies a Cloudflare D1 binding.
export function openLocalDatabase(filename) {
  const sqlite = new DatabaseSync(filename);
  sqlite.exec(
    "PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000;",
  );
  // Serialize initialization across local preview processes and apply each authored
  // migration once. Production migration ownership stays with the hosting platform.
  const migrations = new URL("../drizzle/", import.meta.url);
  const { entries } = JSON.parse(
    readFileSync(new URL("meta/_journal.json", migrations), "utf8"),
  );
  sqlite.exec("BEGIN IMMEDIATE");
  try {
    sqlite.exec(
      "CREATE TABLE IF NOT EXISTS scout_dev_migration (tag TEXT PRIMARY KEY NOT NULL)",
    );
    const applied = sqlite.prepare(
      "SELECT 1 FROM scout_dev_migration WHERE tag = ?",
    );
    const record = sqlite.prepare(
      "INSERT INTO scout_dev_migration (tag) VALUES (?)",
    );
    for (const { tag } of entries) {
      if (applied.get(tag)) continue;
      sqlite.exec(readFileSync(new URL(tag + ".sql", migrations), "utf8"));
      record.run(tag);
    }
    sqlite.exec("COMMIT");
  } catch (error) {
    sqlite.exec("ROLLBACK");
    sqlite.close();
    throw error;
  }
  const statement = (sql, args = []) => ({
    bind: (...values) => statement(sql, values),
    first: async (key) => {
      const row = sqlite.prepare(sql).get(...args);
      return key ? (row?.[key] ?? null) : (row ?? null);
    },
    all: async () => ({ results: sqlite.prepare(sql).all(...args) }),
    run: async () => ({
      meta: { changes: Number(sqlite.prepare(sql).run(...args).changes) },
    }),
  });
  async function batch(statements) {
    sqlite.exec("BEGIN IMMEDIATE");
    try {
      const results = [];
      for (const statement of statements) results.push(await statement.run());
      sqlite.exec("COMMIT");
      return results;
    } catch (error) {
      sqlite.exec("ROLLBACK");
      throw error;
    }
  }
  return { prepare: statement, batch, close: () => sqlite.close() };
}
