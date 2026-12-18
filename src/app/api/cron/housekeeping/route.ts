import { NextRequest, NextResponse } from 'next/server'
import { isAuthorizedCron } from '@/lib/cron-auth'
import { pool } from '@/lib/db'
import { deliverNotice, deliverSystemAlert } from '@/lib/mail'

export const maxDuration = 300

export async function POST(request: NextRequest) {
  if (!isAuthorizedCron(request)) return new NextResponse('Unauthorized', { status: 401 })
  const expired = await pool.query(`UPDATE booking SET status='expired',updated_at=now() WHERE status='held' AND hold_expires_at < now() RETURNING id`)
  const notices = await pool.query(`SELECT n.id,n.kind,n.payload,b.guest_name,b.guest_email,b.arrival::text,b.departure::text,b.cabin_id FROM booking_notice n LEFT JOIN booking b ON b.id=n.booking_id WHERE n.delivered_at IS NULL ORDER BY n.created_at LIMIT 100`)
  let delivered = 0
  for (const notice of notices.rows) {
    try {
      await deliverNotice(notice)
      await pool.query('UPDATE booking_notice SET delivered_at=now() WHERE id=$1', [notice.id])
      delivered++
    } catch { /* leave queued for retry */ }
  }
  const alerts = await pool.query(`SELECT id,source_id,message FROM system_alert WHERE delivered_at IS NULL LIMIT 50`)
  for (const alert of alerts.rows) {
    try {
      await deliverSystemAlert(alert.source_id, alert.message)
      await pool.query('UPDATE system_alert SET delivered_at=now() WHERE id=$1', [alert.id])
    } catch { /* retry later */ }
  }
  return NextResponse.json({ expired: expired.rowCount, delivered, pending: (notices.rowCount || 0) - delivered, alerts: alerts.rowCount })
}

// Vercel Cron calls the same job with GET.
export const GET = POST
