require("dotenv").config();

const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { Client } = require("pg");

const MIGRATIONS_DIR = path.join(__dirname, "migrations");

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

  const client = new Client({
    connectionString: process.env.DATABASE_URL,
    ssl: process.env.NODE_ENV === "production" ? { rejectUnauthorized: false } : undefined,
  });

  await client.connect();
  await ensureTable(client);

  const applied = new Set(
    (await client.query("SELECT name FROM schema_migrations;")).rows.map(
      (row) => row.name,
    ),
  );

  const files = fs
    .readdirSync(MIGRATIONS_DIR)
    .filter((file) => file.endsWith(".sql"))
    .sort();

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

run().catch((error) => {
  console.error("Migration failed:", error.message);
  process.exit(1);
});
