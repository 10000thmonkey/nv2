import { NextResponse } from 'next/server'
import { requireOwner } from '@/lib/admin-auth'
import { pool } from '@/lib/db'

export async function POST(_request: Request, context: { params: Promise<{ id: string }> }) {
  if (!await requireOwner()) return new NextResponse('Unauthorized', { status: 401 })
  const { id } = await context.params
  if (!/^[a-f\d-]{36}$/i.test(id)) return NextResponse.json({ error: 'Neplatná rezervace.' }, { status: 400 })
  const result = await pool.query(`UPDATE booking SET status='cancelled',updated_at=now()
    WHERE id=$1 AND source IN ('manual','echalupy') AND status='confirmed' RETURNING id`, [id])
  if (!result.rowCount) return NextResponse.json({ error: 'Rezervaci nelze zrušit.' }, { status: 409 })
  return NextResponse.json({ ok: true })
}
