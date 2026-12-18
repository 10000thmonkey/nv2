import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { requireOwner } from '@/lib/admin-auth'
import { cms } from '@/lib/payload'

const schema = z.object({
  name: z.string().trim().min(1).max(180),
  location: z.string().max(240).optional(),
  capacity: z.number().int().min(1).max(100),
  bedrooms: z.number().int().min(0).max(50),
  description: z.string().max(8000).optional(),
  nightPriceCzk: z.number().int().min(0),
  cleaningFeeCzk: z.number().int().min(0),
  minimumNights: z.number().int().min(1).max(365),
  meteredChargesNote: z.string().max(2000).optional(),
})

export async function PATCH(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  if (!await requireOwner()) return new NextResponse('Unauthorized', { status: 401 })
  const parsed = schema.safeParse(await request.json().catch(() => null))
  const id = Number((await context.params).id)
  if (!parsed.success || !Number.isSafeInteger(id) || id <= 0) return NextResponse.json({ error: 'Zkontrolujte vyplněné údaje.' }, { status: 400 })
  try {
    await (await cms()).update({ collection: 'cabins', id, data: parsed.data, overrideAccess: true })
    return NextResponse.json({ ok: true })
  } catch {
    return NextResponse.json({ error: 'Údaje o chalupě se nepodařilo uložit.' }, { status: 500 })
  }
}
