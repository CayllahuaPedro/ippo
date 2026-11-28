import { migrate } from 'drizzle-orm/bun-sql/migrator';
import { parseEnv } from '../env';
import { createServerDb, MIGRATIONS_FOLDER } from './client';

const env = parseEnv(process.env);
const db = createServerDb(env.DATABASE_URL);
await migrate(db, { migrationsFolder: MIGRATIONS_FOLDER });
await db.$client.close();
console.log('[api] migrations applied');
