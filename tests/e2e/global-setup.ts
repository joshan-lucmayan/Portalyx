import { execSync } from 'node:child_process'

export default async function globalSetup() {
  console.log('[e2e] Seeding the test database...')
  execSync('npx tsx scripts/e2e-seed.ts', { stdio: 'inherit', env: { ...process.env } })
  console.log('[e2e] Seed complete.')
}
