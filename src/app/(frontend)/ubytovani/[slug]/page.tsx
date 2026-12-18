import Link from 'next/link'
import { notFound } from 'next/navigation'
import sanitizeHtml from 'sanitize-html'
import { getContent, imageUrl, cabinPrice, reviewSourceLabel } from '@/lib/content'
import { cms } from '@/lib/payload'
import CabinGallery from './CabinGallery'
import CabinDetailModal from './CabinDetailModal'
import { roomGalleries } from '@/data/room-galleries'
import { cabinGalleries } from '@/data/cabin-galleries'
import { imageOrientations } from '@/data/image-orientations'
import PricingModal from './PricingModal'
import HostInfo from './HostInfo'
import AvailabilityCalendar from './AvailabilityCalendar'
import ReviewsSection from './ReviewsSection'
import InquiryForm from './InquiryForm'
import { BasicIcon } from '../../NvIcon'
import sharp from 'sharp'
import type { Metadata } from 'next'
import { absoluteUrl, breadcrumbs, geo, jsonLd, pageMetadata, plainText } from '@/lib/site'
import path from 'node:path'

const orientationCache = new Map<string, 'portrait' | 'landscape'>()
async function getOrientations(images: string[]) {
  const result: Record<string, 'portrait' | 'landscape'> = {}
  await Promise.all(images.map(async (src) => {
    if (orientationCache.has(src)) { result[src] = orientationCache.get(src)!; result[decodeURIComponent(src.split('/').pop() || '')] = result[src]; return }
    try {
      const filename = decodeURIComponent(src.split('/').pop() || '')
      const metadata = await sharp(path.join(process.cwd(), 'public', 'media', filename)).metadata()
      const orientation = (metadata.width || 0) >= (metadata.height || 0) ? 'landscape' : 'portrait'
      orientationCache.set(src, orientation); result[src] = orientation; result[filename] = orientation
    } catch {
      const filename = decodeURIComponent(src.split('/').pop() || '').split('?')[0]
      result[src] = imageOrientations[filename] || 'portrait'
    }
  }))
  return result
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params
  const cabin = (await getContent('accomodation', slug).catch(() => []))[0]
  if (!cabin) return {}
  const place = cabin.meta.address ? ` – ${cabin.meta.address}` : ''
  const capacity = cabin.meta.capacity ? ` Až pro ${cabin.meta.capacity} osob.` : ''
  return pageMetadata({
    title: `${cabin.title}${place}`,
    description: `${plainText(cabin.meta.desc_short || cabin.excerpt || cabin.meta.desc_long || cabin.html, 150 - capacity.length)}${capacity}`,
    path: `/ubytovani/${slug}`,
    image: imageUrl(cabin.meta.photo) || imageUrl(cabin.featuredImage),
    imageAlt: cabin.title,
  })
}

