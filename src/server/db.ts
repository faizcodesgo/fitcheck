import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

/**
 * Neon hands out URLs with sslmode=require, which node-postgres now treats as verify-full and warns
 * about on every connection. Saying verify-full explicitly keeps the same security without the warning.
 */
export function connectionString(raw = process.env.DATABASE_URL ?? ""): string {
  return raw.replace(/([?&])sslmode=(require|prefer|verify-ca)\b/, "$1sslmode=verify-full");
}

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function createClient() {
  return new PrismaClient({ adapter: new PrismaPg({ connectionString: connectionString() }) });
}

// One client across hot reloads in dev; each serverless instance gets its own.
export const db = globalForPrisma.prisma ?? createClient();
if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = db;
