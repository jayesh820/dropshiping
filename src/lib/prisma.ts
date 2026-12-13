// ============================================
// Prisma Client Singleton
// ============================================
// Prisma 7 requires a driver adapter for database connections.
// We use @prisma/adapter-pg with the pg Pool driver.
//
// In development, Next.js hot-reloads re-evaluate modules,
// which would create a new PrismaClient + Pool on every reload
// and exhaust DB connections. This pattern stores both on
// `globalThis` to survive hot reloads.
// ============================================

import { PrismaClient } from "@/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
  pool: Pool | undefined;
};

function createPrismaClient() {
  const pool =
    globalForPrisma.pool ??
    new Pool({
      connectionString: process.env.DATABASE_URL,
      // Bound the pool explicitly. `pg` defaults to 10 connections PER
      // serverless instance; under ad-campaign concurrency against Supabase's
      // transaction pooler that exhausts connections and makes queries fail
      // sporadically — including the profile write in the OAuth callback.
      // Small per-instance pools are correct for serverless: many short-lived
      // instances each holding a few connections, not a few holding many.
      max: Number(process.env.DATABASE_POOL_MAX ?? 5),
      // Fail fast instead of hanging a request until the platform times it out.
      connectionTimeoutMillis: 10_000,
      idleTimeoutMillis: 30_000,
    });

  if (process.env.NODE_ENV !== "production") {
    globalForPrisma.pool = pool;
  }

  const adapter = new PrismaPg(pool);

  return new PrismaClient({
    adapter,
    log:
      process.env.NODE_ENV === "development"
        ? ["error", "warn"]
        : ["error"],
  });
}

export const prisma = globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
