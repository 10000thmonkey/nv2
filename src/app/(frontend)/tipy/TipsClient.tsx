'use client'
import Link from 'next/link'
import { useMemo, useState } from 'react'
import type { ContentItem } from '@/lib/content'

function imageUrl(value: string | null) {
  return value && !/^\d+$/.test(value) ? `/media/${value.replace(/^\/+/, '').split('/').map(encodeURIComponent).join('/')}` : ''
}

export default function TipsClient({ items }: { items: ContentItem[] }) {
  const [filter, setFilter] = useState('')
  const tags = useMemo(() => [...new Set(items.flatMap((item) => item.terms.filter((term) => term.taxonomy !== 'post_tag').map((term) => term.name)))].sort(), [items])
  const shown = useMemo(() => items.filter((item) => !filter || item.terms.some((term) => term.name === filter)), [items, filter])
  return <div className="listing wrap-wide tips-archive"><div className="archive-heading"><p className="eyebrow">Objevujte</p><h1>Naše tipy na výlet</h1></div><div className="filters"><span>Filtrovat</span><button className={!filter ? 'active' : ''} onClick={() => setFilter('')}>Vše</button>{tags.map((tag) => <button key={tag} className={filter === tag ? 'active' : ''} onClick={() => setFilter(tag)}>{tag}</button>)}</div><div className="tips-grid">{shown.map((tip) => <Link className="image-tag-card archive-tip" href={`/tipy/${tip.slug}`} key={tip.slug}><img src={imageUrl(tip.featuredImage)} alt={tip.title} loading="lazy" /><span>{tip.title}</span></Link>)}</div></div>
}
