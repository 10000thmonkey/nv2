/** Canonical public address of the site. Every canonical URL, sitemap entry and
 * Open Graph URL uses it, whatever host served the request (vercel.app, preview…). */
// A *.vercel.app value would make the temporary address canonical and indexable,
// so it is ignored in favour of the real domain.
const configuredUrl = (process.env.NEXT_PUBLIC_SITE_URL || '').trim().replace(/\/+$/, '')
export const SITE_URL = /^https?:\/\/[^/]+$/.test(configuredUrl) && !/\.vercel\.app$|localhost|127\.0\.0\.1/.test(configuredUrl) ? configuredUrl : 'https://navalachy.cz'
export const SITE_HOST = new URL(SITE_URL).host
export const SITE_NAME = 'Na Valachy'
export const DEFAULT_DESCRIPTION = 'Ubytování a výlety ve Valašských Kloboukách a Bílých Karpatech. Horská chata Azzy, Dřevěnice u Azzyho a Útulná chata Azzynka.'
export const DEFAULT_IMAGE = '/media/WhatsApp-Image-2023-01-06-at-22.47.39-e1673378203450.webp'

/** Only the canonical host may be indexed. Previews, *.vercel.app and www are not. */
export function isIndexableHost(host: string | null | undefined) {
  return (host || '').toLowerCase().split(':')[0] === SITE_HOST
}

export function absoluteUrl(path: string) {
  if (/^https?:\/\//.test(path)) return path
  return `${SITE_URL}${path.startsWith('/') ? '' : '/'}${path}`
}

/** Plain text for meta descriptions: no tags, entities collapsed, cut on a word. */
export function plainText(html: string | undefined | null, max = 160) {
  const text = String(html || '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'").replace(/&[a-z]+;|&#\d+;/gi, ' ')
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(/\s+/g, ' ').trim()
  if (text.length <= max) return text
  const cut = text.slice(0, max - 1)
  return `${cut.slice(0, Math.max(cut.lastIndexOf(' '), max - 30)).replace(/[\s,.;:–-]+$/, '')}…`
}

type PageSeo = { title: string; description?: string; path: string; image?: string | null; imageAlt?: string; type?: 'website' | 'article'; absoluteTitle?: boolean }

/** Full metadata for one page. Next merges metadata shallowly, so Open Graph is
 * rebuilt here in full rather than inherited from the layout. */
export function pageMetadata({ title, description, path, image, imageAlt, type = 'website', absoluteTitle }: PageSeo) {
  const desc = description ? plainText(description, 160) : DEFAULT_DESCRIPTION
  const img = image || DEFAULT_IMAGE
  return {
    title: absoluteTitle ? { absolute: title } : title,
    description: desc,
    alternates: { canonical: path },
    openGraph: { type, locale: 'cs_CZ', siteName: SITE_NAME, url: path, title, description: desc, images: [{ url: img, alt: imageAlt || title }] },
    twitter: { card: 'summary_large_image' as const, title, description: desc, images: [img] },
  }
}

/** Renders a JSON-LD block; "<" is escaped so content can never close the script tag. */
export function jsonLd(data: unknown) {
  return { __html: JSON.stringify(data).replace(/</g, '\\u003c') }
}

/** "49.13, 18.05" → GeoCoordinates, or undefined when the value is not a coordinate pair. */
export function geo(value: string | undefined) {
  const match = String(value || '').match(/(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)/)
  return match ? { '@type': 'GeoCoordinates', latitude: Number(match[1]), longitude: Number(match[2]) } : undefined
}

export function breadcrumbs(items: Array<[string, string]>) {
  return { '@type': 'BreadcrumbList', itemListElement: items.map(([name, path], index) => ({ '@type': 'ListItem', position: index + 1, name, item: absoluteUrl(path) })) }
}
