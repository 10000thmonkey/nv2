import { withPayload } from '@payloadcms/next/withPayload'
import type { NextConfig } from 'next'
import { blobBaseUrl } from './src/lib/blob'
import { legacyDetailRedirects } from './src/data/legacy-redirects'
import { SITE_HOST } from './src/lib/site'

const mediaBase = blobBaseUrl()
const escapedHost = SITE_HOST.replace(/\./g, '\\.')

// Old WordPress URLs (navalachy.cz, permalinks /%postname%/) that changed or no longer
// exist. Cabins (/ubytovani/<slug>/), tips (/tipy/<slug>/) and the legal pages keep
// their paths; Next drops the trailing slash with its own permanent redirect.
const legacyRedirects: Array<[string, string]> = [
  // Front page and leftovers of the old theme
  ['/sample-page', '/'],
  ['/homepage', '/'],
  ['/test', '/'],
  ['/search-result', '/'],
  ['/blog', '/tipy'],
  ['/feed', '/'],
  ['/comments/feed', '/'],
  // Experiences were a separate post type; the new site lists them among the tips
  ['/zazitky', '/tipy'],
  ['/zazitky/:slug*', '/tipy'],
  ['/poskytovatel/:slug*', '/tipy'],
  ['/hostitel/:slug*', '/ubytovani'],
  ['/tips_tags/:slug*', '/tipy'],
  // Booking flow and the WooCommerce voucher shop
  ['/rezervace', '/ubytovani'],
  ['/rezervace-uspesna', '/ubytovani'],
  ['/booking-confirmed', '/ubytovani'],
  ['/thankyou', '/ubytovani'],
  ['/vouchery', '/ubytovani'],
  ['/voucher', '/ubytovani'],
  ['/voucher-payment-successful', '/ubytovani'],
  ['/produkty', '/ubytovani'],
  ['/shop', '/ubytovani'],
  ['/product/:slug*', '/ubytovani'],
  ['/cart', '/ubytovani'],
  ['/checkout', '/ubytovani'],
  ['/my-account/:path*', '/'],
  ['/affiliate-home/:path*', '/'],
  ['/affiliate-register', '/'],
  ['/affiliate-login', '/'],
  ['/terms-and-conditions', '/vseobecne-obchodni-podminky'],
  // Rooms and reviews had their own thin pages; send them to their cabin
  ...legacyDetailRedirects,
  ['/rooms/:slug*', '/ubytovani'],
  ['/reviews/:slug*', '/ubytovani'],
  ['/ubytovani-recenze/:slug*', '/ubytovani'],
  // Archives WordPress generates by default
  ['/author/:path*', '/'],
  ['/category/:path*', '/tipy'],
  ['/tag/:path*', '/tipy'],
  ['/tipy/page/:n', '/tipy'],
  // Images found by Google Images under the old upload path
  ['/wp-content/uploads/:path*', '/media/:path*'],
]

const config: NextConfig = {
  output: 'standalone',
  experimental: { serverActions: { bodySizeLimit: '2mb' } },
  async redirects() {
    return [
      // www and any other alias of the real domain go to the canonical host in one hop.
      { source: '/:path*', has: [{ type: 'host' as const, value: `www\\.${escapedHost}` }], destination: `https://${SITE_HOST}/:path*`, statusCode: 301 as const },
      ...legacyRedirects.map(([source, destination]) => ({ source, destination, statusCode: 301 as const })),
    ]
  },
  async headers() {
    return [
      // Nothing but the canonical host may be indexed: *.vercel.app, previews, www.
      { source: '/:path*', missing: [{ type: 'host', value: escapedHost }], headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }] },
      // Admin, API and booking status pages are never meant for search results.
      ...['/admin/:path*', '/admin', '/sprava/:path*', '/sprava', '/api/:path*', '/rezervace/:path*'].map((source) => ({ source, headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }] })),
    ]
  },
  // public/media is not in git, so on Vercel /media/* is served from the Blob store.
  // These run after the filesystem check, so local files in public/media still win in dev.
  async rewrites() {
    if (!mediaBase) return []
    return [
      { source: '/media/uploads/:path*', destination: `${mediaBase}/:path*` },
      { source: '/media/:path*', destination: `${mediaBase}/media/:path*` },
    ]
  },
}

export default withPayload(config)
