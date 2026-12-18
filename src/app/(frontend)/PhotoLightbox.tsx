'use client'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useModalTransition, useScrollLock } from './modal'

// The one photo popup of the site, used by the cabin gallery and by the detail modal.
//
// Why it is built this way: the popup used to be copied inline into both components and
// rendered inside the page, where the fixed header (z-index 999) and the detail modal
// (z-index 1000) painted over it and any ancestor with overflow/transform could trap it.
// Now it always goes through a portal straight into <body> with its own prefixed styles
// (photo-lightbox.css) and the highest z-index on the page. Do not copy the markup back.

const Chevron = ({ left }: { left?: boolean }) => <svg viewBox="0 0 24 24" width="100%" height="100%" aria-hidden="true" focusable="false"><path d={left ? 'M15 4 7 12l8 8' : 'm9 4 8 8-8 8'} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>

export default function PhotoLightbox({ images, index, title, onChange, onClose }: { images: string[]; index: number | null; title: string; onChange: (index: number) => void; onClose: () => void }) {
  const open = index !== null && images.length > 0
  const { mounted, stateClass } = useModalTransition(open)
  const [portalReady, setPortalReady] = useState(false)
  const lastIndex = useRef(0)
  if (index !== null) lastIndex.current = index
  const dialog = useRef<HTMLDivElement>(null)
  const touch = useRef<{ x: number; y: number } | null>(null)
  const count = images.length
  const current = count ? ((lastIndex.current % count) + count) % count : 0
  const many = count > 1
  const go = (step: number) => onChange((current + step + count) % count)

  useEffect(() => setPortalReady(true), [])
  useScrollLock(mounted)

  // Keys: Esc closes, arrows move, Tab stays inside the popup. Capture phase, so Esc closes
  // only the photo and not the detail modal underneath.
  const latest = useRef({ go, onClose })
  latest.current = { go, onClose }
  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); event.stopImmediatePropagation(); latest.current.onClose() }
      else if (event.key === 'ArrowRight') { event.preventDefault(); latest.current.go(1) }
      else if (event.key === 'ArrowLeft') { event.preventDefault(); latest.current.go(-1) }
      else if (event.key === 'Tab' && dialog.current) {
        const buttons = Array.from(dialog.current.querySelectorAll<HTMLElement>('button'))
        if (!buttons.length) return
        const first = buttons[0], last = buttons[buttons.length - 1]
        if (!dialog.current.contains(document.activeElement)) { event.preventDefault(); first.focus() }
        else if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus() }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus() }
      }
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [open])

  // Focus the close button on open and give focus back to the clicked photo on close.
  useEffect(() => {
    if (!open || !mounted || !portalReady) return
    const previous = document.activeElement as HTMLElement | null
    dialog.current?.querySelector<HTMLElement>('.nv-lightbox-close')?.focus({ preventScroll: true })
    return () => previous?.focus?.({ preventScroll: true })
  }, [open, mounted, portalReady])

  // Preload the neighbours so the arrows feel instant.
  useEffect(() => {
    if (!open || !many) return
    for (const step of [1, -1]) { const img = new Image(); img.src = images[(current + step + count) % count] }
  }, [open, current, count, images, many])

  if (!mounted || !portalReady || !count) return null
  return createPortal(
    <div
      ref={dialog}
      className={`nv-lightbox${stateClass}`}
      role="dialog"
      aria-modal="true"
      aria-label={`${title} – fotografie ${current + 1} z ${count}`}
      onClick={(event) => { const target = event.target as HTMLElement; if (target === event.currentTarget || target.classList.contains('nv-lightbox-stage') || target.classList.contains('nv-lightbox-figure')) onClose() }}
      onTouchStart={(event) => { const t = event.touches[0]; touch.current = { x: t.clientX, y: t.clientY } }}
      onTouchEnd={(event) => {
        const start = touch.current; touch.current = null
        if (!start || !many || event.touches.length) return
        const t = event.changedTouches[0]
        const dx = t.clientX - start.x, dy = t.clientY - start.y
        if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) go(dx < 0 ? 1 : -1)
      }}
    >
      <div className="nv-lightbox-stage">
        <figure className="nv-lightbox-figure">
          <img key={images[current]} src={images[current]} alt={`${title} – fotografie ${current + 1}`} draggable={false} />
          {many && <figcaption className="nv-lightbox-counter">{current + 1} / {count}</figcaption>}
        </figure>
      </div>
      {many && <button type="button" className="nv-lightbox-arrow nv-lightbox-prev" aria-label="Předchozí fotografie" onClick={() => go(-1)}><Chevron left /></button>}
      {many && <button type="button" className="nv-lightbox-arrow nv-lightbox-next" aria-label="Další fotografie" onClick={() => go(1)}><Chevron /></button>}
      <button type="button" className="nv-lightbox-close" aria-label="Zavřít" onClick={onClose}><svg viewBox="0 0 24 24" width="100%" height="100%" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6 6 18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" /></svg></button>
    </div>,
    document.body,
  )
}
