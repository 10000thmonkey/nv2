import { NextRequest, NextResponse } from 'next/server'
import { pool } from '@/lib/db'

export async function GET(_request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params
  if (!/^[a-f\d-]{36}$/i.test(id)) return NextResponse.json({ error: 'Neplatná rezervace' }, { status: 400 })
  const result = await pool.query('SELECT status FROM booking WHERE id=$1', [id])
  if (!result.rowCount) return NextResponse.json({ error: 'Rezervace nenalezena' }, { status: 404 })
  return NextResponse.json({ status: result.rows[0].status })
}
