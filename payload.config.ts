import { postgresAdapter } from '@payloadcms/db-postgres'
import { vercelBlobStorage } from '@payloadcms/storage-vercel-blob'
import { buildConfig, type CollectionConfig, type Access } from 'payload'
import path from 'node:path'
import { blobToken } from './src/lib/blob'

const owner: Access = ({ req }) => (req.user as { role?: string } | null)?.role === 'owner'
const staff: Access = ({ req }) => Boolean(req.user)

const Users: CollectionConfig = {
  slug: 'users',
  auth: true,
  admin: { useAsTitle: 'email', group: 'Správa' },
  access: { create: owner, read: staff, update: owner, delete: owner },
  fields: [{ name: 'role', type: 'select', required: true, defaultValue: 'editor', options: [
    { label: 'Majitel', value: 'owner' }, { label: 'Editor obsahu', value: 'editor' },
  ] }],
}

const Media: CollectionConfig = {
  slug: 'media',
  labels: { singular: 'Soubor', plural: 'Fotografie a soubory' },
  admin: { useAsTitle: 'alt', group: 'Obsah' },
  access: { read: () => true, create: staff, update: staff, delete: owner },
  // Local dev stores files here; on Vercel (BLOB_READ_WRITE_TOKEN set) the Blob storage plugin replaces it.
  upload: { staticDir: path.resolve(process.cwd(), 'public/media/uploads'), mimeTypes: ['image/*'] },
  fields: [{ name: 'alt', type: 'text', required: true }],
}

const Content: CollectionConfig = {
  slug: 'content',
  labels: { singular: 'Stránka', plural: 'Obsah webu' },
  admin: { useAsTitle: 'title', group: 'Obsah' },
  access: { read: () => true, create: staff, update: staff, delete: owner },
  fields: [
    { name: 'legacyId', type: 'number', unique: true, index: true },
    { name: 'kind', type: 'select', required: true, options: ['page', 'tips', 'experience', 'accomodation', 'reviews', 'rooms'] },
    { name: 'title', type: 'text', required: true },
    { name: 'slug', type: 'text', required: true, index: true },
    { name: 'excerpt', type: 'textarea' },
    { name: 'html', type: 'textarea', admin: { description: 'Původní HTML obsah; veřejný web jej před zobrazením čistí.' } },
    { name: 'featuredImage', type: 'text' },
    { name: 'image', type: 'relationship', relationTo: 'media' },
    { name: 'terms', type: 'json' },
    { name: 'meta', type: 'json' },
  ],
}

const Cabins: CollectionConfig = {
  slug: 'cabins',
  labels: { singular: 'Chata', plural: 'Chaty' },
  admin: { useAsTitle: 'name', group: 'Ubytování' },
  access: { read: () => true, create: owner, update: owner, delete: owner },
  fields: [
    { name: 'legacyId', type: 'number', unique: true, index: true },
    { name: 'name', type: 'text', required: true },
    { name: 'slug', type: 'text', required: true, unique: true },
    { name: 'location', type: 'text' },
    { name: 'capacity', type: 'number', required: true, min: 1 },
    { name: 'bedrooms', type: 'number', required: true, min: 1 },
    { name: 'description', type: 'textarea' },
    { name: 'heroImage', type: 'text' },
    { name: 'image', type: 'relationship', relationTo: 'media' },
    { name: 'nightPriceCzk', type: 'number', required: true, min: 0 },
    { name: 'cleaningFeeCzk', type: 'number', required: true, min: 0 },
    { name: 'minimumNights', type: 'number', required: true, defaultValue: 2, min: 1 },
    { name: 'meteredChargesNote', type: 'textarea' },
    { name: 'onlineBookingEnabled', type: 'checkbox', defaultValue: false },
  ],
}

const CalendarSources: CollectionConfig = {
  slug: 'calendar-sources',
  labels: { singular: 'Zdroj kalendáře', plural: 'Kalendáře portálů' },
  admin: { useAsTitle: 'name', group: 'Rezervace' },
  access: { read: owner, create: owner, update: owner, delete: owner },
  hooks: { beforeChange: [({ data, originalDoc, operation }) => {
    if (operation === 'create' || (originalDoc && (data.url !== undefined && data.url !== originalDoc.url || data.cabin !== undefined && data.cabin !== originalDoc.cabin))) {
      return { ...data, lastSuccessAt: null, lastError: '' }
    }
    return data
  }] },
  fields: [
    { name: 'name', type: 'text', required: true },
    { name: 'cabin', type: 'relationship', relationTo: 'cabins', required: true },
    { name: 'source', type: 'select', required: true, options: [
      { label: 'Airbnb', value: 'airbnb' },
      { label: 'Booking.com', value: 'booking' },
      { label: 'e‑chalupy', value: 'echalupy' },
    ] },
    { name: 'url', type: 'text', required: true, admin: { description: 'Soukromá adresa iCal; nesdílet na veřejném webu.' } },
    { name: 'enabled', type: 'checkbox', defaultValue: true },
    { name: 'lastSuccessAt', type: 'date', admin: { readOnly: true } },
    { name: 'lastError', type: 'textarea', admin: { readOnly: true } },
  ],
}

export default buildConfig({
  secret: process.env.PAYLOAD_SECRET || 'local-development-only-change-me',
  serverURL: process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000',
  admin: {
    user: 'users',
    importMap: { baseDir: path.resolve(process.cwd(), 'src') },
    components: {
      beforeNavLinks: ['/admin/OperationsNavLink'],
      views: { operations: { path: '/provoz', Component: '/admin/OperationsView' } },
    },
  },
  collections: [Users, Media, Content, Cabins, CalendarSources],
  db: postgresAdapter({
    pool: {
      connectionString: process.env.DATABASE_URL || 'postgres://navalachy:change-me@localhost:5432/navalachy',
      max: Number(process.env.PG_POOL_MAX) || 3,
      idleTimeoutMillis: 5_000,
      connectionTimeoutMillis: 10_000,
    },
    push: false,
  }),
  plugins: [
    vercelBlobStorage({
      enabled: Boolean(blobToken()),
      token: blobToken(),
      // Serve files straight from the public Blob URL instead of proxying through /api/media/file.
      collections: { media: { disablePayloadAccessControl: true } },
    }),
  ],
  typescript: { outputFile: path.resolve(process.cwd(), 'src/payload-types.ts') },
})
