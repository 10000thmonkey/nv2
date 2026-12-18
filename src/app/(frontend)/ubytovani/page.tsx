import Link from 'next/link'
import { getContent, type ContentItem } from '@/lib/content'
import { pageMetadata } from '@/lib/site'

export const dynamic = 'force-dynamic'
export const metadata = pageMetadata({
  title: 'Ubytování v Bílých Karpatech – chaty k pronájmu',
  description: 'Celé chaty k pronájmu u Valašských Klobouk: Horská chata Azzy pro 12 osob, Dřevěnice u Azzyho pro 10 osob a Útulná chata Azzynka pro 6 osob. Příroda Bílých Karpat za dveřmi.',
  path: '/ubytovani',
  image: '/media/DSC_7871-scaled-e1673349591319.webp',
})

const fallbackCabins = [
  { title: 'Horská chata Azzy', slug: 'horska-chata-azzy', image: '/media/WhatsApp-Image-2022-09-12-at-5.12.24-PM.webp', address: 'Královec, Valašské Klobouky', capacity: '12', bedrooms: '2', price: '591' },
  { title: 'Dřevěnice u Azzyho', slug: 'drevenice-u-azzyho', image: '/media/Lacnov-foto-scaled.jpg', address: 'Lačnov', capacity: '10', bedrooms: '2', price: '374' },
  { title: 'Útulná chata Azzynka', slug: 'utulna-chata-azzynka', image: '/media/399181446_711595217656464_3943941875877416456_n-1.jpg', address: 'Královec, Valašské Klobouky', capacity: '6', bedrooms: '1', price: '391' },
]

async function loadCabins() {
  try { return await getContent('accomodation') }
  catch { return [] as ContentItem[] }
}

export default async function Lodgings() {
  const cabins = await loadCabins()
  const displayedCabins = fallbackCabins.map((fallback) => {
    const cabin = cabins.find((item) => item.slug === fallback.slug)
    return cabin ? { ...fallback, title: cabin.title, address: cabin.meta.address || fallback.address, capacity: cabin.meta.capacity || fallback.capacity, bedrooms: cabin.meta.bedroom || fallback.bedrooms, price: cabin.meta.price_from || fallback.price } : fallback
  })

  return <main className="lodgings-page">
    <section className="lodgings-hero">
      <img src="/media/DSC_7871-scaled-e1673349591319.webp" alt="Odpočinek na horské chatě v Bílých Karpatech" />
      <div className="lodgings-hero-shade" />
      <h1>Ubytování v Bílých Karpatech</h1>
    </section>
    <section className="lodgings-grid" aria-label="Nabídka ubytování">
      {displayedCabins.map((cabin) => <article className="lodging-card" key={cabin.slug}>
        <Link className="lodging-card-image" href={`/ubytovani/${cabin.slug}`}><img src={cabin.image} alt={cabin.title} /><span className="lodging-card-prev" aria-hidden="true">‹</span><span className="lodging-card-next" aria-hidden="true">›</span></Link>
        <div className="lodging-card-body">
          <header><Link href={`/ubytovani/${cabin.slug}`}><h2>{cabin.title}</h2></Link><p>{cabin.address}</p></header>
          <div className="lodging-card-facts"><span><i className="nvicon nvicon-group" /><b>{cabin.capacity}</b> lidí</span><span><i className="nvicon nvicon-beds" /><b>{cabin.bedrooms}</b> ložnice</span></div>
          <footer><p>od <strong>{cabin.price},– Kč</strong><small>osoba/noc</small></p><Link href={`/ubytovani/${cabin.slug}`}>Dále</Link></footer>
        </div>
      </article>)}
    </section>
  </main>
}
