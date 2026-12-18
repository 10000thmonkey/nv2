import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { cms } from '@/lib/payload'
import { quote } from '@/lib/booking'

const schema = z.object({ cabin: z.coerce.number().int().positive(), arrival: z.iso.date(), departure: z.iso.date(), guests: z.coerce.number().int().positive() })

export async function GET(request: NextRequest) {
  const input = schema.safeParse(Object.fromEntries(request.nextUrl.searchParams))
  if (!input.success) return NextResponse.json({ error: 'Neplatné údaje' }, { status: 400 })
  try {
    const cabin = await (await cms()).findByID({ collection: 'cabins', id: input.data.cabin })
    return NextResponse.json(quote({ id: Number(cabin.id), capacity: Number(cabin.capacity), nightPriceCzk: Number(cabin.nightPriceCzk), cleaningFeeCzk: Number(cabin.cleaningFeeCzk), minimumNights: Number(cabin.minimumNights), onlineBookingEnabled: Boolean(cabin.onlineBookingEnabled) }, input.data.arrival, input.data.departure, input.data.guests))
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Cena není dostupná' }, { status: 400 })
  }
}

