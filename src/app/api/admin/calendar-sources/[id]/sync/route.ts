import { NextResponse } from 'next/server'
import { requireOwner } from '@/lib/admin-auth'
import { cms } from '@/lib/payload'
import { syncCalendarSource } from '@/lib/sync-calendar-source'

export async function POST(_request: Request, context: { params: Promise<{ id: string }> }) {
  if (!await requireOwner()) return new NextResponse('Unauthorized', { status: 401 })
  const { id } = await context.params
  const sourceId = Number(id)
  if (!Number.isSafeInteger(sourceId) || sourceId <= 0) return NextResponse.json({ error: 'Neplatný zdroj.' }, { status: 400 })
  const payload = await cms()
  const source = await payload.findByID({ collection: 'calendar-sources', id: sourceId, depth: 0, overrideAccess: true }).catch(() => null)
  if (!source) return NextResponse.json({ error: 'Zdroj neexistuje.' }, { status: 404 })
  if (!source.enabled) return NextResponse.json({ error: 'Zdroj je vypnutý.' }, { status: 409 })
  const result = await syncCalendarSource(payload, source)
  return NextResponse.json(result, { status: 'error' in result ? 502 : 200 })
}
