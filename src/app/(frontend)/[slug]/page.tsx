import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import sanitizeHtml from 'sanitize-html'
import { getContent, imageUrl } from '@/lib/content'
import { legacySeo } from '@/data/legacy-seo'
import { pageMetadata } from '@/lib/site'

type Props = { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const page = (await getContent('page', slug).catch(() => []))[0]
  if (!page) return {}
  const seo = legacySeo.page?.[slug]
  // Empty pages and pages whose body is unrendered JSON from the old theme stay out of the index.
  const thin = !page.html.trim() || page.html.trim().startsWith('{')
  return { ...pageMetadata({ title: seo?.title || page.title, absoluteTitle: Boolean(seo?.title), description: seo?.description || page.meta.subheading || page.excerpt || page.html, path: `/${slug}`, image: imageUrl(page.featuredImage) }), ...(thin ? { robots: { index: false, follow: true } } : {}) }
}

export default async function GenericPage({ params }: Props) {
  const { slug } = await params
  const page = (await getContent('page', slug))[0]
  if (!page) notFound()
  return <article className="article listing wrap"><h1>{page.title}</h1><div dangerouslySetInnerHTML={{ __html: sanitizeHtml(page.html) }} /></article>
}
