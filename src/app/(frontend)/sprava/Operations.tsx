'use client'
import { useState } from 'react'

type Booking = { id: string; cabin_id: number; arrival: string; departure: string; guest_name: string | null; guest_email: string | null; guest_phone: string | null; adults: number; children: number; status: string; source: string; legacy_source: string | null; amount_czk: number; created_at: string }
type Block = { id: number; cabin_id: number; arrival: string; departure: string; note: string | null; created_at: string }
type Conflict = { id: number; cabin_id: number; arrival: string; departure: string; created_at: string }
export default function Operations({ bookings, blocks, conflicts, sources, cabins }: { bookings: Booking[]; blocks: Block[]; conflicts: Conflict[]; sources: { name: string; lastSuccessAt: string | null; lastError: string }[]; cabins: { id: number; name: string }[] }) {
  const [message, setMessage] = useState('')
  const name = (id: number) => cabins.find((c) => c.id === id)?.name || String(id)
  const cabinBookings = (id: number) => bookings.filter((booking) => booking.cabin_id === id)
  const cabinBlocks = (id: number) => blocks.filter((block) => block.cabin_id === id)
  const statusLabel: Record<string, string> = { confirmed: 'Potvrzená', held: 'Čeká na platbu', cancelled: 'Zrušená', refunded: 'Refundovaná', expired: 'Vypršelá', conflict: 'Kolize' }
  async function block(form: FormData) {
    const response = await fetch('/api/admin/blocks', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.fromEntries(form)) })
    const data = await response.json()
    setMessage(data.error || 'Termín byl zablokován.')
    if (response.ok) window.location.reload()
  }
  async function refund(booking: Booking) {
    const raw = window.prompt('Částka refundace v Kč. Po potvrzení se termín uvolní.', String(booking.amount_czk))
    if (raw === null) return
    const amountCzk = Number(raw)
    if (!Number.isInteger(amountCzk) || amountCzk < 0 || amountCzk > booking.amount_czk) { setMessage('Neplatná částka refundace.'); return }
    const response = await fetch(`/api/admin/bookings/${booking.id}/cancel`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ amountCzk }) })
    const data = await response.json()
    setMessage(data.error || 'Rezervace byla zrušena.')
    if (response.ok) window.location.reload()
  }
  return <div className="operations"><h2>Stav kalendářů</h2><div className="admin-grid">{sources.map((s) => <div key={s.name} className="admin-card"><b>{s.name}</b><p>Poslední úspěch: {s.lastSuccessAt ? new Date(s.lastSuccessAt).toLocaleString('cs-CZ') : 'zatím nikdy'}</p>{s.lastError && <p className="error">{s.lastError}</p>}</div>)}</div>{conflicts.length > 0 && <><h2>Kolize k prověření</h2>{conflicts.map((c) => <p className="error" key={c.id}>{name(c.cabin_id)} · {c.arrival} – {c.departure}</p>)}</>}
    <h2>Nová ruční blokace</h2><form className="block-form" action={block}><select name="cabinId" required>{cabins.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select><input name="arrival" type="date" required /><input name="departure" type="date" required /><input name="note" placeholder="Poznámka, např. e‑chalupy" /><button className="button">Zablokovat</button></form>{message && <p role="status">{message}</p>}
    <h2>Přehled podle chalupy</h2><div className="cabin-admin-grid">{cabins.map((cabin) => { const cabinRows = cabinBookings(cabin.id); const confirmed = cabinRows.filter((b) => b.status === 'confirmed').length; const held = cabinRows.filter((b) => b.status === 'held').length; const next = cabinRows.filter((b) => ['confirmed', 'held'].includes(b.status)).sort((a, b) => a.arrival.localeCompare(b.arrival))[0]; return <article className="cabin-admin-card" key={cabin.id}><h3>{cabin.name}</h3><div className="cabin-admin-stats"><span><b>{confirmed}</b> potvrzených</span><span><b>{held}</b> čeká na platbu</span><span><b>{cabinBlocks(cabin.id).length}</b> blokací</span></div>{next ? <p>Nejbližší termín: <strong>{next.arrival} – {next.departure}</strong><br />{next.guest_name || 'Bez jména'} · {next.amount_czk.toLocaleString('cs-CZ')} Kč</p> : <p>Žádná aktivní rezervace.</p>}<a href={`#chata-${cabin.id}`}>Otevřít kompletní přehled ↓</a></article> })}</div>
    {cabins.map((cabin) => <section className="cabin-admin-detail" id={`chata-${cabin.id}`} key={cabin.id}><h2>{cabin.name}</h2><div className="table-scroll"><table><thead><tr><th>Termín</th><th>Host a kontakt</th><th>Osoby</th><th>Stav / zdroj</th><th>Částka</th><th>Vytvořeno</th><th></th></tr></thead><tbody>{cabinBookings(cabin.id).map((b) => <tr key={b.id}><td><strong>{b.arrival} – {b.departure}</strong></td><td>{b.guest_name || '—'}<br />{b.guest_email || '—'}{b.guest_phone && <><br />{b.guest_phone}</>}</td><td>{b.adults + b.children} ({b.adults} dospělí, {b.children} děti)</td><td>{statusLabel[b.status] || b.status}<br /><small>{b.source}{b.legacy_source ? ` · ${b.legacy_source}` : ''}</small></td><td>{Number(b.amount_czk || 0).toLocaleString('cs-CZ')} Kč</td><td>{new Date(b.created_at).toLocaleDateString('cs-CZ')}</td><td>{b.status === 'confirmed' && b.source === 'website' && <button onClick={() => refund(b)}>Storno / refundace</button>}</td></tr>)}</tbody></table></div><h3>Ruční blokace a obsazenost</h3><div className="table-scroll"><table><thead><tr><th>Termín</th><th>Poznámka</th><th>Vytvořeno</th></tr></thead><tbody>{cabinBlocks(cabin.id).map((b) => <tr key={b.id}><td>{b.arrival} – {b.departure}</td><td>{b.note || '—'}</td><td>{new Date(b.created_at).toLocaleDateString('cs-CZ')}</td></tr>)}</tbody></table></div></section>)}
  </div>
}
