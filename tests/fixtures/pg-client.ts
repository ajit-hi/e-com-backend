import { after, type TestContext } from "node:test";
import { Pool } from "pg";

const pool = new Pool({
  database: process.env.db_name,
  user: process.env.db_user,
  password: process.env.db_password,
});
export function getPgPoolTest() {
  return pool;
}

after(async () => {
  await pool.end();
});

export async function pgClientTest(t: TestContext, pool: Pool) {
  const client = await pool.connect();
  await client.query("begin");
  t.after(async () => {
    try {
      await client.query("rollback");
    } finally {
      client.release();
    }
  });
  return client;
}
