import type pg from 'pg'
import { differenceInCalendarDays, eachDayOfInterval, format, parseISO, subDays } from 'date-fns'
import { pool, transaction } from './db'

export type CabinPrice = { id: number; capacity: number; nightPriceCzk: number; cleaningFeeCzk: number; minimumNights: number; onlineBookingEnabled: boolean }
export type Quote = { nights: number; lodgingCzk: number; cleaningCzk: number; totalCzk: number; currency: 'CZK' }

export function quote(cabin: CabinPrice, arrival: string, departure: string, guests: number): Quote {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(arrival) || !/^\d{4}-\d{2}-\d{2}$/.test(departure)) throw new Error('Neplatné datum')
  const from = parseISO(arrival), to = parseISO(departure)
  if (format(from, 'yyyy-MM-dd') !== arrival || format(to, 'yyyy-MM-dd') !== departure) throw new Error('Neplatné datum')
  const nights = differenceInCalendarDays(to, from)
  if (nights < cabin.minimumNights || nights > 90) throw new Error('Nedovolená délka pobytu')
  if (arrival < format(new Date(), 'yyyy-MM-dd')) throw new Error('Datum příjezdu je v minulosti')
  if (!Number.isInteger(guests) || guests < 1 || guests > cabin.capacity) throw new Error('Počet hostů přesahuje kapacitu')
  const lodgingCzk = cabin.nightPriceCzk * nights
  return { nights, lodgingCzk, cleaningCzk: cabin.cleaningFeeCzk, totalCzk: lodgingCzk + cabin.cleaningFeeCzk, currency: 'CZK' }
}

export async function isAvailable(client: pg.PoolClient, cabinId: number, arrival: string, departure: string): Promise<boolean> {
  const range = [cabinId, arrival, departure]
  const checks = await Promise.all([
    client.query(`SELECT 1 FROM booking WHERE cabin_id=$1 AND status IN ('held','confirmed') AND daterange(arrival,departure,'[)') && daterange($2::date,$3::date,'[)') LIMIT 1`, range),
    client.query(`SELECT 1 FROM imported_calendar_event WHERE cabin_id=$1 AND daterange(arrival,departure,'[)') && daterange($2::date,$3::date,'[)') LIMIT 1`, range),
    client.query(`SELECT 1 FROM manual_block WHERE cabin_id=$1 AND daterange(arrival,departure,'[)') && daterange($2::date,$3::date,'[)') LIMIT 1`, range),
  ])
  return checks.every((result) => result.rowCount === 0)
}

export async function holdBooking(input: { cabin: CabinPrice; arrival: string; departure: string; adults: number; children: number; name: string; email: string; phone?: string; termsVersion: string }) {
  const guests = input.adults + input.children
  const price = quote(input.cabin, input.arrival, input.departure, guests)
  if (!input.cabin.onlineBookingEnabled) throw new Error('Online rezervace nejsou dostupné')
  return transaction(async (client) => {
    await client.query('SELECT pg_advisory_xact_lock($1)', [input.cabin.id])
    await client.query(`UPDATE booking SET status='expired',updated_at=now() WHERE cabin_id=$1 AND status='held' AND hold_expires_at < now()`, [input.cabin.id])
    if (!(await isAvailable(client, input.cabin.id, input.arrival, input.departure))) throw new Error('Termín již není dostupný')
    const id = crypto.randomUUID()
    await client.query(`INSERT INTO booking (id,cabin_id,arrival,departure,guest_name,guest_email,guest_phone,adults,children,status,amount_czk,price_snapshot,terms_version,hold_expires_at) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,'held',$10,$11,$12,now()+interval '30 minutes')`,
      [id, input.cabin.id, input.arrival, input.departure, input.name, input.email, input.phone ?? null, input.adults, input.children, price.totalCzk, JSON.stringify(price), input.termsVersion])
    return { id, price }
  })
}

export async function releaseHold(id: string): Promise<void> {
  await pool.query(`UPDATE booking SET status='expired',updated_at=now() WHERE id=$1 AND status='held'`, [id])
}

export async function publicAvailability(cabinId: number, start: string, end: string) {
  const ranges = await pool.query(`SELECT arrival::text,departure::text FROM booking WHERE cabin_id=$1 AND status IN ('held','confirmed') AND arrival<$3 AND departure>$2 UNION ALL SELECT arrival::text,departure::text FROM imported_calendar_event WHERE cabin_id=$1 AND arrival<$3 AND departure>$2 UNION ALL SELECT arrival::text,departure::text FROM manual_block WHERE cabin_id=$1 AND arrival<$3 AND departure>$2`, [cabinId, start, end])
  const days = new Set<string>()
  for (const row of ranges.rows) {
    for (const day of eachDayOfInterval({ start: parseISO(row.arrival), end: subDays(parseISO(row.departure), 1) })) days.add(format(day, 'yyyy-MM-dd'))
  }
  return [...days].sort()
}
