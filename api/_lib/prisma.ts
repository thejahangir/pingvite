import { PrismaClient } from '@prisma/client';

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

/**
 * Admin pages run many queries at once. On a single connection they queue, and
 * past Prisma's 10s wait they fail with P2024, so allow at least 5 and wait longer.
 */
function databaseUrl(raw: string) {
  try {
    const url = new URL(raw);
    if (Number(url.searchParams.get('connection_limit') ?? 0) < 5) {
      url.searchParams.set('connection_limit', '5');
    }
    if (!url.searchParams.has('pool_timeout')) url.searchParams.set('pool_timeout', '20');
    return url.toString();
  } catch {
    return raw;
  }
}

export function getPrisma(): PrismaClient | null {
  if (!process.env.DATABASE_URL) {
    return null;
  }
  if (!globalForPrisma.prisma) {
    globalForPrisma.prisma = new PrismaClient({
      datasourceUrl: databaseUrl(process.env.DATABASE_URL),
      log: process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
    });
  }
  return globalForPrisma.prisma;
}
