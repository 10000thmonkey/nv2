import type { Payload } from 'payload'
import type { CalendarSource } from '@/payload-types'
import { parseCalendar, replaceImportedCalendar } from './ical'
import { pool } from './db'

export async function syncCalendarSource(payload: Payload, source: CalendarSource) {
  try {
    const url = new URL(source.url)
    if (url.protocol !== 'https:') throw new Error('iCal URL musí používat HTTPS')
    const response = await fetch(url, { signal: AbortSignal.timeout(15000), cache: 'no-store' })
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    const text = await response.text()
    if (text.length > 5_000_000) throw new Error('Příliš velký kalendář')
    if (!text.includes('BEGIN:VCALENDAR')) throw new Error('Adresa nevrací iCal soubor. Zkopírujte exportní odkaz, nikoli HTML kalendář.')
    const events = parseCalendar(text)
    const cabinId = Number(typeof source.cabin === 'object' && source.cabin !== null ? source.cabin.id : source.cabin)
    const conflicts = await replaceImportedCalendar(Number(source.id), cabinId, events)
    await payload.update({ collection: 'calendar-sources', id: source.id, data: { lastSuccessAt: new Date().toISOString(), lastError: '' }, overrideAccess: true })
    await pool.query(`DELETE FROM system_alert WHERE source_id=$1 AND kind='calendar-sync'`, [source.id])
    return { source: source.id, events: events.length, conflicts }
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Neznámá chyba'
    await payload.update({ collection: 'calendar-sources', id: source.id, data: { lastError: message }, overrideAccess: true })
    await pool.query(`INSERT INTO system_alert (source_id,kind,message) VALUES ($1,'calendar-sync',$2) ON CONFLICT (source_id,kind) DO NOTHING`, [source.id, message])
    return { source: source.id, error: message }
  }
}

const STALE_AFTER_MINUTES = 15

/**
 * Refreshes a cabin's iCal feeds when the last successful sync is older than
 * STALE_AFTER_MINUTES, so the public calendar stays current even without an
 * external scheduler. Only one request per cabin syncs at a time; the others
 * serve what is already stored.
 */
export async function syncStaleSourcesForCabin(cabinId: number): Promise<void> {
  const stale = await pool.query<{ id: number; url: string }>(
    `SELECT id,url FROM calendar_sources WHERE cabin_id=$1 AND enabled AND (last_success_at IS NULL OR last_success_at < now() - make_interval(mins => $2))`,
    [cabinId, STALE_AFTER_MINUTES],
  )
  if (!stale.rowCount) return
  const lockKey = 7_000_000 + cabinId
  const client = await pool.connect()
  try {
    const locked = await client.query<{ ok: boolean }>('SELECT pg_try_advisory_lock($1) AS ok', [lockKey])
    if (!locked.rows[0]?.ok) return
    try {
      await Promise.all(stale.rows.map((source) => syncSourceRow(source.id, cabinId, source.url)))
    } finally {
      await client.query('SELECT pg_advisory_unlock($1)', [lockKey])
    }
  } finally {
    client.release()
  }
}

async function syncSourceRow(sourceId: number, cabinId: number, rawUrl: string) {
  try {
    const url = new URL(rawUrl)
    if (url.protocol !== 'https:') throw new Error('iCal URL musí používat HTTPS')
    const response = await fetch(url, { signal: AbortSignal.timeout(8000), cache: 'no-store' })
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    const text = await response.text()
    if (text.length > 5_000_000) throw new Error('Příliš velký kalendář')
    if (!text.includes('BEGIN:VCALENDAR')) throw new Error('Adresa nevrací iCal soubor. Zkopírujte exportní odkaz, nikoli HTML kalendář.')
    await replaceImportedCalendar(sourceId, cabinId, parseCalendar(text))
    await pool.query(`UPDATE calendar_sources SET last_success_at=now(), last_error='', updated_at=now() WHERE id=$1`, [sourceId])
    await pool.query(`DELETE FROM system_alert WHERE source_id=$1 AND kind='calendar-sync'`, [sourceId])
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Neznámá chyba'
    await pool.query(`UPDATE calendar_sources SET last_error=$2, updated_at=now() WHERE id=$1`, [sourceId, message]).catch(() => {})
  }
}
