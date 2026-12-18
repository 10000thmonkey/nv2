import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { getContent } from '@/lib/content'
import { sendInquiry } from '@/lib/mail'

const schema = z.object({
  slug: z.string().min(1).max(200),
  name: z.string().trim().min(2).max(120),
  email: z.email().max(200),
  dates: z.string().trim().min(3).max(120),
  guests: z.coerce.number().int().min(1).max(50).optional(),
  message: z.string().trim().max(5000).optional(),
  // Honeypot: hidden from people, bots tend to fill it in.
  website: z.string().max(0).optional(),
})

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null)
  const input = schema.safeParse(body)
  if (!input.success) {
    if (body && typeof body === 'object' && 'website' in body && body.website) return NextResponse.json({ ok: true })
    return NextResponse.json({ error: 'Zkontrolujte prosím vyplněné údaje.' }, { status: 400 })
  }
  const cabin = (await getContent('accomodation', input.data.slug))[0]
  if (!cabin) return NextResponse.json({ error: 'Ubytování nebylo nalezeno.' }, { status: 404 })
  const site = process.env.NEXT_PUBLIC_SITE_URL || request.nextUrl.origin
  try {
    await sendInquiry({ ...input.data, cabin: cabin.title, url: `${site}/ubytovani/${cabin.slug}/` })
    return NextResponse.json({ ok: true })
  } catch (error) {
    console.error('Inquiry email failed', error)
    return NextResponse.json({ error: 'Poptávku se nepodařilo odeslat. Zkuste to prosím později, nebo nám napište e-mail.' }, { status: 500 })
  }
}
