// Vercel Blob helpers shared by next.config.ts, payload.config.ts and the media API.
// Media URLs stay `/media/<path>` everywhere; on Vercel they are rewritten to the Blob store:
//   /media/uploads/<file>  -> <blob>/<file>        (files uploaded through Payload)
//   /media/<path>          -> <blob>/media/<path>  (images migrated from the old WordPress site)

export const blobToken = () => process.env.BLOB_READ_WRITE_TOKEN || undefined

/** Public base URL of the Blob store, e.g. https://abc123.public.blob.vercel-storage.com */
export function blobBaseUrl(): string | undefined {
  const explicit = process.env.MEDIA_BASE_URL?.replace(/\/+$/, '')
  if (explicit) return explicit
  // Token format: vercel_blob_rw_<storeId>_<secret>
  const storeId = blobToken()?.match(/^vercel_blob_rw_([a-z0-9]+)_/i)?.[1]
  return storeId ? `https://${storeId.toLowerCase()}.public.blob.vercel-storage.com` : undefined
}

/** Prefix in the Blob store under which the legacy /media files live. */
export const LEGACY_MEDIA_PREFIX = 'media/'
