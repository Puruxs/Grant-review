import { loadEnv } from '../apps/api/src/config/env.js';
import { createDatabaseContext } from '../apps/api/src/db/database.js';
import { seedIfEmpty } from '../apps/api/src/db/seed.js';

async function run() {
  const env = loadEnv();
  const db = await createDatabaseContext({
    databaseUrl: env.DATABASE_URL,
    pgliteDataDir: env.PGLITE_DATA_DIR,
  });
  try {
    const seeded = await seedIfEmpty(db.prisma);
    console.log(seeded ? 'Seeded demo grant review dataset.' : 'Database already populated; skipped.');
  } finally {
    await db.close();
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
