import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { PGLiteSocketServer } from '@electric-sql/pglite-socket';
import { PrismaClient } from '@prisma/client';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MIGRATION_PATH = path.resolve(__dirname, '../../prisma/migrations/0001_init/migration.sql');

export interface DatabaseContext {
  prisma: PrismaClient;
  pglite?: PGlite;
  close: () => Promise<void>;
}

export async function createDatabaseContext(options?: {
  databaseUrl?: string;
  pgliteDataDir?: string;
  inMemory?: boolean;
}): Promise<DatabaseContext> {
  const databaseUrl = options?.databaseUrl?.trim();

  if (databaseUrl) {
    const prisma = new PrismaClient({
      datasources: { db: { url: databaseUrl } },
    });
    await prisma.$connect();
    return {
      prisma,
      close: async () => {
        await prisma.$disconnect();
      },
    };
  }

  const dataDir = options?.inMemory
    ? 'memory://'
    : path.resolve(options?.pgliteDataDir || './data/pglite');

  if (!options?.inMemory && dataDir !== 'memory://') {
    fs.mkdirSync(dataDir, { recursive: true });
  }

  const pg = new PGlite(dataDir);
  await pg.waitReady;

  const migrationSql = fs.readFileSync(MIGRATION_PATH, 'utf8');
  await pg.exec(migrationSql);

  const socketServer = new PGLiteSocketServer({
    db: pg,
    host: '127.0.0.1',
    port: 0,
  });
  await socketServer.start();

  // Inspect bound TCP port from underlying server
  const addr = (socketServer as unknown as { server?: { address?: () => { port: number } | string | null } }).server?.address?.();
  const port = typeof addr === 'object' && addr ? addr.port : 5432;
  const localUrl = `postgresql://postgres:postgres@127.0.0.1:${port}/postgres?sslmode=disable&connection_limit=1`;

  const prisma = new PrismaClient({
    datasources: { db: { url: localUrl } },
  });
  await prisma.$connect();

  return {
    prisma,
    pglite: pg,
    close: async () => {
      await prisma.$disconnect();
      await socketServer.stop();
      await pg.close();
    },
  };
}
