'use client'
import Link from 'next/link'
import { useEffect, useState } from 'react'
import { usePathname } from 'next/navigation'
export default function Header() {
  const [open, setOpen] = useState(false)
  const pathname = usePathname()
  const isHome = pathname === '/'
  const isCabin = pathname.startsWith('/ubytovani/') && pathname !== '/ubytovani/'
  useEffect(() => {
    document.body.classList.toggle('home', isHome)
    document.body.classList.toggle('single-accomodation', isCabin)
    const updateScroll = () => document.body.classList.toggle('scrolled', window.scrollY > 80)
    updateScroll()
    window.addEventListener('scroll', updateScroll, { passive: true })
    return () => {
      document.body.classList.remove('home', 'scrolled', 'single-accomodation')
      window.removeEventListener('scroll', updateScroll)
    }
  }, [isHome, isCabin])
  return <header id="masthead" className={`site-header ${open ? 'toggle' : ''}`}><div className="contentwrap"><div className="header-left site-branding"><Link href="/" onClick={() => setOpen(false)}><img src="/media/logo-do-rohu.svg" alt="Na Valachy" width={260} height={50} /></Link></div><nav id="site-navigation" className="main-navigation"><ul><li><Link href="/tipy/">Výlety</Link></li><li><Link href="/ubytovani/">Ubytování</Link></li></ul></nav><div className="header-right"><button className="menu-toggle nvicon nvicon-menu" aria-label="Otevřít menu" aria-expanded={open} onClick={() => setOpen(value => !value)} /></div><nav id="site-navigation-mobile" className="rows main-navigation-mobile"><ul><li><Link href="/tipy/" onClick={() => setOpen(false)}>Výlety</Link></li><li><Link href="/ubytovani/" onClick={() => setOpen(false)}>Ubytování</Link></li></ul></nav></div></header>
}
