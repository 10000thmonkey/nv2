import { notFound } from 'next/navigation'
import sanitizeHtml from 'sanitize-html'
import { getContent } from '@/lib/content'

export default async function GenericPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const page = (await getContent('page', slug))[0]
  if (!page) notFound()
  return <article className="article listing wrap"><h1>{page.title}</h1><div dangerouslySetInnerHTML={{ __html: sanitizeHtml(page.html) }} /></article>
}
