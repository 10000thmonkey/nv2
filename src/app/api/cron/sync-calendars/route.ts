import { NextRequest, NextResponse } from 'next/server'
import { isAuthorizedCron } from '@/lib/cron-auth'
import { cms } from '@/lib/payload'
import { syncCalendarSource } from '@/lib/sync-calendar-source'

export const maxDuration = 300

export async function POST(request: NextRequest) {
  if (!isAuthorizedCron(request)) return new NextResponse('Unauthorized', { status: 401 })
  const payload = await cms()
  const sources = await payload.find({ collection: 'calendar-sources', where: { enabled: { equals: true } }, limit: 100, depth: 0, overrideAccess: true })
  const results = []
  for (const source of sources.docs) results.push(await syncCalendarSource(payload, source))
  return NextResponse.json({ results })
}

// Vercel Cron calls the same job with GET.
export const GET = POST
