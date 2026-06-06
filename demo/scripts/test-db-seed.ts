/**
 * Test Database Seed Script
 *
 * Inserts base test data for integration and E2E testing.
 * All data is deterministic and isolated from production data.
 *
 * Usage: npm run test:db:seed
 */

import { config } from 'dotenv'
import { Pool } from 'pg'
import { drizzle } from 'drizzle-orm/node-postgres'
import { users, sessions, recordings, learnerProfiles } from '../src/db/schema'

config({ path: '.env.local' })

const testDbUrl = process.env.DATABASE_URL!.replace(
  /\/[^/]+$/,
  '/test_ai_english',
)

const pool = new Pool({ connectionString: testDbUrl })
const db = drizzle(pool, { schema: { users, sessions, recordings, learnerProfiles } })

async function seed() {
  console.log('=== Seeding Test Database ===')

  // Clean existing test data (truncate with CASCADE to respect FK constraints)
  await pool.query('TRUNCATE TABLE recordings, sessions, learner_profiles, users CASCADE')
  console.log('Cleared existing test data.')

  // Insert test user
  const [user] = await db
    .insert(users)
    .values({
      email: 'test@example.com',
      name: 'Test User',
      cefrLevel: 'B1',
      targetScenario: 'daily',
    })
    .returning()
  console.log(`Created test user: id=${user.id}, email=${user.email}`)

  // Insert test session (active)
  const [session] = await db
    .insert(sessions)
    .values({
      userId: user.id,
      mode: 'free_talk',
      scenario: 'daily',
      cefrLevel: 'B1',
      status: 'active',
    })
    .returning()
  console.log(`Created test session: id=${session.id}`)

  // Insert test recording
  const [recording] = await db
    .insert(recordings)
    .values({
      sessionId: session.id,
      transcriptText: 'Hello, how are you?',
      durationMs: 1500,
      isModelAudio: false,
    })
    .returning()
  console.log(`Created test recording: id=${recording.id}`)

  // Insert test learner profile
  await db.insert(learnerProfiles).values({
    userId: user.id,
    knowledgeState: {
      known_vocab: ['hello', 'goodbye', 'thank you'],
      weak_grammar: ['past_tense'],
      facts: { interests: 'music, travel', goal: 'IELTS 6.5' },
    },
  })
  console.log(`Created learner profile for user ${user.id}`)

  console.log('=== Seed Complete ===')
  console.log(`Test user ID: ${user.id}`)
  console.log(`Test session ID: ${session.id}`)
}

seed()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('Seed failed:', err)
    process.exit(1)
  })