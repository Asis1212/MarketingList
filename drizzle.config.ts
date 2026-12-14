import { defineConfig } from 'drizzle-kit'
import { config } from 'dotenv'
import { neonConfig } from '@neondatabase/serverless'

config({ path: '.env.local' })
neonConfig.poolQueryViaFetch = true

export default defineConfig({
  schema: './src/db/schema.ts',
  out: './drizzle',
  dialect: 'postgresql',
  dbCredentials: {
    url: process.env.DATABASE_URL!,
  },
})
