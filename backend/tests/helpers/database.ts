import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { PrismaClient } from "../../generated/prisma/client";

export async function applyMigrations(prisma: PrismaClient): Promise<void> {
  const migrationsPath = resolve("prisma/migrations");
  const migrations = readdirSync(migrationsPath, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();

  for (const migration of migrations) {
    const sql = readFileSync(resolve(migrationsPath, migration, "migration.sql"), "utf8");
    for (const statement of sql.split(/;\s*$/m).filter((part) => part.trim())) {
      await prisma.$executeRawUnsafe(statement);
    }
  }
}
