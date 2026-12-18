'use client'
import { useEffect, useState } from 'react'

type Quote = { nights: number; lodgingCzk: number; cleaningCzk: number; totalCzk: number }
export default function BookingForm({ cabinId, capacity, online }: { cabinId?: number; capacity: number; online: boolean }) {
  const [arrival, setArrival] = useState('')
  const [departure, setDeparture] = useState('')
  const [adults, setAdults] = useState(2)
  const [children, setChildren] = useState(0)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [acceptTerms, setAcceptTerms] = useState(false)
  const [price, setPrice] = useState<Quote | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  useEffect(() => {
    if (!cabinId || !arrival || !departure || departure <= arrival) { setPrice(null); return }
    const controller = new AbortController()
    fetch(`/api/quote?cabin=${cabinId}&arrival=${arrival}&departure=${departure}&guests=${adults+children}`, { signal: controller.signal })
      .then((r) => r.ok ? r.json() : Promise.reject()).then(setPrice).catch(() => setPrice(null))
    return () => controller.abort()
  }, [cabinId, arrival, departure, adults, children])
  async function submit(event: React.FormEvent) {
    event.preventDefault()
    if (!cabinId) return
    setLoading(true); setError('')
    try {
      const response = await fetch('/api/checkout', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ cabin: cabinId, arrival, departure, adults, children, name, email, phone, acceptTerms }) })
      const body = await response.json()
      if (!response.ok || !body.url) throw new Error(body.error || 'Platbu nelze otevřít')
      window.location.assign(body.url)
    } catch (e) { setError(e instanceof Error ? e.message : 'Rezervaci nelze dokončit'); setLoading(false) }
  }
  return <section className="booking-box" id="rezervace"><h2>Rezervace</h2><p>Vyberte termín a zjistěte cenu pobytu.</p><form onSubmit={submit}>
    <div className="form-two"><label>Příjezd<input type="date" required value={arrival} onChange={(e) => setArrival(e.target.value)} /></label><label>Odjezd<input type="date" required min={arrival} value={departure} onChange={(e) => setDeparture(e.target.value)} /></label></div>
    <div className="form-two"><label>Dospělí<input type="number" min="1" max={capacity} value={adults} onChange={(e) => setAdults(Number(e.target.value))} /></label><label>Děti<input type="number" min="0" max={capacity} value={children} onChange={(e) => setChildren(Number(e.target.value))} /></label></div>
    {price && <div className="price-breakdown"><div><span>Ubytování · {price.nights} nocí</span><b>{price.lodgingCzk.toLocaleString('cs-CZ')} Kč</b></div><div><span>Úklid</span><b>{price.cleaningCzk.toLocaleString('cs-CZ')} Kč</b></div><div className="total"><span>Celkem k úhradě</span><b>{price.totalCzk.toLocaleString('cs-CZ')} Kč</b></div></div>}
    {online && <><label>Jméno a příjmení<input required minLength={2} value={name} onChange={(e) => setName(e.target.value)} /></label><label>E-mail<input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></label><label>Telefon<input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} /></label><label className="checkbox"><input type="checkbox" checked={acceptTerms} onChange={(e) => setAcceptTerms(e.target.checked)} required /> Souhlasím s obchodními a storno podmínkami.</label></>}
    {error && <p role="alert" className="error">{error}</p>}
    <button className="button" type="submit" disabled={!online || !price || loading}>{online ? loading ? 'Otevírám platbu…' : 'Rezervovat a zaplatit' : 'Online rezervace připravujeme'}</button>
  </form></section>
}
