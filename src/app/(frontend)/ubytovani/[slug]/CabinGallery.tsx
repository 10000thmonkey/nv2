'use client'
import { useRef, useState } from 'react'
import PhotoLightbox from '../../PhotoLightbox'
export default function CabinGallery({ images, title, lightboxImages = images, orientations = {} }: { images: string[]; title: string; lightboxImages?: string[]; orientations?: Record<string, 'portrait' | 'landscape'> }) {
  const track = useRef<HTMLDivElement>(null)
  const [lightbox, setLightbox] = useState<number | null>(null)
  const shown = images.filter(Boolean)
  const move = (distance: number) => track.current?.scrollBy({ left: distance, behavior: 'smooth' })
  if (!shown.length) return null
  return <>
    <section className="section-gallery" aria-label={`Galerie ${title}`}>
      <div className="nv-gallery-slider"><div className="nv-items" ref={track}>{shown.map((src, index) => { const orientation = orientations[src] || 'portrait'; const width = orientation === 'landscape' ? 700 : 350; return <button className={`nv-gallery-item ${orientation === 'landscape' ? 'w' : 'h'}`} style={{ flexBasis: `${width}px`, width: `${width}px` }} key={`${src}-${index}`} onClick={() => { const at = lightboxImages.indexOf(src); setLightbox(at >= 0 ? at : 0) }} aria-label={`Otevřít fotografii ${index + 1}`}><img src={`${src}?gallery=1`} alt={`${title} – fotografie ${index + 1}`} /></button> })}</div><div className="slider-controls"><button className="slider-prev" aria-label="Předchozí fotografie" onClick={() => move(-500)}>‹</button><button className="slider-next" aria-label="Další fotografie" onClick={() => move(500)}>›</button></div></div>
      <button className="gallery-showmore button button-plain" onClick={() => window.dispatchEvent(new Event('open-cabin-detail'))}>Více <i className="nvicon nvicon-grid" /></button>
    </section>
    <PhotoLightbox images={lightboxImages} index={lightbox} title={title} onChange={setLightbox} onClose={() => setLightbox(null)} />
  </>
}
