import { NextRequest, NextResponse } from 'next/server'
import { requireOwner } from '@/lib/admin-auth'
import { cms } from '@/lib/payload'

export async function DELETE(_request: NextRequest, context: { params: Promise<{ id: string }> }) {
  if (!await requireOwner()) return new NextResponse('Unauthorized', { status: 401 })
  const id = (await context.params).id
  if (!/^\d+$/.test(id)) return NextResponse.json({ error: 'Neplatný obrázek.' }, { status: 400 })
  try {
    const payload = await cms()
    const image = await payload.findByID({ collection: 'media', id, depth: 0, overrideAccess: true })
    const filename = String(image.filename || '')
    if (!filename) return NextResponse.json({ error: 'Soubor nemá platný název.' }, { status: 400 })
    const [content, cabins] = await Promise.all([
      payload.find({ collection: 'content', limit: 5000, depth: 0, overrideAccess: true }),
      payload.find({ collection: 'cabins', limit: 1000, depth: 0, overrideAccess: true }),
    ])
    const references = [...content.docs, ...cabins.docs].filter((doc) => JSON.stringify(doc).includes(filename))
    if (references.length) {
      return NextResponse.json({ error: `Fotografie se stále používá (${references.slice(0, 3).map((doc) => 'title' in doc ? doc.title : doc.name).join(', ')}). Nejdřív ji odeberte z příslušného obsahu a změnu uložte.` }, { status: 409 })
    }
    await payload.delete({ collection: 'media', id, overrideAccess: true })
    return NextResponse.json({ ok: true })
  } catch (error) {
    if (error && typeof error === 'object' && 'status' in error && error.status === 404) return NextResponse.json({ error: 'Fotografie už neexistuje.' }, { status: 404 })
    return NextResponse.json({ error: 'Fotografii se nepodařilo odstranit.' }, { status: 500 })
  }
}
