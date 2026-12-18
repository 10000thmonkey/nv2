'use client'
import { useState } from 'react'
export default function PricingModal({ title, nightly, cleaning, other }: { title: string; nightly: number; cleaning: number; other: string }) {
  const [open, setOpen] = useState(false)
  return <><button className="detail-modal-trigger" onClick={() => setOpen(true)}>Ceník <b>→</b></button>{open && <div className="small-modal" role="dialog" aria-modal="true"><div className="small-modal-card"><header><h2>Ceník</h2><button onClick={() => setOpen(false)} aria-label="Zavřít">×</button></header><div className="price-card"><div><span>Cena za noc</span><strong>{nightly.toLocaleString('cs-CZ')} Kč</strong></div><div><span>Úklid</span><strong>{cleaning.toLocaleString('cs-CZ')} Kč</strong></div></div><div className="price-other" dangerouslySetInnerHTML={{ __html: other || 'Spotřeba energií se doplácí po pobytu.' }} /><p className="price-footnote">V období svátků se ceny mohou lišit.</p></div></div>}</>
}
