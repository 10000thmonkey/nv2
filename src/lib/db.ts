import pg from 'pg'

const globalForDb = globalThis as unknown as { bookingPool?: pg.Pool }
export const pool = globalForDb.bookingPool ?? new pg.Pool({
  connectionString: process.env.DATABASE_URL,
  max: 10,
})
if (process.env.NODE_ENV !== 'production') globalForDb.bookingPool = pool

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
