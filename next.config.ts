import { withPayload } from '@payloadcms/next/withPayload'
import type { NextConfig } from 'next'
import { blobBaseUrl } from './src/lib/blob'

const mediaBase = blobBaseUrl()

const config: NextConfig = {
  output: 'standalone',
  experimental: { serverActions: { bodySizeLimit: '2mb' } },
  // public/media is not in git, so on Vercel /media/* is served from the Blob store.
  // These run after the filesystem check, so local files in public/media still win in dev.
  async rewrites() {
    if (!mediaBase) return []
    return [
      { source: '/media/uploads/:path*', destination: `${mediaBase}/:path*` },
      { source: '/media/:path*', destination: `${mediaBase}/media/:path*` },
    ]
  },
}

export default withPayload(config)
