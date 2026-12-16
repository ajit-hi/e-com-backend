import { after, type TestContext } from "node:test";
import { Pool, type PoolClient } from "pg";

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

// The migrate script opens its own connection and commits. Hand that import the
// test client, and turn its begin/commit/rollback into savepoints so the test
// rollback still removes the tables.
export function scriptPool(client: PoolClient) {
  const query = client.query.bind(client);
  let depth = 0;

  const scriptQuery = (text: string, values?: unknown[]) => {
    const command = text.trim().toLowerCase();
    if (command === "begin") {
      depth += 1;
      return query(`savepoint script_${depth}`);
    }
    if (command === "commit") {
      const sql = `release savepoint script_${depth}`;
      depth -= 1;
      return query(sql);
    }
    if (command === "rollback" && depth > 0) {
      const sql = `rollback to savepoint script_${depth}`;
      depth -= 1;
      return query(sql);
    }
    if (values === undefined) return query(text);
    return query(text, values as never[]);
  };

  const scriptClient = new Proxy(client, {
    get(target, prop, receiver) {
      if (prop === "release") return () => undefined;
      if (prop === "query") return scriptQuery;
      return Reflect.get(target, prop, receiver);
    },
  });

  return {
    async connect() {
      return scriptClient;
    },
    async end() {},
  };
}
