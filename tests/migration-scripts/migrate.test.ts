import test, { describe, type TestContext } from "node:test";
import { getPgPoolTest, pgClientTest } from "../fixtures/pg-client";

const pool = getPgPoolTest();

describe("test migrate script", () => {
  test("should migrate the migration files in a fresh db", async (t: TestContext) => {
    const client = await pgClientTest(t, pool);
    await import("../../scripts/migrate.ts");
    const { rows } = await client.query("select * from migrations");
    t.after(async () => {
      await client.query("delete from migrations");
    });
    t.assert.equal(rows.length, 5);
  });
});
