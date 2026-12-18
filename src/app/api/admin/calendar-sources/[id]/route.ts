import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { requireOwner } from '@/lib/admin-auth'
import { cms } from '@/lib/payload'
import { pool } from '@/lib/db'

const schema = z.object({ name: z.string().trim().min(1).max(120), enabled: z.boolean(), url: z.url().max(2048).optional() })

export async function PATCH(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  if (!await requireOwner()) return new NextResponse('Unauthorized', { status: 401 })
  const parsed = schema.safeParse(await request.json().catch(() => null))
  const id = Number((await context.params).id)
  if (!parsed.success || !Number.isSafeInteger(id) || id <= 0) return NextResponse.json({ error: 'Zkontrolujte údaje zdroje.' }, { status: 400 })
  try {
    const payload = await cms()
    const existing = await payload.findByID({ collection: 'calendar-sources', id, depth: 0, overrideAccess: true }).catch(() => null)
    if (!existing) return NextResponse.json({ error: 'Zdroj kalendáře neexistuje.' }, { status: 404 })
    if (parsed.data.url) {
      const address = new URL(parsed.data.url)
      const host = address.hostname.toLowerCase()
      const domains = existing.source === 'airbnb' ? ['airbnb.com','airbnb.cz'] : existing.source === 'booking' ? ['booking.com'] : ['e-chalupy.cz']
      if (address.protocol !== 'https:' || address.username || address.password || address.port || !domains.some((domain) => host === domain || host.endsWith(`.${domain}`))) return NextResponse.json({ error: 'Použijte HTTPS iCal adresu zvoleného portálu.' }, { status: 400 })
      const duplicate = await payload.find({ collection:'calendar-sources', where:{ url:{ equals:address.href }, id:{ not_equals:id } }, limit:1, depth:0, overrideAccess:true })
      if (duplicate.totalDocs) return NextResponse.json({ error:'Tato iCal adresa už je přidaná.' }, { status:409 })
      parsed.data.url = address.href
    }
    await payload.update({ collection: 'calendar-sources', id, data: parsed.data, overrideAccess: true })
    return NextResponse.json({ ok: true })
  } catch {
    return NextResponse.json({ error: 'Zdroj kalendáře se nepodařilo upravit.' }, { status: 500 })
  }
}

export async function DELETE(_request: NextRequest, context: { params: Promise<{ id: string }> }) {
  if (!await requireOwner()) return new NextResponse('Unauthorized', { status: 401 })
  const id = Number((await context.params).id)
  if (!Number.isSafeInteger(id) || id <= 0) return NextResponse.json({ error: 'Neplatný zdroj.' }, { status: 400 })
  try {
    await pool.query('DELETE FROM booking_conflict WHERE source_id=$1', [id])
    await pool.query('DELETE FROM imported_calendar_event WHERE source_id=$1', [id])
    await pool.query("DELETE FROM system_alert WHERE source_id=$1", [id])
    await (await cms()).delete({ collection: 'calendar-sources', id, overrideAccess: true })
    return NextResponse.json({ ok: true })
  } catch {
    return NextResponse.json({ error: 'Zdroj kalendáře se nepodařilo odstranit.' }, { status: 500 })
  }
}
