import { Pool, escapeIdentifier } from "pg";
const pool = new Pool({
  database: "postgres",
  user: process.env.db_user,
  password: process.env.db_password,
});
async function dropTestDb() {
  // Connect to db using user who has privilege to create test db, creat test user, provide privilege to user
  const client = await pool.connect();
  try {
    await client.query(
      `drop database if exists ${escapeIdentifier(process.env.db_name!)}`,
    );
  } finally {
    client.release();
  }
}

try {
  await dropTestDb();
} finally {
  await pool.end();
}
