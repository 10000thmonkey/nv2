import { NextResponse } from 'next/server'
import { z } from 'zod'
import { requireOwner } from '@/lib/admin-auth'
import { cms } from '@/lib/payload'
import { syncCalendarSource } from '@/lib/sync-calendar-source'

const schema = z.object({
  cabinId: z.number().int().positive(),
  name: z.string().trim().min(1).max(120),
  source: z.enum(['airbnb', 'booking', 'echalupy']),
  url: z.url().max(2048),
})

export async function POST(request: Request) {
  if (!await requireOwner()) return new NextResponse('Unauthorized', { status: 401 })
  const parsed = schema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: 'Vyplňte chalupu, portál, název a platnou adresu iCal.' }, { status: 400 })
  const { cabinId, name, source, url } = parsed.data
  const address = new URL(url)
  const host = address.hostname.toLowerCase()
  const allowedDomains = source === 'airbnb' ? ['airbnb.com', 'airbnb.cz'] : source === 'booking' ? ['booking.com'] : ['e-chalupy.cz']
  const officialHost = allowedDomains.some((domain) => host === domain || host.endsWith(`.${domain}`))
  if (address.protocol !== 'https:' || address.username || address.password || address.port || !officialHost) {
    return NextResponse.json({ error: `Použijte HTTPS adresu iCal přímo z ${source === 'airbnb' ? 'Airbnb' : source === 'booking' ? 'Booking.com' : 'e‑chalup'}.` }, { status: 400 })
  }
  const payload = await cms()
  const cabin = await payload.findByID({ collection: 'cabins', id: cabinId, depth: 0, overrideAccess: true }).catch(() => null)
  if (!cabin) return NextResponse.json({ error: 'Chalupa neexistuje.' }, { status: 400 })
  const existing = await payload.find({ collection: 'calendar-sources', where: { url: { equals: address.href } }, limit: 1, depth: 0, overrideAccess: true })
  if (existing.totalDocs) return NextResponse.json({ error: 'Tento iCal zdroj už je přidaný.' }, { status: 409 })
  try {
    const created = await payload.create({ collection: 'calendar-sources', data: { name, source, url: address.href, cabin: cabinId, enabled: true }, overrideAccess: true })
    const sync = await syncCalendarSource(payload, created)
    return NextResponse.json({ ok: true, id: created.id, sync }, { status: 201 })
  } catch {
    return NextResponse.json({ error: 'Zdroj se nepodařilo uložit.' }, { status: 500 })
  }
}