export default async function Cabin({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const cabin = (await getContent('accomodation', slug))[0]
  if (!cabin) notFound()
  let cabinRecord: { id: number; capacity: number; onlineBookingEnabled?: boolean } | undefined
  if (process.env.DATABASE_URL && process.env.PAYLOAD_SECRET) {
    try {
      const found = await (await cms()).find({ collection: 'cabins', where: { slug: { equals: slug } }, limit: 1 })
      cabinRecord = found.docs[0] ? { id: Number(found.docs[0].id), capacity: Number(found.docs[0].capacity), onlineBookingEnabled: Boolean(found.docs[0].onlineBookingEnabled) } : undefined
    } catch { /* imported content is available for local preview */ }
  }
  const rooms = (await getContent('rooms')).filter((room) => Object.values(room.meta).some((value) => String(value) === String(cabin.legacyId)))
  const allReviews = await getContent('reviews')
  const allTips = await getContent('tips')
  const reviewById = new Map(allReviews.map((review) => [String(review.legacyId), review]))
  // The cabin's "reviews" meta lists review legacy IDs in display order (as on the old site).
  const linkedReviewIds = String(cabin.meta.reviews || '').split(',').map((id) => id.trim()).filter(Boolean)
  const reviews = linkedReviewIds.length
    ? linkedReviewIds.map((id) => reviewById.get(id)).filter((review): review is NonNullable<typeof review> => Boolean(review))
    : allReviews.filter((review) => Object.values(review.meta).some((value) => String(value) === String(cabin.legacyId)))
  const reviewCards = reviews.map((review) => {
    const raw = review.meta.text || review.excerpt || review.html
    const html = /<[a-z]/i.test(raw) ? sanitizeHtml(raw, { allowedTags: ['p', 'br'], allowedAttributes: {} }) : undefined
    return { legacyId: review.legacyId, title: review.title, html, text: raw, source: reviewSourceLabel(review.meta.source), rating: Number(review.meta.rating || 0), image: imageUrl(review.featuredImage) }
  })
  const price = await cabinPrice(slug)
  const storedCabinGallery = String(cabin.meta.gallery || '').split(/[\n,]+/).map((value) => value.trim()).filter((value) => Boolean(value) && !/^\d+$/.test(value))
  const gallery = (storedCabinGallery.length ? storedCabinGallery : cabinGalleries[slug] || [cabin.featuredImage, ...rooms.map((room) => String(room.meta.foto))]).map((value) => imageUrl(value)).filter((value): value is string => Boolean(value))
  const roomImageOverrides: Record<string, Record<string, string>> = {
    'drevenice-u-azzyho': { 'Okolí chaty': '935408_250976898375009_1024203080_n.webp', 'Obývací pokoj': 'obyvak2-3-scaled.jpg', 'Venkovní posezení a terasa': 'terasa-2-1-scaled.jpg', 'Jídelna a knihovna': 'jidelna3-1-scaled.jpg', 'Kuchyně': 'kuchyne-1-scaled.jpg', 'Ložnice 1': 'loznice-1-1-scaled.jpg', 'Ložnice 2': 'loznice-2-1.jpg', 'Koupelna a wc': 'WhatsApp-Image-2024-07-15-at-14.11.15_56b6d6ec.jpg' },
    'utulna-chata-azzynka': { 'Obývací pokoj a kuchyně': 'DSC07168.jpg', 'Ložnice': 'DSC07057-1.jpg', 'Koupelna a wc': 'DSC07121-1.jpg', 'Okolí chaty': 'DSC07237-2.jpg', 'Venkovní posezení': 'DSC07237-1.jpg' },
    'horska-chata-azzy': { 'Kuchyně': 'WhatsApp-Image-2024-07-15-at-14.11.19_7f8e564d.jpg', 'Obývací pokoj': 'michaelamartinatova_8-scaled.webp', 'Ložnice': 'DSC_7667-scaled.webp', 'Koupelna & WC': 'WhatsApp-Image-2023-08-05-at-12.22.38.jpg', 'Okolí chaty': 'Screenshot_4.png' },
  }
  const roomOrder: Record<string, string[]> = { 'drevenice-u-azzyho': ['Okolí chaty','Obývací pokoj','Venkovní posezení a terasa','Jídelna a knihovna','Kuchyně','Ložnice 1','Ložnice 2','Koupelna a wc'], 'utulna-chata-azzynka': ['Obývací pokoj a kuchyně','Ložnice','Koupelna a wc','Okolí chaty','Venkovní posezení'], 'horska-chata-azzy': ['Kuchyně','Obývací pokoj','Ložnice','Koupelna & WC','Okolí chaty'] }
  const roomAmenities: Record<string, Record<string, string[]>> = { 'drevenice-u-azzyho': { 'Obývací pokoj': ['Kamínka','Knihy','Televize','WIFI'], 'Venkovní posezení a terasa': ['Gril','Parkování na pozemku','Venkovní krb'], 'Jídelna a knihovna': ['Kamínka','Knihy'], 'Kuchyně': ['Elektrický sporák a trouba','Kuchyňské nádobí','Lednice','Mrazák','Pračka','Varná konvice','Základní koření'], 'Ložnice 1': ['Dětská postýlka','Ložní prádlo a ručníky','Šatní skříň','Stolní lampy'], 'Ložnice 2': ['Ložní prádlo a ručníky','Ramínka','Šatní skříň','Stolní lampy'], 'Koupelna a wc': ['Fén na vlasy'] }, 'utulna-chata-azzynka': { 'Obývací pokoj a kuchyně': ['DVD','Elektrický sporák a trouba','French press','Kamínka','Knihy','Kuchyňské nádobí','Lednice','Mikrovlnka','Televize','Varná konvice','Základní koření'], 'Ložnice': ['Ložní prádlo a ručníky','Šatní skříň'], 'Okolí chaty': ['Ohniště'] }, 'horska-chata-azzy': { 'Kuchyně': ['Elektrický sporák a trouba','Espresso Kávovar','French press','Kuchyňské nádobí','Lednice','Mikrovlnka','Mrazák','Pračka','Toustovač','Varná konvice','Základní koření'], 'Obývací pokoj': ['DVD','Knihy','Kytara','Lékárnička','Piano','Stolní hry','Televize','Vnitřní krb','WIFI','Žehlička'], 'Ložnice': ['Dětská postýlka','Knihy','Ložní prádlo a ručníky','Stolní lampy'], 'Koupelna & WC': ['Fén na vlasy','Infra Sauna','Šatní skříň','Sprchový kout','Vana'], 'Okolí chaty': ['Bazén','Gril','Ohniště'] } }
  const orderedRooms = [...rooms].sort((a, b) => (roomOrder[slug]?.indexOf(a.title) ?? 999) - (roomOrder[slug]?.indexOf(b.title) ?? 999))
  const detailSections = orderedRooms.map((room) => { const storedGallery = String(room.meta.gallery || '').split(/[\n,]+/).map((value) => value.trim()).filter((value) => Boolean(value) && !/^\d+$/.test(value)); const filenames = storedGallery.length ? storedGallery : roomGalleries[slug]?.[room.title] || [roomImageOverrides[slug]?.[room.title] || String(room.meta.foto)]; return { title: room.title, html: sanitizeHtml(room.html), image: imageUrl(filenames[0]), images: filenames.map(imageUrl).filter((value): value is string => Boolean(value)), features: roomAmenities[slug]?.[room.title] || [] } })
  const heroImage = imageUrl(cabin.meta.photo) || imageUrl(cabin.featuredImage)
  const lightboxImages = [...gallery, ...detailSections.flatMap((section) => section.images || [])]
  const orientations = await getOrientations(lightboxImages)
  const nearbyTipTitles = ['Přírodní rezervace Ploščiny', 'Přírodní rezervace Ščúrnica', 'Naučná stezka Královec']
  const nearbyTips = nearbyTipTitles.map((title) => allTips.find((tip) => tip.title === title)).filter((tip): tip is NonNullable<typeof tip> => Boolean(tip))
  const ratings = reviewCards.map((review) => review.rating).filter((rating) => rating > 0 && rating <= 5)
  const address = cabin.meta.address || ''
  const structured = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'LodgingBusiness',
        '@id': absoluteUrl(`/ubytovani/${slug}#lodging`),
        name: cabin.title,
        description: plainText(cabin.meta.desc_short || cabin.excerpt || cabin.meta.desc_long || cabin.html, 500),
        url: absoluteUrl(`/ubytovani/${slug}`),
        image: [heroImage, ...gallery].filter((value): value is string => Boolean(value)).slice(0, 8).map(absoluteUrl),
        telephone: '+420739697283',
        email: 'info@navalachy.cz',
        address: { '@type': 'PostalAddress', streetAddress: address.split(',')[0]?.trim() || undefined, addressLocality: address.split(',').pop()?.trim() || 'Valašské Klobouky', addressRegion: 'Zlínský kraj', addressCountry: 'CZ' },
        ...(geo(cabin.meta.gps) ? { geo: geo(cabin.meta.gps) } : {}),
        ...(price.nightly ? { priceRange: `od ${price.nightly.toLocaleString('cs-CZ')} Kč / noc` } : {}),
        currenciesAccepted: 'CZK',
        ...(cabin.meta.checkin ? { checkinTime: cabin.meta.checkin } : {}),
        ...(cabin.meta.checkout ? { checkoutTime: cabin.meta.checkout } : {}),
        petsAllowed: cabin.meta.pets === '1',
        ...(Number(cabin.meta.capacity) ? { maximumAttendeeCapacity: Number(cabin.meta.capacity) } : {}),
        ...(Number(cabin.meta.bedroom) ? { numberOfRooms: Number(cabin.meta.bedroom) } : {}),
        amenityFeature: [
          ...(cabin.meta.wifi === '1' ? ['Wi-fi'] : []),
          ...(cabin.meta.parking === '1' ? ['Parkování na pozemku'] : []),
          ...[...new Set(detailSections.flatMap((section) => section.features))],
        ].map((name) => ({ '@type': 'LocationFeatureSpecification', name, value: true })),
        containedInPlace: { '@type': 'Place', name: 'Bílé Karpaty' },
        ...(ratings.length ? { aggregateRating: { '@type': 'AggregateRating', ratingValue: Number((ratings.reduce((sum, value) => sum + value, 0) / ratings.length).toFixed(1)), reviewCount: ratings.length, bestRating: 5, worstRating: 1 } } : {}),
        ...(reviewCards.length ? { review: reviewCards.slice(0, 10).map((review) => ({
          '@type': 'Review',
          author: { '@type': 'Person', name: review.title },
          reviewBody: plainText(review.html || review.text, 1000),
          ...(review.rating > 0 ? { reviewRating: { '@type': 'Rating', ratingValue: review.rating, bestRating: 5, worstRating: 1 } } : {}),
          publisher: { '@type': 'Organization', name: review.source },
        })) } : {}),
      },
      breadcrumbs([['Na Valachy', '/'], ['Ubytování', '/ubytovani'], [cabin.title, `/ubytovani/${slug}`]]),
    ],
  }
  return <article className="cabin-detail-page">
    <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(structured)} />
    <CabinGallery images={gallery} lightboxImages={lightboxImages} orientations={orientations} title={cabin.title} />
    <div className="detail-page wrap-wide">
      <section className="detail-intro box"><div><h1>{cabin.title}</h1><a className="secondary-text" href="#address">{cabin.meta.address}</a></div><p>{cabin.meta.desc_short || cabin.excerpt}</p><div className="amenities"><span><BasicIcon name="group" />{cabin.meta.capacity} osob</span><span><BasicIcon name="beds" />{cabin.meta.bedroom} ložnice</span>{cabin.meta.wifi === '1' && <span><BasicIcon name="wifi" />Wi-fi</span>}{cabin.meta.pets === '1' && <span><BasicIcon name="pets" />Pejsci vítáni</span>}{cabin.meta.parties === '1' && <span><BasicIcon name="party" />Vhodné pro večírky</span>}{cabin.meta.parking === '1' && <span><BasicIcon name="parking" />Parkování na pozemku</span>}</div><div className="detail-actions"><PricingModal summer={cabin.meta.cena_sezona_noc || String(price.nightly)} winter={cabin.meta.cena_mimosezona_noc || cabin.meta.cena_sezona_noc || String(price.nightly)} singlePrice={cabin.legacyId === 171} other={sanitizeHtml(cabin.meta.cena_other || '')} /><CabinDetailModal title={cabin.title} intro={sanitizeHtml(cabin.meta.desc_long || cabin.html)} heroImage={heroImage} sections={detailSections} lightboxImages={lightboxImages} orientations={orientations} /></div></section>
      <section className="availability-section"><h2>Kalendář obsazenosti</h2><AvailabilityCalendar cabinId={cabinRecord?.id} title={cabin.title} /></section>
      <InquiryForm slug={cabin.slug} capacity={cabinRecord?.capacity || Number(cabin.meta.capacity) || undefined} />
      <ReviewsSection reviews={reviewCards} />
      <HostInfo selfCheckin={cabin.meta.self_checkin} checkin={cabin.meta.checkin} checkout={cabin.meta.checkout} />
      <section className="address-section" id="address"><h2>Adresa</h2><p>{cabin.meta.address}</p><iframe src={`https://www.google.com/maps?q=${encodeURIComponent(cabin.meta.address || cabin.title)}&output=embed`} title={`Mapa – ${cabin.title}`} loading="lazy" referrerPolicy="no-referrer-when-downgrade" /></section>
    </div>
    {nearbyTips.length > 0 && <section className="nearby-tips"><div className="nearby-tips-inner"><header><h2>Tipy na výlet v okolí</h2><div><span>♙ Kolo</span><span>♟ Na běžky</span><span>♟ Procházka</span><span>♟ S dětmi</span></div></header><div className="nearby-tips-grid">{nearbyTips.map((tip) => <Link href={`/tipy/${tip.slug}`} className="nearby-tip-card" key={tip.slug}><img src={imageUrl(tip.featuredImage)} alt={tip.title} loading="lazy" /><div><h3>{tip.title}</h3><p>{tip.meta.address || tip.meta.location || 'Valašské Klobouky'}</p><span><i className="nvicon nvicon-prochazka" /> <i className="nvicon nvicon-s-detmi" /></span></div></Link>)}</div></div></section>}
  </article>
}
