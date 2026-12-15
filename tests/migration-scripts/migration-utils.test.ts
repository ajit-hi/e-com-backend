import { after, describe, test, type TestContext } from "node:test";
import path from "node:path";
import {
  createMigrationsTableIfDoesNotExist,
  getAppliedFiles,
  getMigrationRows,
  getUnappliedMigrationFiles,
  validateEarlierFilesUnchanged,
  validateNewFilesOrdering,
} from "../../lib/migration-utils";
import type { MigrationRow } from "../../types/migrations";
import { cp, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { getFileHash } from "../../lib/utils";
import { Pool } from "pg";

const pool = new Pool({
  database: process.env.db_name,
  user: process.env.db_user,
  password: process.env.db_password,
});

after(async () => await pool.end());

const migrationFiles = [
  "1797053971500_create_users.sql",
  "1797053972500_create_products.sql",
  "1797053973500_create_orders.sql",
  "1797053974500_add_order_items.sql",
  "1797053975500_add_user_email_index.sql",
];

const migrationRows: MigrationRow[] = [
  {
    filename: "1797053971500_create_users.sql",
    checksum: "random hash",
  },
  {
    filename: "1797053972500_create_products.sql",
    checksum: "random hash 1",
  },
];

const unappliedMigrationFiles = [
  "1797053973500_create_orders.sql",
  "1797053974500_add_order_items.sql",
  "1797053975500_add_user_email_index.sql",
];

const appliedMigrationFiles = [
  "1797053971500_create_users.sql",
  "1797053972500_create_products.sql",
];

const invalidUnappliedMigrationFiles = ["1797053970500_create_orders.sql"];
const validUnappliedMigrationFiles = [
  "1797053973500_create_orders.sql",
  "1797053974500_add_order_items.sql",
  "1797053975500_add_user_email_index.sql",
];

test("getUnappliedMigrationFiles", (t: test.TestContext) => {
  const unappliedFiles = getUnappliedMigrationFiles(
    migrationFiles,
    migrationRows,
  );
  t.assert.deepStrictEqual(unappliedFiles, unappliedMigrationFiles);
});

test("getAppliedMigrationFiles", (t: test.TestContext) => {
  const appliedFiles = getAppliedFiles(migrationFiles, migrationRows);
  t.assert.deepStrictEqual(appliedFiles, appliedMigrationFiles);
});

describe("test new migration files timestamp ordering", () => {
  const appliedFiles = getAppliedFiles(migrationFiles, migrationRows);
  test("all files sorting after the last applied migration should be valid", (t: test.TestContext) => {
    t.assert.deepStrictEqual(
      validateNewFilesOrdering(validUnappliedMigrationFiles, appliedFiles),
      {},
    );
  });
  test("any file sorting before the last applied migration files should fail the validation for ordering", (t: test.TestContext) => {
    t.assert.deepStrictEqual(
      validateNewFilesOrdering(invalidUnappliedMigrationFiles, appliedFiles),
      {
        error:
          "Unapplied migration file have timestamp earlier than an applied file. 1797053970500_create_orders.sql < 1797053972500_create_products.sql",
      },
    );
  });
});

describe("test if applied files are changed", async () => {
  const setupTempDir = async (t: TestContext) => {
    const dir = await mkdtemp(path.join(tmpdir(), "migrations-"));
    t.after(async () => {
      await rm(dir, { recursive: true, force: true });
    });
    const tmpMigrationsPath = path.join(
      process.cwd(),
      "tests/fixtures/migrations",
    );
    await cp(tmpMigrationsPath, dir, { recursive: true });
    const file1 = "1797067011031_users.sql";
    const file2 = "1797067031056_user_profiles.sql";
    const file3 = "1797068115041_products.sql";
    const file4 = "1797068566560_orders.sql";
    const file5 = "1797070153151_order_products.sql";
    const migrationRows: MigrationRow[] = [
      {
        filename: file1,
        checksum: await getFileHash(path.join(dir, file1)),
      },
      {
        filename: file2,
        checksum: await getFileHash(path.join(dir, file2)),
      },
      {
        filename: file3,
        checksum: await getFileHash(path.join(dir, file3)),
      },
      {
        filename: file4,
        checksum: await getFileHash(path.join(dir, file4)),
      },
      {
        filename: file5,
        checksum: await getFileHash(path.join(dir, file5)),
      },
    ];
    return {
      dir,
      migrationRows,
      availableFiles: [file1, file2, file3, file4, file5],
    };
  };
  test("should return success true if the files are unchanged", async (t: TestContext) => {
    const { migrationRows, dir, availableFiles } = await setupTempDir(t);
    const result = await validateEarlierFilesUnchanged(
      migrationRows,
      availableFiles,
      dir,
    );
    t.assert.deepStrictEqual(result, { success: true });
  });
  test("should return error when any of applied file is deleted", async (t: TestContext) => {
    const { dir, migrationRows, availableFiles } = await setupTempDir(t);
    const result = await validateEarlierFilesUnchanged(
      migrationRows,
      availableFiles.slice(0, 4),
      dir,
    );
    t.assert.deepStrictEqual(result, {
      error: `Missing applied file - ${availableFiles[4]}`,
      success: false,
    });
  });
  test("should return error when any of applied file's content is changed", async (t: TestContext) => {
    const { dir, migrationRows, availableFiles } = await setupTempDir(t);
    const file5Path = path.join(dir, availableFiles[4]!);
    await writeFile(file5Path, "-- Adding a comment to change file hash", {
      flag: "a",
      encoding: "utf-8",
    });
    const result = await validateEarlierFilesUnchanged(
      migrationRows,
      availableFiles,
      dir,
    );
    t.assert.deepStrictEqual(result, {
      error: `File content changed on disk - ${availableFiles[4]}`,
      success: false,
    });
  });
});

test("createMigrationsTableIfDoesNotExist: should create table in the database", async (t: TestContext) => {
  const client = await pool.connect();
  await createMigrationsTableIfDoesNotExist(client);
  const result = await client.query("select * from migrations");
  t.assert.deepStrictEqual(result.rows, []);
  t.after(async () => {
    client.release();
  });
});

test("getMigrationRows", async (t: TestContext) => {
  const client = await pool.connect();
  t.after(async () => {
    try {
      await client.query("rollback");
    } finally {
      client.release();
    }
  });
  await createMigrationsTableIfDoesNotExist(client);
  await client.query("begin");
  await client.query(
    "insert into migrations (filename, checksum) values ('1797067011031_users.sql', 'shaSDFsdsadfasdf')",
  );
  const rows = await getMigrationRows(client);
  t.assert.deepStrictEqual(rows, [
    { filename: "1797067011031_users.sql", checksum: "shaSDFsdsadfasdf" },
  ]);
});
