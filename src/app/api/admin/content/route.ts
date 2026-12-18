import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { requireOwner } from '@/lib/admin-auth'
import { cms } from '@/lib/payload'

const schema = z.object({
  kind: z.enum(['reviews','tips','page']),
  title: z.string().trim().min(1).max(240),
  slug: z.string().trim().min(1).max(240).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  excerpt: z.string().max(8000).optional(),
  html: z.string().max(50000).optional(),
  featuredImage: z.string().max(2048).optional(),
  meta: z.record(z.string(), z.string()).optional(),
})

export async function POST(request: NextRequest) {
  if (!await requireOwner()) return new NextResponse('Unauthorized', { status: 401 })
  const parsed = schema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: 'Vyplňte název a platnou URL adresu položky.' }, { status: 400 })
  try {
    const payload = await cms()
    const existing = await payload.find({ collection:'content', where:{ slug:{ equals:parsed.data.slug }, kind:{ equals:parsed.data.kind } }, limit:1, depth:0, overrideAccess:true })
    if (existing.totalDocs) return NextResponse.json({ error:'Tato URL adresa už v dané sekci existuje.' }, { status:409 })
    const created = await payload.create({ collection:'content', data:{ ...parsed.data, terms:[] }, overrideAccess:true })
    return NextResponse.json({ ok:true, id:created.id }, { status:201 })
  } catch {
    return NextResponse.json({ error:'Položku se nepodařilo vytvořit.' }, { status:500 })
  }
}
