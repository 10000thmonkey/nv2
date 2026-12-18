import { NextRequest, NextResponse } from 'next/server'
import { readdir, stat } from 'node:fs/promises'
import path from 'node:path'
import sharp from 'sharp'
import { list } from '@vercel/blob'
import { requireOwner } from '@/lib/admin-auth'
import { blobToken, LEGACY_MEDIA_PREFIX } from '@/lib/blob'
import { cms } from '@/lib/payload'

export const runtime = 'nodejs'

const mediaRoot = path.resolve(process.cwd(), 'public/media')
const extensions = new Set(['.jpg', '.jpeg', '.png', '.webp', '.avif', '.gif'])
// Vercel rejects request bodies over 4.5 MB; leave room for the multipart envelope.
// The gallery manager shrinks bigger photos in the browser and sends them one at a time.
const MAX_REQUEST_BYTES = 4.3 * 1024 * 1024
const isImage = (name: string) => extensions.has(path.extname(name).toLowerCase())

async function walk(directory: string, relative = ''): Promise<Array<{ filename: string; size: number }>> {
  const entries = await readdir(directory, { withFileTypes: true })
  const files = await Promise.all(entries.map(async (entry) => {
    const child = path.join(directory, entry.name)
    const rel = path.posix.join(relative, entry.name)
    if (entry.isDirectory()) return walk(child, rel)
    if (!entry.isFile() || !isImage(entry.name)) return []
    const info = await stat(child)
    return [{ filename: rel, size: info.size }]
  }))
  return files.flat()
}

/** Images migrated from the old site: Blob store on Vercel, public/media locally. Payload uploads are excluded. */
async function legacyFiles(): Promise<Array<{ filename: string; size: number }>> {
  const token = blobToken()
  if (!token) return (await walk(mediaRoot)).filter((file) => !file.filename.startsWith('uploads/'))
  const files: Array<{ filename: string; size: number }> = []
  let cursor: string | undefined
  do {
    const page = await list({ token, prefix: LEGACY_MEDIA_PREFIX, limit: 1000, cursor })
    for (const blob of page.blobs) {
      const filename = blob.pathname.slice(LEGACY_MEDIA_PREFIX.length)
      if (filename && !filename.startsWith('uploads/') && isImage(filename)) files.push({ filename, size: blob.size })
    }
    cursor = page.hasMore ? page.cursor : undefined
  } while (cursor)
  return files
}

const mediaUrl = (filename: string) => `/media/${filename.split('/').map(encodeURIComponent).join('/')}`

export async function GET() {
  if (!await requireOwner()) return new NextResponse('Unauthorized', { status: 401 })
  try {
    const [files, uploaded] = await Promise.all([
      legacyFiles(),
      (await cms()).find({ collection: 'media', limit: 2000, depth: 0, overrideAccess: true }),
    ])
    const images = [
      ...files.map((file) => ({ ...file, url: mediaUrl(file.filename), id: null as string | null, alt: '' })),
      ...uploaded.docs.filter((doc) => doc.filename).map((doc) => {
        const filename = `uploads/${doc.filename}`
        return { filename, size: doc.filesize || 0, url: mediaUrl(filename), id: String(doc.id), alt: doc.alt || '' }
      }),
    ].sort((a, b) => a.filename.localeCompare(b.filename, 'cs'))
    return NextResponse.json({ images })
  } catch (error) {
    console.error('Admin media listing failed', error)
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
    if (files.some((file) => file.size <= 0) || totalBytes > MAX_REQUEST_BYTES) {
      return NextResponse.json({ error: 'Fotografie je příliš velká. Najednou lze nahrát nejvýše 4 MB; zmenšete ji prosím.' }, { status: 413 })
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
      const filename = `uploads/${doc.filename}`
      uploaded.push({ filename, size: doc.filesize || data.length, url: mediaUrl(filename), id: String(doc.id), alt: doc.alt || '' })
    }
    return NextResponse.json({ images: uploaded }, { status: 201 })
  } catch (error) {
    console.error('Admin image upload failed', error)
    return NextResponse.json({ error: 'Nahrání fotografií se nepodařilo. Zkontrolujte jejich formát a velikost.' }, { status: 500 })
  }
}
