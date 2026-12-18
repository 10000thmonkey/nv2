import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { requireOwner } from '@/lib/admin-auth'
import { isAvailable } from '@/lib/booking'
import { transaction } from '@/lib/db'

const schema = z.object({ cabinId: z.coerce.number().int().positive(), arrival: z.iso.date(), departure: z.iso.date(), note: z.string().max(500).optional() })
export async function POST(request: NextRequest) {
  if (!await requireOwner()) return new NextResponse('Unauthorized', { status: 401 })
  const data = schema.safeParse(await request.json().catch(() => null))
  if (!data.success || data.data.departure <= data.data.arrival) return NextResponse.json({ error: 'Neplatný termín' }, { status: 400 })
  try {
    await transaction(async (client) => {
      await client.query('SELECT pg_advisory_xact_lock($1)', [data.data.cabinId])
      if (!await isAvailable(client, data.data.cabinId, data.data.arrival, data.data.departure)) throw new Error('Termín je již obsazený')
      await client.query('INSERT INTO manual_block (cabin_id,arrival,departure,note) VALUES ($1,$2,$3,$4)', [data.data.cabinId, data.data.arrival, data.data.departure, data.data.note || null])
    })
    return NextResponse.json({ ok: true })
  } catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : 'Blokaci nelze uložit' }, { status: 409 }) }
}
