'use client'
import { createPortal } from 'react-dom'
import { useModalTransition, useScrollLock } from '../../modal'
import { useEffect, useState } from 'react'

// Same layout as the old theme's #accomodation-modal-pricing.
export default function PricingModal({ summer, winter, singlePrice, other }: { summer: string; winter: string; singlePrice: boolean; other: string }) {
  const [open, setOpen] = useState(false)
  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') setOpen(false) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])
  const { mounted, stateClass } = useModalTransition(open)
  useScrollLock(mounted)
  return <>
    <button className="detail-modal-trigger" onClick={() => setOpen(true)}>Ceník <i className="nvicon nvicon-arrow-right" /></button>
    {mounted && createPortal(
<div className={`pricing-modal${stateClass}`} role="dialog" aria-modal="true" aria-labelledby="pricing-modal-title" onClick={(event) => { if (event.target === event.currentTarget) setOpen(false) }}>
      <div className="pricing-modal-dialog">
        <header><h2 id="pricing-modal-title">Ceník</h2><button className="pricing-modal-close" onClick={() => setOpen(false)} aria-label="Zavřít">×</button></header>
        <article>
          <div className="pricing-modal-cols">
            <div className="pricing-modal-left">
              <div className="pricing-modal-box">
                {singlePrice
                  ? <div className="pricing-modal-row"><div>Cena za noc:</div><div>{summer},- Kč</div></div>
                  : <><h3>Cena za noc</h3>
                    <div className="pricing-modal-row"><div>Letní sezona (15. 5. - 14. 10.)</div><div>{summer},- Kč</div></div>
                    <div className="pricing-modal-row"><div>Zimní sezona (15. 10. - 14. 5.)</div><div>{winter},- Kč</div></div></>}
              </div>
              <div className="pricing-modal-note">V období svátků se ceny mohou lišit</div>
            </div>
            <div className="pricing-modal-other" dangerouslySetInnerHTML={{ __html: other }} />
          </div>
        </article>
      </div>
    </div>,
      document.getElementById('page') || document.body)}
  </>
}
