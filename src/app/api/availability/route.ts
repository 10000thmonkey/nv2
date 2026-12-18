import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { publicAvailability } from '@/lib/booking'
import { syncStaleSourcesForCabin } from '@/lib/sync-calendar-source'

export const dynamic = 'force-dynamic'

const schema = z.object({ cabin: z.coerce.number().int().positive(), from: z.iso.date(), to: z.iso.date() })

export async function GET(request: NextRequest) {
  const input = schema.safeParse(Object.fromEntries(request.nextUrl.searchParams))
  if (!input.success || input.data.to <= input.data.from) return NextResponse.json({ error: 'Neplatný rozsah' }, { status: 400 })
  // Pull fresh Airbnb/e-chalupy bookings first if the stored copy is old.
  await syncStaleSourcesForCabin(input.data.cabin).catch(() => {})
  try {
    return NextResponse.json({ unavailable: await publicAvailability(input.data.cabin, input.data.from, input.data.to) })
  } catch {
    return NextResponse.json({ error: 'Dostupnost nelze načíst' }, { status: 503 })
  }
}

