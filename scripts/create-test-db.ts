import { Pool, escapeIdentifier } from "pg";
const pool = new Pool({
  database: "postgres",
  user: process.env.db_user,
  password: process.env.db_password,
});
async function createTestDb() {
  // Connect to db using user who has privilege to create test db, creat test user, provide privilege to user
  const client = await pool.connect();
  try {
    const databaseName = escapeIdentifier(process.env.db_name!);
    await client.query(`drop database if exists ${databaseName}`);
    await client.query(`create database ${databaseName}`);
  } finally {
    client.release();
  }
}

try {
  await createTestDb();
} finally {
  await pool.end();
}
