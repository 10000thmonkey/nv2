import type { MetadataRoute } from 'next'
import { headers } from 'next/headers'
import { SITE_URL, isIndexableHost } from '@/lib/site'

// Read per request: the same deployment answers on navalachy.cz and on *.vercel.app,
// and only the canonical host may be crawled.
export default async function robots(): Promise<MetadataRoute.Robots> {
  const host = (await headers()).get('host')
  if (!isIndexableHost(host)) return { rules: { userAgent: '*', disallow: '/' } }
  return {
    rules: { userAgent: '*', allow: '/', disallow: ['/admin', '/sprava', '/api/', '/rezervace/'] },
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  }
}
