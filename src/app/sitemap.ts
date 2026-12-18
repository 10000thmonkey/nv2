import type { MetadataRoute } from 'next'
import { getContent, imageUrl, type ContentItem } from '@/lib/content'
import { absoluteUrl } from '@/lib/site'

export const dynamic = 'force-dynamic'

async function load(kind: string): Promise<ContentItem[]> {
  try { return await getContent(kind) } catch { return [] }
}

const image = (item: ContentItem) => { const url = imageUrl(item.meta.photo) || imageUrl(item.featuredImage); return url ? [absoluteUrl(url)] : undefined }

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [cabins, tips, pages] = await Promise.all([load('accomodation'), load('tips'), load('page')])
  return [
    { url: absoluteUrl('/'), changeFrequency: 'weekly', priority: 1 },
    { url: absoluteUrl('/ubytovani'), changeFrequency: 'weekly', priority: 0.9 },
    ...cabins.map((cabin) => ({ url: absoluteUrl(`/ubytovani/${cabin.slug}`), changeFrequency: 'weekly' as const, priority: 0.9, images: image(cabin) })),
    { url: absoluteUrl('/tipy'), changeFrequency: 'monthly', priority: 0.7 },
    ...tips.map((tip) => ({ url: absoluteUrl(`/tipy/${tip.slug}`), changeFrequency: 'monthly' as const, priority: 0.6, images: image(tip) })),
    // Same rule as the page's own robots tag: empty or unrendered pages are left out.
    ...pages.filter((page) => page.html.trim() && !page.html.trim().startsWith('{'))
      .map((page) => ({ url: absoluteUrl(`/${page.slug}`), changeFrequency: 'yearly' as const, priority: 0.3 })),
  ]
}
