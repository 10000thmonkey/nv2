import { NextResponse } from 'next/server'
import { requireOwner } from '@/lib/admin-auth'
import { pool } from '@/lib/db'

export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  if (!await requireOwner()) return new NextResponse('Unauthorized', { status: 401 })
  const { id } = await context.params
  if (!/^\d+$/.test(id)) return NextResponse.json({ error: 'Neplatná blokace.' }, { status: 400 })
  const result = await pool.query('DELETE FROM manual_block WHERE id=$1 RETURNING id', [id])
  if (!result.rowCount) return NextResponse.json({ error: 'Blokace neexistuje.' }, { status: 404 })
  return NextResponse.json({ ok: true })
}
