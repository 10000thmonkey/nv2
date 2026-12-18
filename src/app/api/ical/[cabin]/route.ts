import { NextRequest, NextResponse } from 'next/server'
import { exportCalendar } from '@/lib/ical'
import { cms } from '@/lib/payload'

export async function GET(request: NextRequest, context: { params: Promise<{ cabin: string }> }) {
  const { cabin } = await context.params
  const secret = request.nextUrl.searchParams.get('key')
  if (!process.env.ICAL_EXPORT_SECRET || secret !== process.env.ICAL_EXPORT_SECRET) return new NextResponse('Not found', { status: 404 })
  const matches = await (await cms()).find({ collection: 'cabins', where: { slug: { equals: cabin } }, limit: 1 })
  if (!matches.docs[0]) return new NextResponse('Not found', { status: 404 })
  return new NextResponse(await exportCalendar(Number(matches.docs[0].id)), { headers: { 'Content-Type': 'text/calendar; charset=utf-8', 'Cache-Control': 'no-store' } })
}
