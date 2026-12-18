import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { publicAvailability } from '@/lib/booking'

const schema = z.object({ cabin: z.coerce.number().int().positive(), from: z.iso.date(), to: z.iso.date() })

export async function GET(request: NextRequest) {
  const input = schema.safeParse(Object.fromEntries(request.nextUrl.searchParams))
  if (!input.success || input.data.to <= input.data.from) return NextResponse.json({ error: 'Neplatný rozsah' }, { status: 400 })
  try {
    return NextResponse.json({ unavailable: await publicAvailability(input.data.cabin, input.data.from, input.data.to) })
  } catch {
    return NextResponse.json({ error: 'Dostupnost nelze načíst' }, { status: 503 })
  }
}

