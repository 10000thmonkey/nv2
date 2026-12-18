import ICAL from 'ical.js'
import type pg from 'pg'
import { transaction, pool } from './db'

export type CalendarEvent = { uid: string; arrival: string; departure: string; summary: string }

export function parseCalendar(text: string): CalendarEvent[] {
  const component = new ICAL.Component(ICAL.parse(text))
  const result: CalendarEvent[] = []
  for (const vevent of component.getAllSubcomponents('vevent')) {
    const event = new ICAL.Event(vevent)
    if (vevent.getFirstPropertyValue('status') === 'CANCELLED') continue
    const arrival = event.startDate?.toString().slice(0, 10)
    const departure = event.endDate?.toString().slice(0, 10)
    if (!event.uid || !arrival || !departure || departure <= arrival) continue
    result.push({ uid: event.uid, arrival, departure, summary: event.summary || 'Obsazeno' })
  }
  return result
}

export async function replaceImportedCalendar(sourceId: number, cabinId: number, events: CalendarEvent[]): Promise<number> {
  return transaction(async (client: pg.PoolClient) => {
    await client.query('SELECT pg_advisory_xact_lock($1)', [cabinId])
    const seen = new Set<string>()
    for (const event of events) {
      if (seen.has(event.uid)) continue
      seen.add(event.uid)
      await client.query(`INSERT INTO imported_calendar_event (source_id,cabin_id,event_uid,arrival,departure,summary,last_seen_at) VALUES ($1,$2,$3,$4,$5,$6,now()) ON CONFLICT (source_id,event_uid) DO UPDATE SET arrival=$4,departure=$5,summary=$6,last_seen_at=now()`, [sourceId, cabinId, event.uid, event.arrival, event.departure, event.summary])
    }
    await client.query(`DELETE FROM imported_calendar_event WHERE source_id=$1 AND NOT (event_uid = ANY($2::text[]))`, [sourceId, [...seen]])
    const conflicts = await client.query(`SELECT b.id,b.arrival,b.departure,e.event_uid FROM booking b JOIN imported_calendar_event e ON e.cabin_id=b.cabin_id AND daterange(e.arrival,e.departure,'[)') && daterange(b.arrival,b.departure,'[)') WHERE e.source_id=$1 AND b.status='confirmed'`, [sourceId])
    for (const row of conflicts.rows) {
      await client.query(`INSERT INTO booking_conflict (cabin_id,booking_id,source_id,external_uid,arrival,departure) VALUES ($1,$2,$3,$4,$5,$6) ON CONFLICT DO NOTHING`, [cabinId, row.id, sourceId, row.event_uid, row.arrival, row.departure])
      await client.query(`INSERT INTO booking_notice (booking_id,kind,payload) VALUES ($1,'calendar-conflict',$2) ON CONFLICT DO NOTHING`, [row.id, JSON.stringify({ sourceId, uid: row.event_uid })])
    }
    return conflicts.rowCount || 0
  })
}

function icsEscape(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;')
}

export async function exportCalendar(cabinId: number): Promise<string> {
  const bookings = await pool.query(`SELECT id::text,arrival::text,departure::text FROM booking WHERE cabin_id=$1 AND status IN ('held','confirmed')`, [cabinId])
  const blocks = await pool.query(`SELECT id,arrival::text,departure::text FROM manual_block WHERE cabin_id=$1`, [cabinId])
  const events = [
    ...bookings.rows.map((r) => ({ ...r, uid: `booking-${r.id}@navalachy.cz` })),
    ...blocks.rows.map((r) => ({ ...r, uid: `block-${r.id}@navalachy.cz` })),
  ]
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//NaValachy//Booking//CS', 'CALSCALE:GREGORIAN']
  for (const event of events) {
    lines.push('BEGIN:VEVENT', `UID:${icsEscape(event.uid)}`, `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')}`, `DTSTART;VALUE=DATE:${event.arrival.replaceAll('-', '')}`, `DTEND;VALUE=DATE:${event.departure.replaceAll('-', '')}`, 'SUMMARY:Obsazeno', 'END:VEVENT')
  }
  return [...lines, 'END:VCALENDAR', ''].join('\r\n')
}
