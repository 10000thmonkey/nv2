import type { Metadata } from 'next'
import Link from 'next/link'
import './style.css'
import './legacy-reference.css'
import './home.css'
import './lodgings.css'
import './footer.css'
import './detail.css'
import './typography.css'
import './photo-lightbox.css'
import Header from './Header'
import { DEFAULT_DESCRIPTION, DEFAULT_IMAGE, SITE_NAME, SITE_URL } from '@/lib/site'

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: 'Na Valachy – Záruka tradice a zážitku', template: `%s | ${SITE_NAME}` },
  description: DEFAULT_DESCRIPTION,
  applicationName: SITE_NAME,
  alternates: { canonical: '/' },
  openGraph: { type: 'website', locale: 'cs_CZ', siteName: SITE_NAME, url: '/', images: [{ url: DEFAULT_IMAGE, alt: 'Na Valachy – Bílé Karpaty' }] },
  twitter: { card: 'summary_large_image' },
  formatDetection: { telephone: false },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <div id="page" className="site">
    <Header />
    {children}
    <footer className="site-footer">
      <div className="footer-inner wrap-wide">
        <div className="footer-logo"><Link href="/"><img src="/media/Logo-navalachy-Modre@2x.webp" alt="Na Valachy" /></Link></div>
        <div className="footer-social"><a href="https://www.instagram.com/mountainlodgeazzy/" aria-label="Instagram"><i className="nvicon nvicon-instagram" /></a><a href="https://www.facebook.com/azzyubytovani/" aria-label="Facebook"><i className="nvicon nvicon-facebook" /></a></div>
        <div className="footer-contact"><p>Návrat ovečky do Bílých Karpat z.s.</p><a href="tel:+420739697283">+420 739 697 283</a><a href="mailto:info@navalachy.cz">info@navalachy.cz</a></div>
        <nav className="footer-nav" aria-label="Navigace v zápatí"><Link href="/tipy">Výlety</Link><Link href="/ubytovani">Ubytování</Link></nav>
        <div className="footer-legal"><Link href="/ochrana-osobnich-udaju">Ochrana osobních údajů</Link><Link href="/vseobecne-obchodni-podminky">Všeobecné obchodní podmínky</Link></div>
        <p className="footer-credit">Website by 10000 Monkeys © 2026</p>
      </div>
    </footer>
  </div>
}
