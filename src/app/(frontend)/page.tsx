import Link from 'next/link'
import { getContent, imageUrl, reviewPlainText, reviewSourceLabel, type ContentItem } from '@/lib/content'
import HomeSlider from './HomeSlider'
import { DEFAULT_DESCRIPTION, SITE_NAME, absoluteUrl, jsonLd, pageMetadata } from '@/lib/site'

const fallbackCabins = [
  { title: 'Horská chata Azzy', slug: 'horska-chata-azzy', image: '/media/WhatsApp-Image-2022-09-12-at-5.12.24-PM.webp', address: 'Královec, Valašské Klobouky' },
  { title: 'Dřevěnice u Azzyho', slug: 'drevenice-u-azzyho', image: '/media/Lacnov-foto-scaled.jpg', address: 'Lačnov' },
  { title: 'Útulná chata Azzynka', slug: 'utulna-chata-azzynka', image: '/media/image_6483441.webp', address: 'Královec, Valašské Klobouky' },
]

const activityCards = [
  ['pexels-rafael-kent-4814506-1-scaled.webp', 'K vodě', 'k-vode'],
  ['pexels-ron-lach-10203440-2-scaled-1.webp', 'Kolo', 'kolo'],
  ['pexels-tatiana-syrikova-3932687-1-scaled-1.webp', 'Procházka', 'prochazka'],
  ['pexels-jonas-mohamadi-1416736-1367x2048-1.webp', 'S dětmi', 's-detmi'],
  ['pexels-wendy-wei-2981496-1-scaled.webp', 'Skály', 'skaly'],
]

const experienceCards = [
  ['295239218_1016814959029940_8611075504620538214_n.webp', 'Kuchyně', 'kuchyne'],
  ['Screenshot-2023-01-07-120140-20230131-172955.webp', 'Kultura', 'kultura'],
  ['tradice-20230131-172948.webp', 'Tradice', 'tradice'],
]

const fallbackReview: ContentItem = { legacyId: -1, kind: 'reviews', title: 'Alexandra', slug: 'alexandra', excerpt: 'Úžasný pobyt v malebné krajině Bílých Karpat, ubytování i domluva parádní.', html: '', featuredImage: null, terms: [], meta: { homepage: '1', source: 'Airbnb' } }

export const dynamic = 'force-dynamic'
export const metadata = pageMetadata({
  title: 'Na Valachy – Ubytování a výlety v Bílých Karpatech',
  absoluteTitle: true,
  description: 'Ubytování na horských chatách u Valašských Klobouk a tipy na výlety v Bílých Karpatech. Valašsko – kultura, folklor a příroda za dveřmi.',
  path: '/',
})

const siteStructuredData = {
  '@context': 'https://schema.org',
  '@graph': [
    { '@type': 'WebSite', '@id': absoluteUrl('/#website'), url: absoluteUrl('/'), name: SITE_NAME, description: DEFAULT_DESCRIPTION, inLanguage: 'cs-CZ', publisher: { '@id': absoluteUrl('/#organization') } },
    {
      '@type': 'Organization', '@id': absoluteUrl('/#organization'), name: SITE_NAME, legalName: 'Návrat ovečky do Bílých Karpat z.s.', url: absoluteUrl('/'),
      logo: absoluteUrl('/media/Logo-navalachy-Modre@2x.webp'), email: 'info@navalachy.cz', telephone: '+420739697283', taxID: '01306553',
      address: { '@type': 'PostalAddress', streetAddress: 'Brumovská 918', addressLocality: 'Valašské Klobouky', postalCode: '766 01', addressCountry: 'CZ' },
      sameAs: ['https://www.instagram.com/mountainlodgeazzy/', 'https://www.facebook.com/azzyubytovani/'],
    },
  ],
}

async function loadHomepageContent() {
  try {
    const [cabins, reviews] = await Promise.all([getContent('accomodation'), getContent('reviews')])
    return { cabins, reviews }
  } catch {
    return { cabins: [] as ContentItem[], reviews: [] as ContentItem[] }
  }
}

