'use client'
import { useMemo, useState, type FormEvent } from 'react'
import type { Block, Booking, Cabin, ImportedEvent, OperationsData } from './types'

type Section = 'overview' | 'calendar' | 'bookings' | 'sources'
type Entry = { kind: 'booking'; item: Booking } | { kind: 'block'; item: Block } | { kind: 'portal'; item: ImportedEvent }
const localToday = new Date()
const today = `${localToday.getFullYear()}-${String(localToday.getMonth() + 1).padStart(2, '0')}-${String(localToday.getDate()).padStart(2, '0')}`
const statusNames: Record<string, string> = { confirmed: 'Potvrzená', held: 'Čeká na dokončení', cancelled: 'Zrušená', refunded: 'Vrácena', expired: 'Vypršela', conflict: 'Kolize' }
const sourceNames: Record<string, string> = { website: 'Web', manual: 'Ruční zápis', echalupy: 'e‑chalupy', airbnb: 'Airbnb', booking: 'Booking.com' }
const date = (value: string) => new Date(`${value.slice(0, 10)}T12:00:00`).toLocaleDateString('cs-CZ', { day: 'numeric', month: 'numeric', year: 'numeric' })
const dateTime = (value: string) => new Date(value).toLocaleString('cs-CZ', { dateStyle: 'short', timeStyle: 'short' })
const range = (arrival: string, departure: string) => `${date(arrival)} – ${date(departure)}`
const overlapsDay = (arrival: string, departure: string, day: string) => arrival <= day && day < departure
const addDay = (value: string) => { const d = new Date(`${value}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + 1); return d.toISOString().slice(0, 10) }
const monthDays = (month: string) => { const [year, index] = month.split('-').map(Number); const count = new Date(Date.UTC(year, index, 0)).getUTCDate(); return Array.from({ length: count }, (_, i) => `${month}-${String(i + 1).padStart(2, '0')}`) }
const shiftMonth = (month: string, step: number) => { const [year, index] = month.split('-').map(Number); return new Date(Date.UTC(year, index - 1 + step, 1)).toISOString().slice(0, 7) }

export default function OperationsClient({ data, initialSection = 'overview' }: { data: OperationsData; initialSection?: Section }) {
  const [section, setSection] = useState<Section>(initialSection)
  const [month, setMonth] = useState(today.slice(0, 7))
  const [cabinId, setCabinId] = useState<number | 'all'>('all')
  const [selectedDay, setSelectedDay] = useState(today)
  const [selectedCabinId, setSelectedCabinId] = useState<number | null>(null)
  const [selectedBooking, setSelectedBooking] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('all')
  const [source, setSource] = useState('all')
  const [form, setForm] = useState<'booking' | 'block' | null>(null)
  const [sourceForm, setSourceForm] = useState(false)
  const [editingSource, setEditingSource] = useState<OperationsData['sources'][number] | null>(null)
  const [sourceCabin, setSourceCabin] = useState(data.cabins[0]?.id || 0)
  const [formCabin, setFormCabin] = useState(data.cabins[0]?.id || 0)
  const [arrival, setArrival] = useState(today)
  const [departure, setDeparture] = useState(addDay(today))
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const days = useMemo(() => monthDays(month), [month])
  const shownCabins = data.cabins.filter((cabin) => cabinId === 'all' || cabin.id === cabinId)
  const activeBookings = data.bookings.filter((item) => item.status === 'confirmed' || item.status === 'held')
  const upcoming = activeBookings.filter((item) => item.departure > today).sort((a, b) => a.arrival.localeCompare(b.arrival))
  const selected = data.bookings.find((item) => item.id === selectedBooking)
  const matchingBookings = data.bookings.filter((item) => {
    if (cabinId !== 'all' && item.cabin_id !== cabinId) return false
    if (status !== 'all' && item.status !== status) return false
    if (source !== 'all' && item.source !== source) return false
    const text = `${item.guest_name || ''} ${item.guest_email || ''} ${item.guest_phone || ''} ${item.arrival} ${item.departure} ${item.id}`.toLocaleLowerCase('cs-CZ')
    return text.includes(query.toLocaleLowerCase('cs-CZ').trim())
  })
  const cabinName = (id: number) => data.cabins.find((item) => item.id === id)?.name || `Chalupa ${id}`
  const portalName = (sourceId: number) => data.sources.find((item) => item.id === sourceId)?.name || 'Portál'
  const entriesFor = (id: number, day: string): Entry[] => [
    ...activeBookings.filter((item) => item.cabin_id === id && overlapsDay(item.arrival, item.departure, day)).map((item): Entry => ({ kind: 'booking', item })),
    ...data.blocks.filter((item) => item.cabin_id === id && overlapsDay(item.arrival, item.departure, day)).map((item): Entry => ({ kind: 'block', item })),
    ...data.events.filter((item) => item.cabin_id === id && overlapsDay(item.arrival, item.departure, day)).map((item): Entry => ({ kind: 'portal', item })),
  ]
  const openForm = (type: 'booking' | 'block', id?: number, day?: string) => {
    setForm(type); setFormCabin(id || selectedCabinId || (cabinId === 'all' ? data.cabins[0]?.id || 0 : cabinId))
    setArrival(day || selectedDay); setDeparture(addDay(day || selectedDay)); setMessage('')
  }
  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const values = Object.fromEntries(new FormData(event.currentTarget))
    const body = form === 'booking' ? {
      cabinId: Number(values.cabinId), arrival: values.arrival, departure: values.departure,
      guestName: values.guestName, guestEmail: values.guestEmail, guestPhone: values.guestPhone,
      adults: Number(values.adults), children: Number(values.children), source: values.source,
      amountCzk: Number(values.amountCzk || 0), note: values.note,
    } : { cabinId: Number(values.cabinId), arrival: values.arrival, departure: values.departure, note: values.note }
    setBusy(true); setMessage('')
    try {
      const response = await fetch(form === 'booking' ? '/api/admin/manual-bookings' : '/api/admin/blocks', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Termín nelze uložit.')
      window.location.reload()
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Termín nelze uložit.') } finally { setBusy(false) }
  }
  const saveSource = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const values = Object.fromEntries(new FormData(event.currentTarget))
    setBusy(true); setMessage('')
    try {
      const response = await fetch(editingSource ? `/api/admin/calendar-sources/${editingSource.id}` : '/api/admin/calendar-sources', {
        method: editingSource ? 'PATCH' : 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editingSource ? { name: values.name, url: values.url, enabled: editingSource.enabled } : { cabinId: Number(values.cabinId), name: values.name, source: values.source, url: values.url }),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Zdroj nelze uložit.')
      window.location.reload()
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Zdroj nelze uložit.') } finally { setBusy(false) }
  }
  const refreshSource = async (id: number) => {
    setBusy(true); setMessage('')
    try {
      const response = await fetch(`/api/admin/calendar-sources/${id}/sync`, { method: 'POST' })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Kalendář se nepodařilo načíst.')
      window.location.reload()
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Kalendář se nepodařilo načíst.') } finally { setBusy(false) }
  }
  const editSource = (item: OperationsData['sources'][number]) => { setEditingSource(item); setSourceForm(true); setMessage('') }
  const toggleSource = async (item: OperationsData['sources'][number]) => {
    setBusy(true); setMessage('')
    try {
      const response = await fetch(`/api/admin/calendar-sources/${item.id}`, { method:'PATCH', headers:{'Content-Type':'application/json'}, body:JSON.stringify({ name:item.name, enabled:!item.enabled }) })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Stav zdroje nelze změnit.')
      window.location.reload()
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Stav zdroje nelze změnit.') } finally { setBusy(false) }
  }
  const deleteSource = async (item: OperationsData['sources'][number]) => {
    if (!window.confirm(`Opravdu odstranit iCal zdroj „${item.name}“? Importované termíny z tohoto zdroje se také odstraní.`)) return
    setBusy(true); setMessage('')
    try {
      const response = await fetch(`/api/admin/calendar-sources/${item.id}`, { method:'DELETE' })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Zdroj nelze odstranit.')
      window.location.reload()
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Zdroj nelze odstranit.') } finally { setBusy(false) }
  }
  const cancelManual = async (item: Booking) => {
    if (!window.confirm(`Zrušit ruční pobyt ${range(item.arrival, item.departure)}? Termín se uvolní.`)) return
    setBusy(true); setMessage('')
    try {
      const response = await fetch(`/api/admin/manual-bookings/${item.id}/cancel`, { method: 'POST' })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Rezervaci nelze zrušit.')
      window.location.reload()
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Rezervaci nelze zrušit.') } finally { setBusy(false) }
  }
  const removeBlock = async (item: Block) => {
    if (!window.confirm(`Odstranit blokaci ${range(item.arrival, item.departure)}? Termín se uvolní.`)) return
    setBusy(true); setMessage('')
    try {
      const response = await fetch(`/api/admin/blocks/${item.id}`, { method: 'DELETE' })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Blokaci nelze odstranit.')
      window.location.reload()
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Blokaci nelze odstranit.') } finally { setBusy(false) }
  }
  return <div className="nv-ops">
    <header className="nv-ops-header"><div><p className="nv-ops-eyebrow">Na Valachy / provoz</p><h1>Kalendář a rezervace</h1><p>Jeden přehled pobytů, ručních blokací a termínů z portálů.</p></div><div className="nv-ops-header-actions"><button type="button" className="nv-ops-button" onClick={() => openForm('booking')}>+ Zapsat pobyt</button><button type="button" className="nv-ops-button nv-ops-button-secondary" onClick={() => openForm('block')}>Blokovat termín</button></div></header>
    <nav className="nv-ops-tabs" aria-label="Provozní správa">{([['overview', 'Přehled'], ['calendar', 'Kalendář'], ['bookings', 'Rezervace'], ['sources', 'iCal zdroje']] as const).map(([value, label]) => <button key={value} type="button" className={section === value ? 'active' : ''} onClick={() => setSection(value)} aria-current={section === value ? 'page' : undefined}>{label}</button>)}</nav>
    {message && <div className="nv-ops-message" role="status">{message}</div>}
    {section === 'overview' && <div className="nv-ops-overview">
      <div className="nv-ops-metrics"><div><small>Dnešní příjezdy</small><strong>{activeBookings.filter((b) => b.arrival === today).length}</strong></div><div><small>Dnešní odjezdy</small><strong>{activeBookings.filter((b) => b.departure === today).length}</strong></div><div><small>Budoucí pobyty</small><strong>{upcoming.length}</strong></div><div><small>Kolize k prověření</small><strong>{data.conflicts.length}</strong></div></div>
      {(data.conflicts.length > 0 || data.sources.some((item) => item.lastError)) && <section className="nv-ops-alerts"><h2>Vyžaduje pozornost</h2>{data.conflicts.map((item) => <p key={`conflict-${item.id}`}>Kolize · {cabinName(item.cabin_id)} · {range(item.arrival, item.departure)}</p>)}{data.sources.filter((item) => item.lastError).map((item) => <p key={`source-${item.id}`}>iCal {item.name}: {item.lastError}</p>)}</section>}
      <div className="nv-ops-two"><section className="nv-ops-panel"><div className="nv-ops-panel-head"><h2>Nejbližší pobyty</h2><button onClick={() => setSection('bookings')}>Všechny rezervace →</button></div>{upcoming.slice(0, 8).length ? upcoming.slice(0, 8).map((item) => <button className="nv-ops-line" key={item.id} onClick={() => { setSelectedBooking(item.id); setSection('bookings') }}><span><strong>{item.guest_name || 'Bez jména'}</strong><small>{cabinName(item.cabin_id)} · {sourceNames[item.source] || item.source}</small></span><span>{range(item.arrival, item.departure)}</span></button>) : <p className="nv-ops-empty">Zatím nejsou zapsané žádné budoucí pobyty.</p>}</section>
      <section className="nv-ops-panel"><h2>Chalupy a kalendáře</h2>{data.cabins.map((cabin) => { const sources = data.sources.filter((source) => source.cabinId === cabin.id && source.enabled); return <div className="nv-ops-cabin-line" key={cabin.id}><strong>{cabin.name}</strong><span>{activeBookings.filter((b) => b.cabin_id === cabin.id && b.departure > today).length} aktivních pobytů</span><small>{sources.length ? sources.map((item) => `${item.name}: ${item.lastSuccessAt ? dateTime(item.lastSuccessAt) : 'nenačteno'}`).join(' · ') : 'Žádný iCal zdroj není nastavený'}</small></div> })}<button className="nv-ops-muted-link" onClick={() => setSection('sources')}>Spravovat iCal zdroje →</button></section></div>
    </div>}
    {section === 'calendar' && <section className="nv-ops-panel nv-ops-calendar-panel"><div className="nv-ops-toolbar"><div><h2>Obsazenost</h2><p>Den odjezdu je volný pro další příjezd.</p></div><div className="nv-ops-month-nav"><button onClick={() => { setMonth(shiftMonth(month, -1)); setSelectedDay(`${shiftMonth(month, -1)}-01`); setSelectedCabinId(null) }} aria-label="Předchozí měsíc">‹</button><strong>{new Date(`${month}-01T12:00:00`).toLocaleDateString('cs-CZ', { month: 'long', year: 'numeric' })}</strong><button onClick={() => { setMonth(shiftMonth(month, 1)); setSelectedDay(`${shiftMonth(month, 1)}-01`); setSelectedCabinId(null) }} aria-label="Další měsíc">›</button></div></div><div className="nv-ops-filter"><label>Chalupa <select value={cabinId} onChange={(event) => setCabinId(event.target.value === 'all' ? 'all' : Number(event.target.value))}><option value="all">Všechny chalupy</option>{data.cabins.map((cabin) => <option key={cabin.id} value={cabin.id}>{cabin.name}</option>)}</select></label><span className="nv-ops-legend"><i className="booked" /> Pobyt <i className="held" /> Čeká <i className="portal" /> Portál <i className="blocked" /> Blokace</span></div>
      <div className="nv-ops-timeline-scroll"><div className="nv-ops-timeline" style={{ gridTemplateColumns: `180px repeat(${days.length}, minmax(44px, 1fr))` }}><div className="nv-ops-timeline-label">Chalupa</div>{days.map((day) => <div key={day} className={`nv-ops-day-head ${day === today ? 'today' : ''}`}><b>{day.slice(-2)}</b><small>{new Date(`${day}T12:00:00`).toLocaleDateString('cs-CZ', { weekday: 'short' })}</small></div>)}{shownCabins.map((cabin) => <div className="nv-ops-timeline-row" key={cabin.id} style={{ display: 'contents' }}><div className="nv-ops-timeline-label cabin">{cabin.name}</div>{days.map((day) => { const entries = entriesFor(cabin.id, day); const type = entries.some((entry) => entry.kind === 'booking' && entry.item.status === 'confirmed') ? 'booked' : entries.some((entry) => entry.kind === 'booking') ? 'held' : entries.some((entry) => entry.kind === 'block') ? 'blocked' : entries.some((entry) => entry.kind === 'portal') ? 'portal' : ''; return <button key={`${cabin.id}-${day}`} type="button" className={`nv-ops-day ${type} ${selectedDay === day && selectedCabinId === cabin.id ? 'selected' : ''}`} title={`${cabin.name}, ${date(day)}: ${entries.length ? `${entries.length} záznamů` : 'volno'}`} onClick={() => { setSelectedDay(day); setSelectedCabinId(cabin.id) }}>{entries.length > 1 ? entries.length : entries.length ? '•' : ''}</button> })}</div>)}</div></div>
      <div className="nv-ops-day-detail"><div className="nv-ops-panel-head"><div><h3>{date(selectedDay)}</h3><p>{selectedCabinId === null ? 'Vyberte chalupu v kalendáři.' : cabinName(selectedCabinId)}</p></div>{selectedCabinId !== null && <div><button onClick={() => openForm('booking', selectedCabinId, selectedDay)}>+ Pobyt</button><button onClick={() => openForm('block', selectedCabinId!, selectedDay)}>+ Blokace</button></div>}</div>{selectedCabinId !== null && (entriesFor(selectedCabinId, selectedDay).length ? entriesFor(selectedCabinId, selectedDay).map((entry) => <div className="nv-ops-entry" key={`${entry.kind}-${entry.item.id}`}><span className={`nv-ops-source ${entry.kind}`}>{entry.kind === 'booking' ? sourceNames[entry.item.source] || entry.item.source : entry.kind === 'portal' ? portalName(entry.item.source_id) : 'Ruční blokace'}</span><strong>{entry.kind === 'booking' ? entry.item.guest_name || 'Bez jména' : entry.kind === 'portal' ? 'Obsazeno na portálu' : entry.item.note || 'Obsazeno'}</strong><span>{range(entry.item.arrival, entry.item.departure)}</span>{entry.kind === 'booking' && <button onClick={() => { setSelectedBooking(entry.item.id); setSection('bookings') }}>Detail →</button>}{entry.kind === 'block' && <button disabled={busy} onClick={() => removeBlock(entry.item)}>Odstranit</button>}</div>) : <p className="nv-ops-empty">Tento den je volný.</p>)}</div>
    </section>}
    {section === 'bookings' && <section className="nv-ops-panel"><div className="nv-ops-panel-head"><div><h2>Rezervace</h2><p>Webové a ručně zapsané pobyty včetně historie.</p></div><span>{matchingBookings.length} záznamů</span></div><div className="nv-ops-booking-filters"><label>Hledat <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Host, e-mail, termín…" /></label><label>Chalupa <select value={cabinId} onChange={(event) => setCabinId(event.target.value === 'all' ? 'all' : Number(event.target.value))}><option value="all">Všechny</option>{data.cabins.map((cabin) => <option key={cabin.id} value={cabin.id}>{cabin.name}</option>)}</select></label><label>Stav <select value={status} onChange={(event) => setStatus(event.target.value)}><option value="all">Všechny</option>{Object.entries(statusNames).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label><label>Zdroj <select value={source} onChange={(event) => setSource(event.target.value)}><option value="all">Všechny</option>{[...new Set(data.bookings.map((item) => item.source))].map((value) => <option key={value} value={value}>{sourceNames[value] || value}</option>)}</select></label></div><div className="nv-ops-table-scroll"><table><thead><tr><th>Termín</th><th>Chalupa</th><th>Host</th><th>Zdroj</th><th>Stav</th><th></th></tr></thead><tbody>{matchingBookings.map((item) => <tr key={item.id}><td>{range(item.arrival, item.departure)}</td><td>{cabinName(item.cabin_id)}</td><td><strong>{item.guest_name || 'Bez jména'}</strong><small>{item.guest_email || item.guest_phone || ''}</small></td><td>{sourceNames[item.source] || item.source}</td><td><span className={`nv-ops-state ${item.status}`}>{statusNames[item.status] || item.status}</span></td><td><button onClick={() => setSelectedBooking(item.id)}>Otevřít →</button></td></tr>)}</tbody></table>{!matchingBookings.length && <p className="nv-ops-empty">Pro zvolené filtry nejsou žádné rezervace.</p>}</div></section>}
    {section === 'sources' && <section className="nv-ops-panel"><div className="nv-ops-panel-head"><div><h2>iCal zdroje</h2><p>Importované kalendáře Airbnb, Booking.com a e‑chalup pro jednotlivé chalupy.</p></div><button className="nv-ops-button" onClick={() => { setEditingSource(null); setSourceForm(true); setMessage('') }}>+ Přidat zdroj</button></div><div className="nv-ops-source-list">{data.cabins.map((cabin) => <div className="nv-ops-source-group" key={cabin.id}><h3>{cabin.name}</h3>{data.sources.filter((item) => item.cabinId === cabin.id).length ? data.sources.filter((item) => item.cabinId === cabin.id).map((item) => <div className="nv-ops-source-row" key={item.id}><div><strong>{item.name}</strong><small>{sourceNames[item.source] || item.source} · {item.enabled ? 'Zapnuto' : 'Vypnuto'}</small></div><span className={item.lastError ? 'nv-ops-sync-error' : ''}>{item.lastError ? `Chyba: ${item.lastError}` : item.lastSuccessAt ? `Načteno ${dateTime(item.lastSuccessAt)}` : 'Čeká na první načtení'}</span><div className="nv-ops-source-actions"><button type="button" disabled={busy || !item.enabled} onClick={() => refreshSource(item.id)}>Načíst nyní</button><button type="button" disabled={busy} onClick={() => editSource(item)}>Přejmenovat</button><button type="button" disabled={busy} onClick={() => toggleSource(item)}>{item.enabled ? 'Vypnout' : 'Zapnout'}</button><button type="button" disabled={busy} onClick={() => deleteSource(item)}>Odebrat</button></div></div>) : <p className="nv-ops-empty">Žádný iCal zdroj.</p>}</div>)}</div><p className="nv-ops-source-note">Nový zdroj se načte hned po přidání. Později ho lze znovu načíst tlačítkem; na serveru musí navíc běžet pravidelná synchronizace.</p></section>}
    {selected && section === 'bookings' && <div className="nv-ops-overlay" onClick={() => setSelectedBooking(null)}><aside className="nv-ops-drawer" role="dialog" aria-modal="true" aria-label="Detail rezervace" onClick={(event) => event.stopPropagation()}><button className="nv-ops-close" onClick={() => setSelectedBooking(null)} aria-label="Zavřít">×</button><p className="nv-ops-eyebrow">Rezervace</p><h2>{selected.guest_name || 'Bez jména'}</h2><p>{cabinName(selected.cabin_id)} · {range(selected.arrival, selected.departure)}</p><span className={`nv-ops-state ${selected.status}`}>{statusNames[selected.status] || selected.status}</span><dl><dt>Zdroj</dt><dd>{sourceNames[selected.source] || selected.source}</dd><dt>Hosté</dt><dd>{selected.adults} dospělí · {selected.children} děti</dd><dt>E-mail</dt><dd>{selected.guest_email ? <a href={`mailto:${selected.guest_email}`}>{selected.guest_email}</a> : 'Neuveden'}</dd><dt>Telefon</dt><dd>{selected.guest_phone ? <a href={`tel:${selected.guest_phone}`}>{selected.guest_phone}</a> : 'Neuveden'}</dd><dt>Poznámka</dt><dd>{selected.admin_note || 'Bez poznámky'}</dd><dt>Zapsáno</dt><dd>{dateTime(selected.created_at)}</dd>{selected.status === 'held' && selected.hold_expires_at && <><dt>Blokace vyprší</dt><dd>{dateTime(selected.hold_expires_at)}</dd></>}</dl>{selected.status === 'confirmed' && ['manual', 'echalupy'].includes(selected.source) && <button className="nv-ops-danger" disabled={busy} onClick={() => cancelManual(selected)}>Zrušit ruční rezervaci</button>}<p className="nv-ops-help">Webové rezervace se potvrzují pouze ověřením platby. Jejich storno se bude spravovat v platební části.</p></aside></div>}
    {sourceForm && <div className="nv-ops-overlay" onClick={() => { setSourceForm(false); setEditingSource(null) }}><div className="nv-ops-form-dialog" role="dialog" aria-modal="true" aria-label={editingSource ? 'Upravit iCal zdroj' : 'Přidat iCal zdroj'} onClick={(event) => event.stopPropagation()}><button className="nv-ops-close" onClick={() => { setSourceForm(false); setEditingSource(null) }} aria-label="Zavřít">×</button><p className="nv-ops-eyebrow">Synchronizace</p><h2>{editingSource ? 'Upravit iCal zdroj' : 'Přidat iCal zdroj'}</h2><p>{editingSource ? 'Aktualizujte název nebo soukromý odkaz kalendáře.' : 'Vložte adresu iCal exportu kalendáře z vybraného portálu.'}</p><form onSubmit={saveSource}>{!editingSource && <><label>Chalupa <select name="cabinId" value={sourceCabin} onChange={(event) => setSourceCabin(Number(event.target.value))} required>{data.cabins.map((cabin) => <option key={cabin.id} value={cabin.id}>{cabin.name}</option>)}</select></label><label>Portál <select name="source" required><option value="airbnb">Airbnb</option><option value="booking">Booking.com</option><option value="echalupy">e‑chalupy</option></select></label></>}<label>Název zdroje <input name="name" required maxLength={120} defaultValue={editingSource?.name} placeholder="Např. Airbnb – hlavní nabídka" /></label><label>Soukromá iCal adresa <input name="url" type="url" required defaultValue={editingSource?.url} placeholder="https://…" autoComplete="off" /></label><p className="nv-ops-help">Použijte odkaz na iCal soubor (.ics) z nastavení portálu, ne veřejnou stránku nabídky ani HTML kalendář pro vložení na web.</p>{message && <p role="alert" className="nv-ops-message">{message}</p>}<button type="submit" className="nv-ops-button" disabled={busy}>{busy ? 'Ukládám…' : editingSource ? 'Uložit zdroj' : 'Přidat zdroj'}</button></form></div></div>}
    {form && <div className="nv-ops-overlay" onClick={() => setForm(null)}><div className="nv-ops-form-dialog" role="dialog" aria-modal="true" aria-label={form === 'booking' ? 'Nový pobyt' : 'Nová blokace'} onClick={(event) => event.stopPropagation()}><button className="nv-ops-close" onClick={() => setForm(null)} aria-label="Zavřít">×</button><p className="nv-ops-eyebrow">Kalendář</p><h2>{form === 'booking' ? 'Zapsat pobyt' : 'Blokovat termín'}</h2><p>{form === 'booking' ? 'Pro rezervaci domluvenou mimo web. Termín se ihned označí jako obsazený.' : 'Pro údržbu nebo jiný termín bez hosta.'}</p><form onSubmit={save}><label>Chalupa <select name="cabinId" value={formCabin} onChange={(event) => setFormCabin(Number(event.target.value))} required>{data.cabins.map((cabin) => <option key={cabin.id} value={cabin.id}>{cabin.name}</option>)}</select></label><div className="nv-ops-form-dates"><label>Příjezd <input type="date" name="arrival" value={arrival} onChange={(event) => setArrival(event.target.value)} required /></label><label>Odjezd <input type="date" name="departure" value={departure} min={addDay(arrival)} onChange={(event) => setDeparture(event.target.value)} required /></label></div>{form === 'booking' && <><label>Zdroj <select name="source"><option value="echalupy">e‑chalupy</option><option value="manual">Telefon / e-mail / jiný</option></select></label><label>Jméno hosta <input name="guestName" required maxLength={200} /></label><div className="nv-ops-form-dates"><label>E-mail <input name="guestEmail" type="email" /></label><label>Telefon <input name="guestPhone" type="tel" /></label></div><div className="nv-ops-form-dates"><label>Dospělí <input name="adults" type="number" min={1} max={data.cabins.find((c) => c.id === formCabin)?.capacity || 99} defaultValue={1} required /></label><label>Děti <input name="children" type="number" min={0} defaultValue={0} required /></label></div><label>Sjednaná cena v Kč (volitelné) <input name="amountCzk" type="number" min={0} defaultValue={0} /></label></>}<label>Poznámka <textarea name="note" rows={3} maxLength={form === 'booking' ? 2000 : 500} placeholder={form === 'booking' ? 'Dohoda s hostem, informace k pobytu…' : 'Např. údržba nebo pobyt majitele'} /></label>{message && <p role="alert" className="nv-ops-message">{message}</p>}<button type="submit" className="nv-ops-button" disabled={busy || departure <= arrival}>{busy ? 'Ukládám…' : form === 'booking' ? 'Zapsat rezervaci' : 'Zablokovat termín'}</button></form></div></div>}
  </div>
}
