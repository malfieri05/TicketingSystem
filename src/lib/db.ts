import path from "node:path";
import fs from "node:fs";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";

const globalForPrisma = globalThis as unknown as { prisma: PrismaClient };

function getDefaultSqliteUrl(): string {
  const cwd = process.cwd();
  const inProject = path.join(cwd, "prisma", "dev.db");
  const inParent = path.join(cwd, "ticketing-system", "prisma", "dev.db");
  const dbPath = fs.existsSync(inProject) ? inProject : fs.existsSync(inParent) ? inParent : inProject;
  return `file:${dbPath}`;
}

function createPrisma() {
  const url = process.env.DATABASE_URL?.startsWith("file:")
    ? process.env.DATABASE_URL
    : getDefaultSqliteUrl();
  const isSqlite = url.startsWith("file:");
  const adapter = isSqlite
    ? new PrismaBetterSqlite3({ url })
    : new PrismaPg({ connectionString: url });
  return new PrismaClient({
    adapter,
    log:
      process.env.NODE_ENV === "development"
        ? ["error", "warn"]
        : ["error"],
  });
}

export const prisma = globalForPrisma.prisma ?? createPrisma();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