export default async function Home() {
  const { cabins, reviews } = await loadHomepageContent()
  const displayedCabins = fallbackCabins.map((fallback) => {
    const cabin = cabins.find((item) => item.slug === fallback.slug)
    return cabin ? { ...fallback, title: cabin.title, image: imageUrl(cabin.featuredImage) || fallback.image, address: cabin.meta.address || fallback.address } : fallback
  })
  // Reviews flagged for the homepage, by name as on the old site. Each links to
  // the cabin in its "accomodation" meta (the cabin's legacy ID).
  const displayedReviews = reviews.filter((review) => review.meta.homepage === '1').sort((a, b) => a.title.localeCompare(b.title, 'cs'))
  const cabinForReview = (review: ContentItem) => {
    const owner = cabins.find((item) => String(item.legacyId) === String(review.meta.accomodation || review.meta.ubytko))
      || cabins.find((item) => (item.meta.reviews || '').split(',').includes(String(review.legacyId)))
    const cabin = owner ? displayedCabins.find((item) => item.slug === owner.slug) || owner : undefined
    return cabin ? { title: cabin.title, href: `/ubytovani/${cabin.slug}` } : { title: 'Ubytování Na Valachy', href: '/ubytovani' }
  }
  const reviewItems = displayedReviews.length ? displayedReviews : [fallbackReview]

  return <main className="home-page">
    <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(siteStructuredData)} />
    <section className="home-hero-section">
      <picture><source media="(orientation: portrait)" srcSet="/media/WhatsApp-Image-2023-01-06-at-22.47.39-e1673378203450-1.webp" /><img src="/media/WhatsApp-Image-2023-01-06-at-22.47.39-e1673378203450.webp" alt="Valašsko – kosení luk" /></picture>
      <div className="home-hero-logo"><img src="/media/navalachy-logo-bila.svg" alt="Na Valachy – Záruka tradice a zážitku" /></div>
    </section>

    <section className="home-accommodation home-container">
      <Link href="/ubytovani"><h1>Ubytování</h1></Link>
      <div className="home-cabin-grid">{displayedCabins.map((cabin) => <Link className="home-image-card home-cabin-card" href={`/ubytovani/${cabin.slug}`} key={cabin.slug}><img src={cabin.image} alt={cabin.title} /><span><strong>{cabin.title}</strong><small>{cabin.address}</small></span></Link>)}</div>
    </section>

    <section className="home-testimonials">
      <HomeSlider controls className="home-review-slider">{reviewItems.map((review) => {
        const text = reviewPlainText(review.meta.text || review.excerpt || review.html).slice(0, 480)
        const cabin = cabinForReview(review)
        return <article className="home-review" key={review.legacyId}><p>"{text}"</p><footer><span>{review.title}</span><small>{reviewSourceLabel(review.meta.source)}</small><Link href={cabin.href}>{cabin.title}</Link></footer></article>
      })}</HomeSlider>
    </section>

    <section className="home-category-section home-category-light"><div className="home-category-inner">
      <div className="home-category-copy"><Link href="/tipy"><h2>Kam na výlet?</h2></Link><p>Kam na výlet s dětmi, na kolech nebo na romantickou procházku?</p><Link className="home-outline-button" href="/tipy">Objevujte <span>›</span></Link></div>
      <HomeSlider className="home-category-slider">{activityCards.map(([image, title, tag]) => <Link className="home-image-card home-tall-card" href={`/tipy?tags=${tag}`} key={tag}><img src={`/media/${image}`} alt={title} /><span><i className={`nvicon nvicon-${tag}`} /><strong>{title}</strong></span></Link>)}</HomeSlider>
    </div></section>

    <section className="home-highlight home-container">
      <Link href="/tipy/rozhledna-na-kralovci" className="home-highlight-image"><img src="/media/rozhledna.webp" alt="Rozhledna Královec" /></Link>
      <div><p className="home-star"><i className="nvicon nvicon-star" /> Doporučujeme</p><Link href="/tipy/rozhledna-na-kralovci"><h2>Rozhledna Královec</h2></Link><p>Nedaleko od města Valašské Klobouky ční kopec Královec, a na něm rozhledna, která skýtá překrásné výhledy na Bílé Karpaty, Javorníky i Vizovické vrchy.</p></div>
    </section>

    <section className="home-category-section home-category-dark"><div className="home-category-inner">
      <div className="home-category-copy"><Link href="/tipy"><h2>Zážitky</h2></Link><p>Poznejte osobitou tradici Valašska, folklor a místní zvyky</p><Link className="home-outline-button" href="/tipy">Objevujte <span>›</span></Link></div>
      <HomeSlider className="home-category-slider home-experience-slider">{experienceCards.map(([image, title, tag]) => <Link className="home-image-card home-square-card" href={`/tipy?tags=${tag}`} key={tag}><img src={`/media/${image}`} alt={title} /><span><i className={`nvicon nvicon-${tag}`} /><strong>{title}</strong></span></Link>)}</HomeSlider>
    </div></section>
  </main>
}
