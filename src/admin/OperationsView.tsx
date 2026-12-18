import type { AdminViewServerProps } from 'payload'
import { pool } from '@/lib/db'
import OperationsClient from './OperationsClient'
import type { OperationsData } from './types'

export default async function OperationsView({ initPageResult }: AdminViewServerProps) {
  const req = initPageResult.req
  if ((req.user as { role?: string } | null)?.role !== 'owner') {
    return <div className="nv-ops-error">K provozní správě nemáte přístup.</div>
  }
  try {
    const [cabins, sources, bookings, blocks, events, conflicts] = await Promise.all([
      req.payload.find({ collection: 'cabins', limit: 100, depth: 0, overrideAccess: true }),
      req.payload.find({ collection: 'calendar-sources', limit: 100, depth: 0, overrideAccess: true }),
      pool.query(`SELECT id::text,cabin_id,arrival::text,departure::text,guest_name,guest_email,guest_phone,adults,children,status,source,amount_czk,admin_note,created_at::text,hold_expires_at::text FROM booking ORDER BY arrival DESC,created_at DESC`),
      pool.query(`SELECT id,cabin_id,arrival::text,departure::text,note FROM manual_block ORDER BY arrival DESC`),
      pool.query(`SELECT id,cabin_id,source_id,arrival::text,departure::text,summary FROM imported_calendar_event ORDER BY arrival DESC`),
      pool.query(`SELECT id,cabin_id,booking_id::text,arrival::text,departure::text FROM booking_conflict WHERE resolved_at IS NULL ORDER BY created_at DESC`),
    ])
    const data: OperationsData = {
      cabins: cabins.docs.map((cabin) => ({ id: Number(cabin.id), name: cabin.name, slug: cabin.slug, capacity: Number(cabin.capacity) })),
      sources: sources.docs.map((source) => ({ id: Number(source.id), cabinId: Number(typeof source.cabin === 'object' && source.cabin !== null ? source.cabin.id : source.cabin), name: source.name, source: source.source, enabled: Boolean(source.enabled), lastSuccessAt: source.lastSuccessAt || null, lastError: source.lastError || '' })),
      bookings: bookings.rows,
      blocks: blocks.rows,
      events: events.rows,
      conflicts: conflicts.rows,
    }
    return <OperationsClient data={data} />
  } catch (error) {
    req.payload.logger.error(error)
    return <div className="nv-ops-error"><h1>Kalendář není dostupný</h1><p>Nelze načíst provozní databázi. Zkontrolujte PostgreSQL a obnovte stránku.</p></div>
  }
}
