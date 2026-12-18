import { cms } from './payload'
import type { Where } from 'payload'
import { cache } from 'react'

export type ContentItem = {
  legacyId: number; kind: string; title: string; slug: string; excerpt: string;
  html: string; featuredImage: string | null;
  terms: Array<{ name: string; slug: string; taxonomy: string }>;
  meta: Record<string, string | undefined>;
}
export function imageUrl(value?: string | null): string | undefined {
  if (!value) return undefined
  if (value.startsWith('http') || /^\d+$/.test(value)) return undefined
  return `/media/${value.replace(/^\/+/, '').split('/').map(encodeURIComponent).join('/')}`
}

// cache(): generateMetadata and the page share one query per request.
export const getContent = cache(async function getContent(kind: string, slug?: string): Promise<ContentItem[]> {
  const where: Where = slug ? { and: [{ kind: { equals: kind } }, { slug: { equals: slug } }] } : { kind: { equals: kind } }
  const found = await (await cms()).find({ collection: 'content', where, limit: 500, depth: 1 })
  return found.docs.map((doc) => ({
    legacyId: doc.legacyId || 0, kind: doc.kind, title: doc.title,
    slug: doc.slug, excerpt: doc.excerpt || '', html: doc.html || '',
    featuredImage: (typeof doc.image === 'object' && doc.image?.filename ? `uploads/${doc.image.filename}` : doc.featuredImage) || null, terms: (doc.terms || []) as ContentItem['terms'],
    meta: (doc.meta || {}) as ContentItem['meta'],
  }))
})

export async function cabinPrice(slug: string): Promise<{ nightly: number; cleaning: number }> {
  try {
    const result = await (await cms()).find({ collection: 'cabins', where: { slug: { equals: slug } }, limit: 1, depth: 0 })
    const cabin = result.docs[0]
    if (cabin) return { nightly: Number(cabin.nightPriceCzk) || 0, cleaning: Number(cabin.cleaningFeeCzk) || 0 }
  } catch { /* retain a display fallback while the database is unavailable */ }
  const prices: Record<string, { nightly: number; cleaning: number }> = {
    'horska-chata-azzy': { nightly: 6100, cleaning: 2000 },
    'drevenice-u-azzyho': { nightly: 2990, cleaning: 2000 },
    'utulna-chata-azzynka': { nightly: 2500, cleaning: 750 },
  }
  return prices[slug] || { nightly: 0, cleaning: 0 }
}

/** Review source as the old site labelled it. */
export function reviewSourceLabel(source?: string): string {
  const labels: Record<string, string> = { airbnb: 'Airbnb', echalupy: 'E-chalupy', booking: 'Booking' }
  return source ? labels[source.toLowerCase()] || source : 'Airbnb'
}

/** Plain text of a review stored as HTML (paragraphs and line breaks). */
export function reviewPlainText(value: string): string {
  return value.replace(/<br\s*\/?>/gi, '\n').replace(/<\/p>\s*<p[^>]*>/gi, '\n').replace(/<[^>]*>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").trim()
}
