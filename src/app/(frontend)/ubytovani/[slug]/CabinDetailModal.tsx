'use client'
import { createPortal } from 'react-dom'
import { useEffect, useRef, useState } from 'react'
import { NvIcon } from '../../NvIcon'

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
    document.body.style.overflow = 'hidden'
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = '' }
  }, [open, lightbox])
  useEffect(() => { if (lightbox === null) return; const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') setLightbox(null); if (event.key === 'ArrowRight') setLightbox((current) => current === null ? 0 : (current + 1) % lightboxImages.length); if (event.key === 'ArrowLeft') setLightbox((current) => current === null ? 0 : (current - 1 + lightboxImages.length) % lightboxImages.length) }; window.addEventListener('keydown', onKey); document.body.style.overflow = 'hidden'; return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = '' } }, [lightbox, lightboxImages.length])
  const scrollRoom = (index: number, direction: number) => {
    const track = roomTracks.current[index]
    if (track) track.scrollBy({ left: direction * track.clientWidth * .6, behavior: 'smooth' })
  }
  return <>
    <button className="detail-modal-trigger" onClick={() => setOpen(true)}>Detail ubytování <i className="nvicon nvicon-arrow-right" /></button>
    {open && createPortal(
<div className="cabin-detail-modal" role="dialog" aria-modal="true" aria-label={`Detail ubytování ${title}`}>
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
                  {images.map((image, imageIndex) => <button className={`cdm-item ${orientations[image] === 'landscape' ? 'w' : 'h'}`} key={`${image}-${imageIndex}`} onClick={() => setLightbox(lightboxImages.indexOf(image))}><img loading="lazy" src={`${image}?gallery=1`} alt={`${section.title} – fotografie ${imageIndex + 1}`} /></button>)}
                </div>
                <button className="cdm-prev nvicon nvicon-arrow-left" aria-label="Předchozí fotografie" onClick={() => scrollRoom(index, -1)} />
                <button className="cdm-next nvicon nvicon-arrow-right" aria-label="Další fotografie" onClick={() => scrollRoom(index, 1)} />
              </div>}
            </section>
          })}
        </article>
      </div>
      {lightbox !== null && <div className="photo-lightbox" role="dialog" aria-modal="true" aria-label={`Fotografie ${lightbox + 1} z ${lightboxImages.length}`} onClick={() => setLightbox(null)}><button className="photo-lightbox-close" aria-label="Zavřít" onClick={() => setLightbox(null)}>×</button><button className="photo-lightbox-arrow photo-lightbox-prev" aria-label="Předchozí fotografie" onClick={(event) => { event.stopPropagation(); setLightbox((lightbox - 1 + lightboxImages.length) % lightboxImages.length) }}>‹</button><img src={lightboxImages[lightbox]} alt={`${title} – fotografie ${lightbox + 1}`} onClick={(event) => event.stopPropagation()} /><button className="photo-lightbox-arrow photo-lightbox-next" aria-label="Další fotografie" onClick={(event) => { event.stopPropagation(); setLightbox((lightbox + 1) % lightboxImages.length) }}>›</button></div>}
    </div>,
      document.getElementById('page') || document.body)}
  </>
}
