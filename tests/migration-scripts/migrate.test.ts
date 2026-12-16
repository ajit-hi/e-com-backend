import test, { describe, mock, type TestContext } from "node:test";
import { getPgPoolTest, pgClientTest, scriptPool } from "../fixtures/pg-client";

const pool = getPgPoolTest();

describe("test migrate script", () => {
  test("should migrate the migration files in a fresh db", async (t: TestContext) => {
    const client = await pgClientTest(t, pool);
    mock.module("../../db.ts", {
      namedExports: {
        pool: scriptPool(client),
      },
    });
    await import("../../scripts/migrate.ts");
    const { rows } = await client.query("select * from migrations");
    t.assert.equal(rows.length, 5);
  });
});
