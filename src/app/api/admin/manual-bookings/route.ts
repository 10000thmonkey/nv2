import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { requireOwner } from '@/lib/admin-auth'
import { isAvailable } from '@/lib/booking'
import { transaction } from '@/lib/db'
import { cms } from '@/lib/payload'

const schema = z.object({
  cabinId: z.number().int().positive(),
  arrival: z.iso.date(),
  departure: z.iso.date(),
  guestName: z.string().trim().min(1).max(200),
  guestEmail: z.union([z.email(), z.literal('')]).optional(),
  guestPhone: z.string().trim().max(80).optional(),
  adults: z.number().int().min(1),
  children: z.number().int().min(0),
  source: z.enum(['manual', 'echalupy']),
  amountCzk: z.number().int().min(0).optional(),
  note: z.string().trim().max(2000).optional(),
})

export async function POST(request: NextRequest) {
  if (!await requireOwner()) return new NextResponse('Unauthorized', { status: 401 })
  const parsed = schema.safeParse(await request.json().catch(() => null))
  if (!parsed.success || parsed.data.departure <= parsed.data.arrival) return NextResponse.json({ error: 'Zkontrolujte údaje a termín rezervace.' }, { status: 400 })
  const data = parsed.data
  try {
    const cabin = await (await cms()).findByID({ collection: 'cabins', id: data.cabinId, overrideAccess: true })
    if (data.adults + data.children > Number(cabin.capacity)) return NextResponse.json({ error: 'Počet hostů přesahuje kapacitu chalupy.' }, { status: 400 })
    const id = crypto.randomUUID()
    await transaction(async (client) => {
      await client.query('SELECT pg_advisory_xact_lock($1)', [data.cabinId])
      if (!await isAvailable(client, data.cabinId, data.arrival, data.departure)) throw new Error('Termín je již obsazený.')
      await client.query(`INSERT INTO booking (id,cabin_id,arrival,departure,guest_name,guest_email,guest_phone,admin_note,adults,children,status,source,amount_czk,price_snapshot,terms_version)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'confirmed',$11,$12,$13,'manual')`,
        [id, data.cabinId, data.arrival, data.departure, data.guestName, data.guestEmail || null, data.guestPhone || null, data.note || null, data.adults, data.children, data.source, data.amountCzk || 0, JSON.stringify({ manuallyAgreedCzk: data.amountCzk || 0 })])
    })
    return NextResponse.json({ ok: true, id }, { status: 201 })
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Rezervaci nelze uložit.' }, { status: 409 })
  }
}
