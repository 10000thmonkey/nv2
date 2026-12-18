import { notFound } from 'next/navigation'
import Link from 'next/link'
import sanitizeHtml from 'sanitize-html'
import { getContent, imageUrl } from '@/lib/content'

export default async function Tip({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const tip = (await getContent('tips', slug))[0]
  if (!tip) notFound()
  return <article><div className="detail-hero"><img src={imageUrl(tip.featuredImage)} alt="" /><div className="detail-hero-title"><h1>{tip.title}</h1>{tip.meta.location ? <p>{tip.meta.location}</p> : null}</div></div><div className="article wrap"><Link href="/tipy/">← Všechny výlety</Link><div dangerouslySetInnerHTML={{ __html: sanitizeHtml(tip.html) }} /><div className="filters static">{tip.terms.map((term) => <span key={`${term.taxonomy}-${term.slug}`}>{term.name}</span>)}</div></div></article>
}
