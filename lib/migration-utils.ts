import type { PoolClient } from "pg";
import type { MigrationRow } from "../types/migrations";
import { getFileHash } from "./utils";
import path from "node:path";
import { readFile } from "node:fs/promises";

/**
 * validates that the earlier applied migration files are consistent by matching info in the db.
 * No files should be missing or should have their content changed
 *
 * @param migrationRows
 * @param availableFiles
 * @returns
 */
export async function validateEarlierFilesUnchanged(
  migrationRows: MigrationRow[],
  availableFiles: string[],
  migrationsDir: string = "migrations",
): Promise<{ error?: string; success: boolean }> {
  const availableFilesSet = new Set(availableFiles);
  // check for deleted file
  for (const { filename } of migrationRows) {
    if (!availableFilesSet.has(filename)) {
      return { error: `Missing applied file - ${filename}`, success: false };
    }
  }
  // check for changed file
  for (const { filename, checksum } of migrationRows) {
    const currentChecksum = await getFileHash(
      path.join(migrationsDir, filename),
    );
    if (checksum !== currentChecksum) {
      return {
        error: `File content changed on disk - ${filename}`,
        success: false,
      };
    }
  }
  return { success: true };
}

export async function createMigrationsTableIfDoesNotExist(client: PoolClient) {
  await client.query(/* sql */ `create table if not exists migrations(
      filename text primary key,
      checksum text
      )`);
}

export async function getMigrationRows(client: PoolClient) {
  const { rows }: { rows: MigrationRow[] } = await client.query(
    /* sql */ `select * from migrations order by filename`,
  );
  return rows;
}
/**
 *
 * @param migrationFiles All .sql files inside the migration folder
 * @param migrationRows Migrated files records present inside the migration table
 * @returns Files that are added since the last migration were applied.
 */
export function getUnappliedMigrationFiles(
  migrationFiles: string[],
  migrationRows: MigrationRow[],
) {
  const migratedFilesSet = new Set(
    migrationRows.map(({ filename }) => filename),
  );
  return migrationFiles.filter((file) => !migratedFilesSet.has(file));
}

export function getAppliedFiles(
  migrationFiles: string[],
  migrationRows: MigrationRow[],
) {
  const migratedFilesSet = new Set(
    migrationRows.map(({ filename }) => filename),
  );
  return migrationFiles.filter((file) => migratedFilesSet.has(file));
}

export function validateNewFilesOrdering(
  unappliedFiles: string[],
  appliedFiles: string[],
): { error?: string } {
  if (appliedFiles.length === 0) {
    return {};
  }
  if (unappliedFiles.length === 0) {
    return {};
  }
  let minUnappliedFileByOrder = unappliedFiles[0]!,
    maxAppliedFileByOrder = appliedFiles[0]!;
  for (const file of unappliedFiles) {
    if (file < minUnappliedFileByOrder) {
      minUnappliedFileByOrder = file;
    }
  }
  for (const file of appliedFiles) {
    if (file > maxAppliedFileByOrder) {
      maxAppliedFileByOrder = file;
    }
  }
  if (minUnappliedFileByOrder < maxAppliedFileByOrder) {
    return {
      error: `Unapplied migration file have timestamp earlier than an applied file. ${minUnappliedFileByOrder} < ${maxAppliedFileByOrder}`,
    };
  }
  return {};
}

export async function applyMigrations(
  unappliedFiles: string[],
  client: PoolClient,
  migrationsDir: string = "migrations",
) {
  try {
    await client.query("begin");
    unappliedFiles.sort();
    for (const file of unappliedFiles) {
      const filePath = path.join(migrationsDir, file);
      const hash = await getFileHash(filePath);
      const query = await readFile(filePath, "utf-8");
      await client.query(query);
      await client.query(
        `insert into migrations (filename, checksum) values ($1, $2)`,
        [file, hash],
      );
    }
    await client.query("commit");
  } catch (error) {
    await client.query("rollback");
    throw error;
  }
}
