import { NextRequest, NextResponse } from 'next/server'
import { cms } from '@/lib/payload'
import { syncCalendarSource } from '@/lib/sync-calendar-source'

export async function POST(request: NextRequest) {
  if (!process.env.ICAL_CRON_SECRET || request.headers.get('authorization') !== `Bearer ${process.env.ICAL_CRON_SECRET}`) return new NextResponse('Unauthorized', { status: 401 })
  const payload = await cms()
  const sources = await payload.find({ collection: 'calendar-sources', where: { enabled: { equals: true } }, limit: 100, depth: 0, overrideAccess: true })
  const results = []
  for (const source of sources.docs) results.push(await syncCalendarSource(payload, source))
  return NextResponse.json({ results })
}
