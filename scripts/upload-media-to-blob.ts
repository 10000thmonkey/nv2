// One-off: copy public/media into the Vercel Blob store, in the layout next.config.ts expects:
//   public/media/uploads/<file> -> <file>         (Payload uploads, Blob root)
//   public/media/<path>         -> media/<path>   (legacy WordPress images)
// Resumable: files already in Blob with the same size are skipped.
// Usage: BLOB_READ_WRITE_TOKEN=... npx tsx scripts/upload-media-to-blob.ts [--dry-run]
import { readdir, readFile, stat } from 'node:fs/promises'
import path from 'node:path'
import { list, put } from '@vercel/blob'

const token = process.env.BLOB_READ_WRITE_TOKEN
if (!token) throw new Error('Set BLOB_READ_WRITE_TOKEN')
const dryRun = process.argv.includes('--dry-run')
const root = path.resolve(process.cwd(), 'public/media')
const CONCURRENCY = 5

const types: Record<string, string> = {
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.avif': 'image/avif',
  '.gif': 'image/gif', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.csv': 'text/csv', '.pdf': 'application/pdf',
  '.mp4': 'video/mp4', '.webm': 'video/webm', '.woff': 'font/woff', '.woff2': 'font/woff2',
  '.ttf': 'font/ttf', '.eot': 'application/vnd.ms-fontobject', '.css': 'text/css',
}

async function walk(dir: string, rel = ''): Promise<string[]> {
  const out: string[] = []
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const childRel = rel ? `${rel}/${entry.name}` : entry.name
    if (entry.isDirectory()) out.push(...await walk(path.join(dir, entry.name), childRel))
    else if (entry.isFile()) out.push(childRel)
  }
  return out
}

const blobPath = (rel: string) => rel.startsWith('uploads/') ? rel.slice('uploads/'.length) : `media/${rel}`

const existing = new Map<string, number>()
let cursor: string | undefined
do {
  const page = await list({ token, limit: 1000, cursor })
  for (const blob of page.blobs) existing.set(blob.pathname, blob.size)
  cursor = page.hasMore ? page.cursor : undefined
} while (cursor)

const files = await walk(root)
const jobs: Array<{ rel: string; target: string; size: number }> = []
let skipped = 0
for (const rel of files) {
  const size = (await stat(path.join(root, rel))).size
  const target = blobPath(rel)
  if (existing.get(target) === size) { skipped++; continue }
  jobs.push({ rel, target, size })
}
console.log(`local files: ${files.length}, already in Blob: ${skipped}, to upload: ${jobs.length}, blobs before: ${existing.size}`)
if (dryRun) process.exit(0)

const failed: string[] = []
let done = 0
async function worker() {
  for (let job = jobs.shift(); job; job = jobs.shift()) {
    const contentType = types[path.extname(job.rel).toLowerCase()] || 'application/octet-stream'
    try {
      await put(job.target, await readFile(path.join(root, job.rel)), {
        access: 'public', token, contentType, addRandomSuffix: false, allowOverwrite: true,
        cacheControlMaxAge: 365 * 24 * 60 * 60,
      })
      if (++done % 25 === 0) console.log(`uploaded ${done}`)
    } catch (error) {
      failed.push(`${job.rel}: ${error instanceof Error ? error.message : error}`)
    }
  }
}
await Promise.all(Array.from({ length: CONCURRENCY }, worker))
console.log(`uploaded: ${done}, failed: ${failed.length}`)
for (const line of failed) console.log(`  FAILED ${line}`)
process.exit(failed.length ? 1 : 0)
