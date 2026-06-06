/**
 * Test Database Teardown Script
 *
 * Drops the test database completely.
 * Only runs if the database is named 'test_ai_english' (safety check).
 *
 * Usage: npm run test:db:teardown
 */

import { config } from 'dotenv'
import { Pool } from 'pg'

config({ path: '.env.local' })

const TEST_DB_NAME = 'test_ai_english'

async function teardown() {
  // Safety check: only drop the test database
  if (TEST_DB_NAME !== 'test_ai_english') {
    console.error('Safety check failed: refusing to drop non-test database.')
    process.exit(1)
  }

  console.log('=== Test Database Teardown ===')

  // Connect to default postgres database
  const adminPool = new Pool({
    connectionString: process.env.DATABASE_URL!.replace(
      /\/[^/]+$/,
      '/postgres',
    ),
  })

  try {
    // Terminate all connections to the test database
    await adminPool.query(
      `SELECT pg_terminate_backend(pg_stat_activity.pid)
       FROM pg_stat_activity
       WHERE pg_stat_activity.datname = $1
         AND pid <> pg_backend_pid()`,
      [TEST_DB_NAME],
    )

    // Drop the test database
    await adminPool.query(`DROP DATABASE IF EXISTS ${TEST_DB_NAME}`)
    console.log(`Test database ${TEST_DB_NAME} dropped successfully.`)
  } finally {
    await adminPool.end()
  }

  console.log('=== Teardown Complete ===')
}

teardown().catch((err) => {
  console.error('Teardown failed:', err)
  process.exit(1)
})