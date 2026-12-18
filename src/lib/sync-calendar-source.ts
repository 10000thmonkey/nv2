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
