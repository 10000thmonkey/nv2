'use client'
import { useEffect, useRef, useState } from 'react'
export default function CabinGallery({ images, title, lightboxImages = images, orientations = {} }: { images: string[]; title: string; lightboxImages?: string[]; orientations?: Record<string, 'portrait' | 'landscape'> }) {
  const track = useRef<HTMLDivElement>(null)
  const [lightbox, setLightbox] = useState<number | null>(null)
  const shown = images.filter(Boolean)
  const move = (distance: number) => track.current?.scrollBy({ left: distance, behavior: 'smooth' })
  useEffect(() => {
    if (lightbox === null) return
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') setLightbox(null); if (event.key === 'ArrowRight') setLightbox((current) => current === null ? 0 : (current + 1) % lightboxImages.length); if (event.key === 'ArrowLeft') setLightbox((current) => current === null ? 0 : (current - 1 + lightboxImages.length) % lightboxImages.length) }
    window.addEventListener('keydown', onKey); document.body.style.overflow = 'hidden'
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = '' }
  }, [lightbox, lightboxImages.length])
  if (!shown.length) return null
  return <>
    <section className="section-gallery" aria-label={`Galerie ${title}`}>
      <div className="nv-gallery-slider"><div className="nv-items" ref={track}>{shown.map((src, index) => { const orientation = orientations[src] || 'portrait'; const width = orientation === 'landscape' ? 700 : 350; return <button className={`nv-gallery-item ${orientation === 'landscape' ? 'w' : 'h'}`} style={{ flexBasis: `${width}px`, width: `${width}px` }} key={`${src}-${index}`} onClick={() => setLightbox(lightboxImages.indexOf(src))} aria-label={`Otevřít fotografii ${index + 1}`}><img src={`${src}?gallery=1`} alt={`${title} – fotografie ${index + 1}`} /></button> })}</div><div className="slider-controls"><button className="slider-prev" aria-label="Předchozí fotografie" onClick={() => move(-500)}>‹</button><button className="slider-next" aria-label="Další fotografie" onClick={() => move(500)}>›</button></div></div>
      <button className="gallery-showmore button button-plain" onClick={() => window.dispatchEvent(new Event('open-cabin-detail'))}>Více <i className="nvicon nvicon-grid" /></button>
    </section>
    {lightbox !== null && <div className="photo-lightbox" role="dialog" aria-modal="true" aria-label={`Fotografie ${lightbox + 1} z ${lightboxImages.length}`} onClick={() => setLightbox(null)}><button className="photo-lightbox-close" aria-label="Zavřít" onClick={() => setLightbox(null)}>×</button><button className="photo-lightbox-arrow photo-lightbox-prev" aria-label="Předchozí fotografie" onClick={(event) => { event.stopPropagation(); setLightbox((lightbox - 1 + lightboxImages.length) % lightboxImages.length) }}>‹</button><img src={lightboxImages[lightbox]} alt={`${title} – fotografie ${lightbox + 1}`} onClick={(event) => event.stopPropagation()} /><button className="photo-lightbox-arrow photo-lightbox-next" aria-label="Další fotografie" onClick={(event) => { event.stopPropagation(); setLightbox((lightbox + 1) % lightboxImages.length) }}>›</button></div>}
  </>
}
