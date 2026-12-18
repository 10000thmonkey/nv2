'use client'
import { useRef } from 'react'
export default function HomeSlider({ children, className = '', controls = false }: { children: React.ReactNode; className?: string; controls?: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  // Scroll by whole items: the track uses mandatory scroll snapping, so a
  // smooth scroll that stops short of the next snap point springs back.
  const move = (direction: number) => {
    const track = ref.current
    if (!track) return
    const items = track.children
    if (items.length < 2) return
    const step = (items[1] as HTMLElement).getBoundingClientRect().left - (items[0] as HTMLElement).getBoundingClientRect().left
    if (step <= 0) return
    const count = Math.max(1, Math.floor((track.clientWidth * .72) / step))
    track.scrollBy({ left: direction * count * step, behavior: 'smooth' })
  }
  return <div className={`nv-slider slider-shell ${className}`}><div className="slider-items slider-track" ref={ref}>{children}</div>{controls && <div className="slider-controls"><button className="slider-prev" onClick={() => move(-1)} aria-label="Předchozí"><i className="nvicon nvicon-arrow-left" /></button><button className="slider-next" onClick={() => move(1)} aria-label="Další"><i className="nvicon nvicon-arrow-right" /></button></div>}</div>
}
