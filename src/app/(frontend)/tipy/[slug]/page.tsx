import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import Link from 'next/link'
import sanitizeHtml from 'sanitize-html'
import { getContent, imageUrl } from '@/lib/content'
import { absoluteUrl, breadcrumbs, geo, jsonLd, pageMetadata, plainText } from '@/lib/site'

type Props = { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const tip = (await getContent('tips', slug).catch(() => []))[0]
  if (!tip) return {}
  const place = tip.meta.location ? ` – ${tip.meta.location}` : ''
  return pageMetadata({ title: `${tip.title}${place}`, description: tip.excerpt || tip.html, path: `/tipy/${slug}`, image: imageUrl(tip.featuredImage), imageAlt: tip.title, type: 'article' })
}

export default async function Tip({ params }: Props) {
  const { slug } = await params
  const tip = (await getContent('tips', slug))[0]
  if (!tip) notFound()
  const image = imageUrl(tip.featuredImage)
  const link = tip.meta.link && /^https?:\/\//.test(tip.meta.link) ? tip.meta.link : undefined
  const structured = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'TouristAttraction',
        name: tip.title,
        description: plainText(tip.excerpt || tip.html, 300),
        url: absoluteUrl(`/tipy/${slug}`),
        ...(image ? { image: absoluteUrl(image) } : {}),
        ...(geo(tip.meta.gps) ? { geo: geo(tip.meta.gps) } : {}),
        ...(tip.meta.location ? { address: { '@type': 'PostalAddress', addressLocality: tip.meta.location, addressCountry: 'CZ' } } : {}),
        ...(link ? { sameAs: link } : {}),
      },
      breadcrumbs([['Na Valachy', '/'], ['Výlety', '/tipy'], [tip.title, `/tipy/${slug}`]]),
    ],
  }
  return <article><script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(structured)} /><div className="detail-hero"><img src={image} alt={tip.title} /><div className="detail-hero-title"><h1>{tip.title}</h1>{tip.meta.location ? <p>{tip.meta.location}</p> : null}</div></div><div className="article wrap"><Link href="/tipy">← Všechny výlety</Link><div dangerouslySetInnerHTML={{ __html: sanitizeHtml(tip.html) }} /><div className="filters static">{tip.terms.map((term) => <span key={`${term.taxonomy}-${term.slug}`}>{term.name}</span>)}</div></div></article>
}
