/**
 * Test Database Setup Script
 *
 * Creates the test database (test_ai_english) and applies all migrations.
 * The test database is completely separate from the development database.
 *
 * Usage: npm run test:db:setup
 */

import { config } from 'dotenv'
import { Pool } from 'pg'
import { drizzle } from 'drizzle-orm/node-postgres'
import { migrate } from 'drizzle-orm/node-postgres/migrator'
import { existsSync, readFileSync } from 'fs'
import { join } from 'path'

config({ path: '.env.local' })

const TEST_DB_NAME = 'test_ai_english'

async function ensureTestDatabase() {
  // Connect to default postgres database to check/create test database
  const adminPool = new Pool({
    connectionString: process.env.DATABASE_URL!.replace(
      /\/[^/]+$/,
      '/postgres',
    ),
  })

  try {
    const { rows } = await adminPool.query(
      `SELECT 1 FROM pg_database WHERE datname = $1`,
      [TEST_DB_NAME],
    )

    if (rows.length === 0) {
      console.log(`Creating test database: ${TEST_DB_NAME}`)
      await adminPool.query(`CREATE DATABASE ${TEST_DB_NAME}`)
      console.log(`Test database ${TEST_DB_NAME} created successfully.`)
    } else {
      console.log(`Test database ${TEST_DB_NAME} already exists.`)
    }
  } finally {
    await adminPool.end()
  }
}

async function runMigrations() {
  const testDbUrl = process.env.DATABASE_URL!.replace(
    /\/[^/]+$/,
    `/${TEST_DB_NAME}`,
  )

  const pool = new Pool({ connectionString: testDbUrl })
  const db = drizzle(pool)

  const migrationsPath = join(process.cwd(), 'src', 'db', 'migrations')

  if (!existsSync(migrationsPath) || !existsSync(join(migrationsPath, 'meta', '_journal.json'))) {
    console.error('No migration files found. Run "npx drizzle-kit generate" first.')
    process.exit(1)
  }

  console.log(`Running migrations on ${TEST_DB_NAME}...`)
  await migrate(db, { migrationsFolder: migrationsPath })
  console.log('Migrations completed successfully.')

  await pool.end()
}

async function main() {
  console.log('=== Test Database Setup ===')
  await ensureTestDatabase()
  await runMigrations()
  console.log('=== Setup Complete ===')
}

main().catch((err) => {
  console.error('Setup failed:', err)
  process.exit(1)
})