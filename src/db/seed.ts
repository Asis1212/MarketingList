import { Pool, neonConfig } from '@neondatabase/serverless'
import { drizzle } from 'drizzle-orm/neon-serverless'
import ws from 'ws'
import { categories } from './schema'
import { SEED_CATEGORIES } from '@/lib/seed-data'

neonConfig.webSocketConstructor = ws

async function seed() {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL! })
  const db = drizzle(pool)

  console.log('Seeding categories...')
  for (const cat of SEED_CATEGORIES) {
    await db.insert(categories).values(cat).onConflictDoNothing()
  }
  console.log('Done.')
  await pool.end()
  process.exit(0)
}

seed().catch((err) => {
  console.error(err)
  process.exit(1)
})
