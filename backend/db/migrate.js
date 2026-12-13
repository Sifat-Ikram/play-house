require("dotenv").config();

const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { Client } = require("pg");

const MIGRATIONS_DIR = path.join(__dirname, "migrations");
const DOWN_DIR = path.join(MIGRATIONS_DIR, "down");

// These migrations cannot be undone by a script.
// 000 is the baseline schema copy. 007 dropped the combo tables and their data.
const NO_DOWN = new Set(["000_baseline.sql", "007_remove_combos.sql"]);

const listUpFiles = () =>
  fs
    .readdirSync(MIGRATIONS_DIR)
    .filter((file) => file.endsWith(".sql"))
    .sort();

const downFileFor = (file) => file.replace(/\.sql$/, ".down.sql");

const makeClient = () =>
  new Client({
    connectionString: process.env.DATABASE_URL,
    ssl: process.env.NODE_ENV === "production" ? { rejectUnauthorized: false } : undefined,
  });

const ensureTable = async (client) => {
  await client.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      name TEXT PRIMARY KEY,
      checksum TEXT NOT NULL,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);
};

const run = async () => {
  if (!process.env.DATABASE_URL) {
    console.error("DATABASE_URL is not defined");
    process.exit(1);
  }

  const client = makeClient();
  await client.connect();
  await ensureTable(client);

  const applied = new Set(
    (await client.query("SELECT name FROM schema_migrations;")).rows.map(
      (row) => row.name,
    ),
  );

  const files = listUpFiles();

  let count = 0;

  for (const file of files) {
    if (applied.has(file)) {
      console.log(`skip  ${file}`);
      continue;
    }

    const sql = fs.readFileSync(path.join(MIGRATIONS_DIR, file), "utf8");
    const checksum = crypto.createHash("sha256").update(sql).digest("hex");

    console.log(`apply ${file}`);
    try {
      await client.query("BEGIN");
      await client.query(sql);
      await client.query(
        "INSERT INTO schema_migrations (name, checksum) VALUES ($1, $2);",
        [file, checksum],
      );
      await client.query("COMMIT");
      count += 1;
    } catch (error) {
      await client.query("ROLLBACK");
      console.error(`failed ${file}: ${error.message}`);
      await client.end();
      process.exit(1);
    }
  }

  console.log(`\n${count} migration(s) applied, ${files.length} total.`);
  await client.end();
};

// Roll back the most recent applied migrations, newest first.
// Usage: npm run migrate:rollback -- 1   (number of steps, default 1)
// Refuses 000 (baseline) and 007 (tables were dropped with their data).
const rollback = async () => {
  if (!process.env.DATABASE_URL) {
    console.error("DATABASE_URL is not defined");
    process.exit(1);
  }

  const steps = Number.parseInt(process.argv[2], 10) || 1;

  const client = makeClient();
  await client.connect();
  await ensureTable(client);

  const rows = (
    await client.query(
      "SELECT name FROM schema_migrations ORDER BY applied_at DESC, name DESC;",
    )
  ).rows.map((row) => row.name);

  if (!rows.length) {
    console.log("Nothing to roll back.");
    await client.end();
    return;
  }

  const targets = rows.slice(0, steps);

  for (const file of targets) {
    if (NO_DOWN.has(file)) {
      console.error(
        `refuse ${file}: this migration has no undo file. ` +
          "Restore the database from a backup instead (see HANDOVER.md).",
      );
      await client.end();
      process.exit(1);
    }

    const downPath = path.join(DOWN_DIR, downFileFor(file));
    if (!fs.existsSync(downPath)) {
      console.error(`refuse ${file}: no undo file at db/migrations/down/${downFileFor(file)}`);
      await client.end();
      process.exit(1);
    }
  }

  let count = 0;
  for (const file of targets) {
    const sql = fs.readFileSync(path.join(DOWN_DIR, downFileFor(file)), "utf8");
    console.log(`rollback ${file}`);
    try {
      await client.query("BEGIN");
      await client.query(sql);
      await client.query("DELETE FROM schema_migrations WHERE name = $1;", [file]);
      await client.query("COMMIT");
      count += 1;
    } catch (error) {
      await client.query("ROLLBACK");
      console.error(`failed ${file}: ${error.message}`);
      await client.end();
      process.exit(1);
    }
  }

  console.log(`\n${count} migration(s) rolled back.`);
  await client.end();
};

if (process.argv[2] === "--rollback") {
  // npm passes args after `--`; a direct run uses: node db/migrate.js --rollback N
  process.argv.splice(2, 1);
  rollback().catch((error) => {
    console.error("Rollback failed:", error.message);
    process.exit(1);
  });
} else {
  run().catch((error) => {
    console.error("Migration failed:", error.message);
    process.exit(1);
  });
}
