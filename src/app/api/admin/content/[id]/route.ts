import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { requireOwner } from '@/lib/admin-auth'
import { cms } from '@/lib/payload'

const schema = z.object({
  title: z.string().trim().min(1).max(240),
  slug: z.string().trim().min(1).max(240).optional(),
  excerpt: z.string().max(8000).optional(),
  html: z.string().max(50000).optional(),
  featuredImage: z.string().max(2048).optional(),
  meta: z.record(z.string(), z.string()).optional(),
})

export async function PATCH(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  if (!await requireOwner()) return new NextResponse('Unauthorized', { status: 401 })
  const parsed = schema.safeParse(await request.json().catch(() => null))
  const id = Number((await context.params).id)
  if (!parsed.success || !Number.isSafeInteger(id) || id <= 0) return NextResponse.json({ error: 'Zkontrolujte vyplněné údaje.' }, { status: 400 })
  try {
    await (await cms()).update({ collection: 'content', id, data: parsed.data, overrideAccess: true })
    return NextResponse.json({ ok: true })
  } catch {
    return NextResponse.json({ error: 'Obsah se nepodařilo uložit.' }, { status: 500 })
  }
}
