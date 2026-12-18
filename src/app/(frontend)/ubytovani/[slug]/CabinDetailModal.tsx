'use client'
import { createPortal } from 'react-dom'
import { useEffect, useRef, useState } from 'react'
import { NvIcon } from '../../NvIcon'
import PhotoLightbox from '../../PhotoLightbox'
import { useModalTransition, useScrollLock } from '../../modal'

type Section = { title: string; html: string; image?: string; images?: string[]; features?: string[] }

// Same layout as the old theme's full-width #accomodation-modal-detail.
export default function CabinDetailModal({ title, intro, heroImage, sections, lightboxImages, orientations = {} }: { title: string; intro: string; heroImage?: string; sections: Section[]; lightboxImages: string[]; orientations?: Record<string, 'portrait' | 'landscape'> }) {
  const [open, setOpen] = useState(false)
  const [lightbox, setLightbox] = useState<number | null>(null)
  const roomTracks = useRef<Record<number, HTMLDivElement | null>>({})
  useEffect(() => { const openModal = () => setOpen(true); window.addEventListener('open-cabin-detail', openModal); return () => window.removeEventListener('open-cabin-detail', openModal) }, [])
  useEffect(() => {
    if (!open || lightbox !== null) return
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') setOpen(false) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, lightbox])
  const { mounted, stateClass } = useModalTransition(open)
  useScrollLock(mounted)
  const scrollRoom = (index: number, direction: number) => {
    const track = roomTracks.current[index]
    if (track) track.scrollBy({ left: direction * track.clientWidth * .6, behavior: 'smooth' })
  }
  return <>
    <button className="detail-modal-trigger" onClick={() => setOpen(true)}>Detail ubytování <i className="nvicon nvicon-arrow-right" /></button>
    {mounted && createPortal(
<div className={`cabin-detail-modal${stateClass}`} role="dialog" aria-modal="true" aria-label={`Detail ubytování ${title}`}>
      <div className="cdm-dialog">
        <button className="cdm-close" onClick={() => setOpen(false)} aria-label="Zavřít">×</button>
        <article className="cdm-body">
          <header className="cdm-intro">
            <div className="cdm-intro-copy"><h1>{title}</h1><p dangerouslySetInnerHTML={{ __html: intro }} /></div>
            {heroImage && <div className="cdm-intro-image"><img src={heroImage} alt={title} /></div>}
          </header>
          {sections.map((section, index) => {
            const images = section.images || (section.image ? [section.image] : [])
            return <section className="cdm-room" key={`${section.title}-${index}`}>
              <div className="cdm-details">
                <div className="cdm-copy"><h3>{section.title}</h3><div dangerouslySetInnerHTML={{ __html: section.html }} /></div>
                {section.features?.length ? <div className="cdm-amenities">{section.features.map((feature) => <div className="cdm-amenity" key={feature}><NvIcon name={feature} />{feature}</div>)}</div> : null}
              </div>
              {images.length > 0 && <div className="cdm-gallery">
                <div className="cdm-items" ref={(node) => { roomTracks.current[index] = node }}>
                  {images.map((image, imageIndex) => <button className={`cdm-item ${orientations[image] === 'landscape' ? 'w' : 'h'}`} key={`${image}-${imageIndex}`} onClick={() => { const at = lightboxImages.indexOf(image); setLightbox(at >= 0 ? at : 0) }}><img loading="lazy" src={`${image}?gallery=1`} alt={`${section.title} – fotografie ${imageIndex + 1}`} /></button>)}
                </div>
                <button className="cdm-prev nvicon nvicon-arrow-left" aria-label="Předchozí fotografie" onClick={() => scrollRoom(index, -1)} />
                <button className="cdm-next nvicon nvicon-arrow-right" aria-label="Další fotografie" onClick={() => scrollRoom(index, 1)} />
              </div>}
            </section>
          })}
        </article>
      </div>
    </div>,
      document.getElementById('page') || document.body)}
    <PhotoLightbox images={lightboxImages} index={lightbox} title={title} onChange={setLightbox} onClose={() => setLightbox(null)} />
  </>
}
