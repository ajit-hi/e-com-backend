import { readdir } from "node:fs/promises";
import "../lib/load-env";
import { pool } from "../db";
import {
  applyMigrations,
  createMigrationsTableIfDoesNotExist,
  getAppliedFiles,
  getMigrationRows,
  getUnappliedMigrationFiles,
  validateEarlierFilesUnchanged,
  validateNewFilesOrdering,
} from "../lib/migration-utils";

async function migrate() {
  const client = await pool.connect();
  try {
    await createMigrationsTableIfDoesNotExist(client);

    let migrationFiles = await readdir("migrations");
    migrationFiles = migrationFiles.filter((file) => file.endsWith(".sql"));
    const migrationRows = await getMigrationRows(client);
    const validationStatus = await validateEarlierFilesUnchanged(
      migrationRows,
      migrationFiles,
    );

    if (validationStatus.error) {
      throw new Error(validationStatus.error);
    }

    const unappliedFiles = getUnappliedMigrationFiles(
      migrationFiles,
      migrationRows,
    );
    if (!unappliedFiles.length) {
      console.info("No files to migrate");
      return;
    }
    const unappliedFilesOrderValidation = validateNewFilesOrdering(
      unappliedFiles,
      getAppliedFiles(migrationFiles, migrationRows),
    );

    if (unappliedFilesOrderValidation.error) {
      throw new Error(unappliedFilesOrderValidation.error);
    }

    await applyMigrations(unappliedFiles, client);
  } finally {
    client.release();
    await pool.end();
  }
}

await migrate();
