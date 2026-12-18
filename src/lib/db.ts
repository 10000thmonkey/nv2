import pg from 'pg'
import { attachDatabasePool } from '@vercel/functions'

// On Vercel every function instance opens its own pool, so keep it small and let
// idle connections close quickly. Use Neon's pooled connection string (-pooler host)
// in DATABASE_URL so many instances share few real Postgres connections.
const globalForDb = globalThis as unknown as { bookingPool?: pg.Pool }
export const pool = globalForDb.bookingPool ?? new pg.Pool({
  connectionString: process.env.DATABASE_URL,
  max: Number(process.env.PG_POOL_MAX) || 3,
  idleTimeoutMillis: 5_000,
  connectionTimeoutMillis: 10_000,
})
if (!globalForDb.bookingPool) {
  globalForDb.bookingPool = pool
  // Lets Vercel Fluid compute close idle clients before an instance is suspended. No-op elsewhere.
  attachDatabasePool(pool)
}

export async function transaction<T>(fn: (client: pg.PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const result = await fn(client)
    await client.query('COMMIT')
    return result
  } catch (error) {
    await client.query('ROLLBACK')
    throw error
  } finally {
    client.release()
  }
}
