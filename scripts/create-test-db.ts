import { Pool, escapeIdentifier } from "pg";
const pool = new Pool({
  database: "postgres",
  user: process.env.db_user,
  password: process.env.db_password,
});
const client = await pool.connect();
async function createTestDb() {
  // Connect to db using user who has privilege to create test db, creat test user, provide privilege to user
  await client.query(
    `drop database if exists ${escapeIdentifier(process.env.db_name!)}`,
  );
  await client.query(
    `create database ${escapeIdentifier(process.env.db_name!)}`,
  );
  client.release();
  await pool.end();
}

createTestDb();
