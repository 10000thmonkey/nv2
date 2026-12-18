'use client'
import { useRef } from 'react'
export default function HomeSlider({ children, className = '', controls = false }: { children: React.ReactNode; className?: string; controls?: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  const move = (direction: number) => ref.current?.scrollBy({ left: direction * (ref.current.clientWidth * .72), behavior: 'smooth' })
  return <div className={`nv-slider slider-shell ${className}`}><div className="slider-items slider-track" ref={ref}>{children}</div>{controls && <div className="slider-controls"><button className="slider-prev" onClick={() => move(-1)} aria-label="Předchozí">‹</button><button className="slider-next" onClick={() => move(1)} aria-label="Další">›</button></div>}</div>
}
