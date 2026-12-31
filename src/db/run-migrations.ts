import { neon } from '@neondatabase/serverless'
import { readFileSync } from 'fs'
import path from 'path'

async function run() {
  const sql = neon(process.env.DATABASE_URL!)

  const journal = JSON.parse(
    readFileSync(path.join(process.cwd(), 'drizzle/meta/_journal.json'), 'utf8')
  )

  const existing = await sql`SELECT hash FROM drizzle.__drizzle_migrations`
  const appliedHashes = new Set(existing.map((r) => String(r.hash)))

  if (!appliedHashes.has('0000_flowery_wallflower')) {
    const tableExists = await sql`
      SELECT 1 FROM information_schema.tables
      WHERE table_schema = 'shopping' AND table_name = 'products' LIMIT 1
    `
    if (tableExists.length > 0) {
      const entry = journal.entries.find((e: { tag: string }) => e.tag === '0000_flowery_wallflower')
      await sql`INSERT INTO drizzle.__drizzle_migrations (hash, created_at) VALUES (${entry.tag}, ${entry.when})`
      console.log('Recorded already-applied migration: 0000_flowery_wallflower')
    }
  }

  if (!appliedHashes.has('0001_uneven_blonde_phantom')) {
    const usersExists = await sql`
      SELECT 1 FROM information_schema.tables
      WHERE table_schema = 'shopping' AND table_name = 'users' LIMIT 1
    `
    if (usersExists.length > 0) {
      console.log('Migration 0001 tables already exist, recording as applied.')
    } else {
      console.log('Applying migration 0001...')
      const sql0001 = readFileSync(path.join(process.cwd(), 'drizzle/0001_uneven_blonde_phantom.sql'), 'utf8')
      for (const stmt of sql0001.split('--> statement-breakpoint').map(s => s.trim()).filter(Boolean)) {
        await sql.query(stmt)
      }
      console.log('Migration 0001 applied.')
    }
    const entry = journal.entries.find((e: { tag: string }) => e.tag === '0001_uneven_blonde_phantom')
    await sql`INSERT INTO drizzle.__drizzle_migrations (hash, created_at) VALUES (${entry.tag}, ${entry.when})`
  } else {
    console.log('Migration 0001 already applied, skipping.')
  }

  console.log('Running household backfill...')
  const householdRows = await sql`SELECT id FROM shopping.households LIMIT 1`
  let householdId: number
  if (householdRows.length > 0) {
    householdId = householdRows[0].id
    console.log(`Using existing household id=${householdId}`)
  } else {
    const inserted = await sql`INSERT INTO shopping.households (name) VALUES ('Default') RETURNING id`
    householdId = inserted[0].id
    console.log(`Created default household id=${householdId}`)
  }
  await sql`UPDATE shopping.products SET household_id = ${householdId} WHERE household_id IS NULL`
  await sql`UPDATE shopping.purchases SET household_id = ${householdId} WHERE household_id IS NULL`
  console.log('Backfill complete.')

  if (!appliedHashes.has('0002_chemical_lethal_legion')) {
    console.log('Applying migration 0002...')
    await sql`ALTER TABLE "shopping"."products" ALTER COLUMN "household_id" SET NOT NULL`
    await sql`ALTER TABLE "shopping"."purchases" ALTER COLUMN "household_id" SET NOT NULL`
    const entry = journal.entries.find((e: { tag: string }) => e.tag === '0002_chemical_lethal_legion')
    await sql`INSERT INTO drizzle.__drizzle_migrations (hash, created_at) VALUES (${entry.tag}, ${entry.when})`
    console.log('Migration 0002 applied.')
  } else {
    console.log('Migration 0002 already applied, skipping.')
  }

  if (!appliedHashes.has('0003_dear_romulus')) {
    console.log('Applying migration 0003...')
    await sql`ALTER TABLE "shopping"."users" ADD COLUMN "password_changed_at" timestamp with time zone`
    const entry = journal.entries.find((e: { tag: string }) => e.tag === '0003_dear_romulus')
    await sql`INSERT INTO drizzle.__drizzle_migrations (hash, created_at) VALUES (${entry.tag}, ${entry.when})`
    console.log('Migration 0003 applied.')
  } else {
    console.log('Migration 0003 already applied, skipping.')
  }

  if (!appliedHashes.has('0004_pale_warstar')) {
    console.log('Applying migration 0004...')
    const sql0004 = readFileSync(path.join(process.cwd(), 'drizzle/0004_pale_warstar.sql'), 'utf8')
    for (const stmt of sql0004.split('--> statement-breakpoint').map(s => s.trim()).filter(Boolean)) {
      await sql.query(stmt)
    }
    const entry = journal.entries.find((e: { tag: string }) => e.tag === '0004_pale_warstar')
    await sql`INSERT INTO drizzle.__drizzle_migrations (hash, created_at) VALUES (${entry.tag}, ${entry.when})`
    console.log('Migration 0004 applied.')
  } else {
    console.log('Migration 0004 already applied, skipping.')
  }

  if (!appliedHashes.has('0005_flimsy_dark_phoenix')) {
    console.log('Applying migration 0005...')
    const sql0005 = readFileSync(path.join(process.cwd(), 'drizzle/0005_flimsy_dark_phoenix.sql'), 'utf8')
    for (const stmt of sql0005.split('--> statement-breakpoint').map(s => s.trim()).filter(Boolean)) {
      await sql.query(stmt)
    }
    const entry = journal.entries.find((e: { tag: string }) => e.tag === '0005_flimsy_dark_phoenix')
    await sql`INSERT INTO drizzle.__drizzle_migrations (hash, created_at) VALUES (${entry.tag}, ${entry.when})`
    console.log('Migration 0005 applied.')
  } else {
    console.log('Migration 0005 already applied, skipping.')
  }

  if (!appliedHashes.has('0006_happy_madrox')) {
    console.log('Applying migration 0006...')
    const sql0006 = readFileSync(path.join(process.cwd(), 'drizzle/0006_happy_madrox.sql'), 'utf8')
    for (const stmt of sql0006.split('--> statement-breakpoint').map(s => s.trim()).filter(Boolean)) {
      await sql.query(stmt)
    }
    const entry = journal.entries.find((e: { tag: string }) => e.tag === '0006_happy_madrox')
    await sql`INSERT INTO drizzle.__drizzle_migrations (hash, created_at) VALUES (${entry.tag}, ${entry.when})`
    console.log('Migration 0006 applied.')
  } else {
    console.log('Migration 0006 already applied, skipping.')
  }

  console.log('All migrations complete.')
}

run().catch((err) => {
  console.error(err)
  process.exit(1)
})
