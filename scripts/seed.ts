import { getPayload } from 'payload'
import config from '../payload.config'

const payload = await getPayload({ config })
const adminEmail = process.env.BOOTSTRAP_OWNER_EMAIL
const adminPassword = process.env.BOOTSTRAP_OWNER_PASSWORD
const users = await payload.find({ collection: 'users', limit: 1, overrideAccess: true })
if (users.totalDocs === 0) {
  if (!adminEmail || !adminPassword || adminPassword.length < 16) throw new Error('Nastavte BOOTSTRAP_OWNER_EMAIL a heslo alespoň 16 znaků v BOOTSTRAP_OWNER_PASSWORD')
  await payload.create({ collection: 'users', data: { email: adminEmail, password: adminPassword, role: 'owner' }, overrideAccess: true })
  console.log('Účet majitele vytvořen.')
}
const content = (await payload.find({ collection: 'content', where: { kind: { equals: 'accomodation' } }, limit: 20, overrideAccess: true })).docs
const prices: Record<string, { nightly: number; cleaning: number; minimumNights: number }> = {
  'horska-chata-azzy': { nightly: 6100, cleaning: 2000, minimumNights: 2 },
  'drevenice-u-azzyho': { nightly: 2990, cleaning: 2000, minimumNights: 2 },
  'utulna-chata-azzynka': { nightly: 2500, cleaning: 750, minimumNights: 2 },
}
for (const item of content) {
  const existing = await payload.find({ collection: 'cabins', where: { slug: { equals: item.slug } }, limit: 1, overrideAccess: true })
  if (existing.docs.length) continue
  const price = prices[item.slug]
  if (!price) continue
  await payload.create({ collection: 'cabins', data: {
    legacyId: item.legacyId, name: item.title, slug: item.slug,
    location: (item.meta as Record<string, string>)?.address || '', capacity: Number((item.meta as Record<string, string>)?.capacity) || 1,
    bedrooms: Number((item.meta as Record<string, string>)?.bedroom) || 1, description: (item.meta as Record<string, string>)?.desc_short || '',
    heroImage: item.featuredImage || '', nightPriceCzk: price.nightly,
    cleaningFeeCzk: price.cleaning, minimumNights: price.minimumNights,
    meteredChargesNote: 'Energie a další skutečná spotřeba se doplácí po pobytu.',
    onlineBookingEnabled: false,
  }, overrideAccess: true })
}
console.log(`Chaty připraveny z databáze: ${content.length}. Online prodej zůstává vypnutý do nastavení Stripe, iCal a podmínek.`)
process.exit(0)
