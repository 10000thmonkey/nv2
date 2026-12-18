import { NextRequest, NextResponse } from 'next/server'
import { readdir, stat } from 'node:fs/promises'
import path from 'node:path'
import sharp from 'sharp'
import { requireOwner } from '@/lib/admin-auth'
import { cms } from '@/lib/payload'

export const runtime = 'nodejs'

const mediaRoot = path.resolve(process.cwd(), 'public/media')
const extensions = new Set(['.jpg', '.jpeg', '.png', '.webp', '.avif', '.gif'])

async function walk(directory: string, relative = ''): Promise<Array<{ filename: string; size: number }>> {
  const entries = await readdir(directory, { withFileTypes: true })
  const files = await Promise.all(entries.map(async (entry) => {
    const child = path.join(directory, entry.name)
    const rel = path.posix.join(relative, entry.name)
    if (entry.isDirectory()) return walk(child, rel)
    if (!entry.isFile() || !extensions.has(path.extname(entry.name).toLowerCase())) return []
    const info = await stat(child)
    return [{ filename: rel, size: info.size }]
  }))
  return files.flat()
}

export async function GET() {
  if (!await requireOwner()) return new NextResponse('Unauthorized', { status: 401 })
  try {
    const [files, uploaded] = await Promise.all([
      walk(mediaRoot),
      (await cms()).find({ collection: 'media', limit: 2000, depth: 0, overrideAccess: true }),
    ])
    const uploadedByName = new Map(uploaded.docs.map((doc) => [String(doc.filename), doc]))
    const images = files.map((file) => {
      const managedDoc = file.filename.startsWith('uploads/') ? uploadedByName.get(path.posix.basename(file.filename)) : undefined
      return { ...file, url: `/media/${file.filename.split('/').map(encodeURIComponent).join('/')}`, id: managedDoc ? String(managedDoc.id) : null, alt: managedDoc?.alt || '' }
    }).sort((a, b) => a.filename.localeCompare(b.filename, 'cs'))
    return NextResponse.json({ images })
  } catch {
    return NextResponse.json({ error: 'Knihovnu fotografií se nepodařilo načíst.' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  if (!await requireOwner()) return new NextResponse('Unauthorized', { status: 401 })
  try {
    const form = await request.formData()
    const files = form.getAll('files').filter((value): value is File => typeof value === 'object' && value !== null && 'arrayBuffer' in value && 'name' in value)
    if (!files.length || files.length > 20) return NextResponse.json({ error: 'Vyberte 1 až 20 fotografií.' }, { status: 400 })
    const totalBytes = files.reduce((sum, file) => sum + file.size, 0)
    if (files.some((file) => file.size <= 0 || file.size > 20 * 1024 * 1024) || totalBytes > 60 * 1024 * 1024) {
      return NextResponse.json({ error: 'Jedna fotografie může mít nejvýše 20 MB, celkem nejvýše 60 MB.' }, { status: 413 })
    }
    const payload = await cms()
    const validated: Array<{ file: File; data: Buffer; format: string }> = []
    for (const file of files) {
      const data = Buffer.from(await file.arrayBuffer())
      const metadata = await sharp(data, { limitInputPixels: 40_000_000 }).metadata()
      if (!metadata.format || !['jpeg', 'png', 'webp', 'avif', 'gif'].includes(metadata.format)) {
        return NextResponse.json({ error: `Soubor „${file.name}“ není podporovaný obrázek.` }, { status: 415 })
      }
      validated.push({ file, data, format: metadata.format })
    }
    const uploaded = []
    for (const { file, data, format } of validated) {
      const doc = await payload.create({
        collection: 'media',
        data: { alt: path.basename(file.name, path.extname(file.name)).slice(0, 240) || 'Fotografie' },
        file: { data, mimetype: file.type || `image/${format}`, name: path.basename(file.name), size: data.length },
        overrideAccess: true,
      })
      uploaded.push({ filename: `uploads/${doc.filename}`, size: doc.filesize || data.length, url: `/media/uploads/${encodeURIComponent(String(doc.filename))}`, id: String(doc.id), alt: doc.alt || '' })
    }
    return NextResponse.json({ images: uploaded }, { status: 201 })
  } catch (error) {
    console.error('Admin image upload failed', error)
    return NextResponse.json({ error: 'Nahrání fotografií se nepodařilo. Zkontrolujte jejich formát a volné místo na serveru.' }, { status: 500 })
  }
}
