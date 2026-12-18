import { headers } from 'next/headers'
import { cms } from '@/lib/payload'
import { pool } from '@/lib/db'
import OperationsClient from '@/admin/OperationsClient'
import type { OperationsData } from '@/admin/types'
import AdminWorkspace from './workspace'
import AdminLogin from './login'

export const dynamic = 'force-dynamic'

export default async function AdminPage() {
  const payload = await cms()
  const auth = await payload.auth({ headers: await headers() })
  const user = auth.user as ({ email?: string; role?: string } | null)
  if (!user || user.role !== 'owner') return <AdminLogin />

  try {
    const [cabins, sources, content, bookings, blocks, events, conflicts, transactions] = await Promise.all([
      payload.find({ collection: 'cabins', limit: 100, depth: 0, overrideAccess: true }),
      payload.find({ collection: 'calendar-sources', limit: 100, depth: 0, overrideAccess: true }),
      payload.find({ collection: 'content', limit: 500, depth: 0, overrideAccess: true }),
      pool.query(`SELECT id::text,cabin_id,arrival::text,departure::text,guest_name,guest_email,guest_phone,adults,children,status,source,amount_czk,admin_note,created_at::text,hold_expires_at::text FROM booking ORDER BY arrival,created_at DESC`),
      pool.query(`SELECT id,cabin_id,arrival::text,departure::text,note FROM manual_block ORDER BY arrival`),
      pool.query(`SELECT id,cabin_id,source_id,arrival::text,departure::text,summary FROM imported_calendar_event ORDER BY arrival`),
      pool.query(`SELECT id,cabin_id,booking_id::text,arrival::text,departure::text FROM booking_conflict WHERE resolved_at IS NULL ORDER BY created_at DESC`),
      pool.query(`SELECT b.id::text,b.cabin_id,b.guest_name,b.guest_email,b.arrival::text,b.departure::text,b.status,b.amount_czk,b.source,b.created_at::text,b.stripe_payment_intent_id,COALESCE(SUM(r.amount_czk),0)::int AS refunded_czk,MAX(r.created_at)::text AS refunded_at FROM booking b LEFT JOIN booking_refund r ON r.booking_id=b.id WHERE b.stripe_payment_intent_id IS NOT NULL OR r.id IS NOT NULL GROUP BY b.id ORDER BY b.created_at DESC`),
    ])
    const ops: OperationsData = {
      cabins: cabins.docs.map((c) => ({ id: Number(c.id), name: c.name, slug: c.slug, capacity: Number(c.capacity) })),
      sources: sources.docs.map((s) => ({ id: Number(s.id), cabinId: Number(typeof s.cabin === 'object' && s.cabin ? s.cabin.id : s.cabin), name: s.name, source: s.source, enabled: Boolean(s.enabled), lastSuccessAt: s.lastSuccessAt || null, lastError: s.lastError || '', url: s.url || '' })),
      bookings: bookings.rows, blocks: blocks.rows, events: events.rows, conflicts: conflicts.rows,
    }
    const contentRows = content.docs.map((item) => ({ id: Number(item.id), legacyId: Number(item.legacyId || 0), kind: item.kind, title: item.title, slug: item.slug, excerpt: item.excerpt || '', html: item.html || '', featuredImage: item.featuredImage || '', meta: (item.meta || {}) as Record<string, string> }))
    const cabinRows = cabins.docs.map((c) => ({ id: Number(c.id), name: c.name, slug: c.slug, location: c.location || '', capacity: Number(c.capacity), bedrooms: Number(c.bedrooms), description: c.description || '', nightPriceCzk: Number(c.nightPriceCzk), cleaningFeeCzk: Number(c.cleaningFeeCzk), minimumNights: Number(c.minimumNights), meteredChargesNote: c.meteredChargesNote || '', onlineBookingEnabled: Boolean(c.onlineBookingEnabled) }))
    return <AdminWorkspace email={user.email || ''} ops={ops} content={contentRows} cabins={cabinRows} transactions={transactions.rows} />
  } catch (error) {
    payload.logger.error(error)
    return <main className="admin-error"><h1>Administraci se nepodařilo načíst</h1><p>Zkontrolujte dostupnost PostgreSQL a obnovte stránku.</p></main>
  }
}
