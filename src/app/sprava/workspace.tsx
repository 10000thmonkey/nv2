'use client'
import { useMemo, useState, type FormEvent } from 'react'
import OperationsClient from '@/admin/OperationsClient'
import type { OperationsData } from '@/admin/types'
import GalleryManager from './GalleryManager'
import { cabinGalleries } from '@/data/cabin-galleries'
import { roomGalleries } from '@/data/room-galleries'

type Section = 'home' | 'operations' | 'sources' | 'payments' | 'cabins' | 'reviews' | 'tips' | 'content'
type ContentRow = { id: number; legacyId: number; kind: string; title: string; slug: string; excerpt: string; html: string; featuredImage: string; meta: Record<string, string> }
type CabinRow = { id: number; name: string; slug: string; location: string; capacity: number; bedrooms: number; description: string; nightPriceCzk: number; cleaningFeeCzk: number; minimumNights: number; meteredChargesNote: string; onlineBookingEnabled: boolean }
type TransactionRow = { id: string; cabin_id: number; guest_name: string | null; guest_email: string | null; arrival: string; departure: string; status: string; amount_czk: number; source: string; created_at: string; stripe_payment_intent_id: string; refunded_czk: number; refunded_at: string | null }
const nav: Array<[Section, string, string]> = [['home','Přehled','⌂'],['operations','Kalendář a rezervace','▦'],['sources','Synchronizace iCal','↻'],['payments','Platby a transakce','↕'],['cabins','Ubytování','⌂'],['reviews','Recenze','★'],['tips','Tipy na výlety','↗'],['content','Obsah webu','▤']]
const sectionTitles: Record<Section,string> = { home:'Přehled',operations:'Kalendář a rezervace',sources:'Synchronizace iCal',payments:'Platby a transakce',cabins:'Ubytování',reviews:'Recenze',tips:'Tipy na výlety',content:'Obsah webu' }
const formatMoney = (amount: number) => `${amount.toLocaleString('cs-CZ')} Kč`
const excerpt = (text: string, size = 150) => text.replace(/<[^>]*>/g, '').replace(/\s+/g,' ').slice(0,size)
const photoList = (stored: string | undefined, fallback: string[] = []) => {
  const values = (stored || '').split(/[\n,]+/).map((value) => value.trim()).filter((value) => Boolean(value) && !/^\d+$/.test(value))
  return values.length ? values : fallback
}

export default function AdminWorkspace({ email, ops, content, cabins, transactions }: { email: string; ops: OperationsData; content: ContentRow[]; cabins: CabinRow[]; transactions: TransactionRow[] }) {
  const [section, setSection] = useState<Section>('home')
  const [selected, setSelected] = useState<ContentRow | null>(null)
  const [selectedCabin, setSelectedCabin] = useState<CabinRow | null>(null)
  const [detailCabinId, setDetailCabinId] = useState<number | null>(null)
  const [selectedTransaction, setSelectedTransaction] = useState<TransactionRow | null>(null)
  const [query, setQuery] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [refundMessage, setRefundMessage] = useState('')
  const active = ops.bookings.filter((b) => ['confirmed','held'].includes(b.status))
  const today = new Date().toLocaleDateString('sv-SE')
  const upcoming = active.filter((b) => b.departure > today).sort((a,b) => a.arrival.localeCompare(b.arrival))
  const reviewRows = content.filter((item) => item.kind === 'reviews')
  const tipRows = content.filter((item) => item.kind === 'tips')
  const pageRows = content.filter((item) => ['page','experience'].includes(item.kind))
  const visibleContent = useMemo(() => {
    const rows = section === 'reviews' ? reviewRows : section === 'tips' ? tipRows : pageRows
    const q = query.toLocaleLowerCase('cs-CZ').trim()
    return rows.filter((item) => `${item.title} ${item.slug} ${item.excerpt}`.toLocaleLowerCase('cs-CZ').includes(q))
  }, [section, query, content])

  const [mailBusy, setMailBusy] = useState(false)
  async function sendTestEmail() {
    setMailBusy(true); setNotice('')
    try {
      const response = await fetch('/api/admin/test-email', { method: 'POST' })
      const result = await response.json().catch(() => ({}))
      setNotice(response.ok ? `Zkušební e-mail odeslán na ${result.to}. Zkontrolujte schránku (i spam).` : result.error || 'E-mail se nepodařilo odeslat.')
    } catch { setNotice('E-mail se nepodařilo odeslat.') } finally { setMailBusy(false) }
  }

  async function logout() {
    await fetch('/api/users/logout', { method: 'POST' }).catch(() => null)
    window.location.assign('/sprava')
  }
  async function saveContent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!selected) return
    const values = Object.fromEntries(new FormData(event.currentTarget))
    const meta = { ...selected.meta }
    if (selected.kind === 'reviews') {
      meta.text = String(values.reviewText || '')
      meta.source = String(values.source || '')
      meta.rating = String(values.rating || '5')
      meta.homepage = values.homepage === 'on' ? '1' : '0'
    }
    if (selected.kind === 'rooms') {
      meta.gallery = String(values.gallery || '')
      meta.foto = String(values.roomPhoto || '')
    }
    if (selected.kind === 'accomodation') {
      meta.desc_short = String(values.excerpt || '')
      meta.gallery = String(values.gallery || '')
      meta.desc_long = String(values.longDescription || '')
      meta.photo = String(values.featuredImage || '')
    }
    setBusy(true); setNotice('')
    try {
      const response = await fetch(selected.id ? `/api/admin/content/${selected.id}` : '/api/admin/content', { method: selected.id ? 'PATCH' : 'POST', headers: { 'Content-Type':'application/json' }, body: JSON.stringify({ ...(selected.id ? {} : { kind:selected.kind, slug:values.slug }), title: values.title, excerpt: values.excerpt ?? selected.excerpt, html: values.html ?? selected.html, featuredImage: values.featuredImage ?? selected.featuredImage, meta }) })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Změny se nepodařilo uložit.')
      setNotice('Změny byly uloženy.'); setSelected(null); window.location.reload()
    } catch (reason) { setNotice(reason instanceof Error ? reason.message : 'Změny se nepodařilo uložit.') } finally { setBusy(false) }
  }
  async function saveCabin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!selectedCabin) return
    const values = Object.fromEntries(new FormData(event.currentTarget))
    const body = { name: values.name, location: values.location, description: values.description, meteredChargesNote: values.meteredChargesNote, capacity: Number(values.capacity), bedrooms: Number(values.bedrooms), nightPriceCzk: Number(values.nightPriceCzk), cleaningFeeCzk: Number(values.cleaningFeeCzk), minimumNights: Number(values.minimumNights) }
    setBusy(true); setNotice('')
    try {
      const response = await fetch(`/api/admin/cabins/${selectedCabin.id}`, { method:'PATCH', headers:{'Content-Type':'application/json'}, body:JSON.stringify(body) })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Údaje se nepodařilo uložit.')
      setSelectedCabin(null); window.location.reload()
    } catch (reason) { setNotice(reason instanceof Error ? reason.message : 'Údaje se nepodařilo uložit.') } finally { setBusy(false) }
  }
  async function refundTransaction(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!selectedTransaction) return
    const values = Object.fromEntries(new FormData(event.currentTarget))
    const amountCzk = Number(values.amountCzk)
    setBusy(true); setRefundMessage('')
    try {
      const response = await fetch(`/api/admin/bookings/${selectedTransaction.id}/cancel`, { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({ amountCzk }) })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Storno se nepodařilo provést.')
      setSelectedTransaction(null); window.location.reload()
    } catch (reason) { setRefundMessage(reason instanceof Error ? reason.message : 'Storno se nepodařilo provést.') } finally { setBusy(false) }
  }

  const selectedCabinSlug = cabins.find((cabin) => cabin.id === detailCabinId)?.slug || ''
  const selectedGalleryFallback = selected?.kind === 'rooms'
    ? roomGalleries[selectedCabinSlug]?.[selected.title] || (selected.meta.foto ? [selected.meta.foto] : [])
    : selected?.kind === 'accomodation' ? cabinGalleries[selected.slug] || [] : []
  const selectedCoverFallback = selected?.kind === 'rooms' ? selected.meta.foto || selectedGalleryFallback[0] || '' : selected?.meta.photo || selected?.featuredImage || ''

  return <div className="admin-shell">
    <aside className="admin-sidebar"><a className="admin-brand" href="/"><img src="/media/Logo-navalachy-Modre.svg" alt="Na Valachy"/><span>PROVOZNÍ SPRÁVA</span></a><div className="admin-nav-label">PRACOVNÍ PROSTOR</div><nav>{nav.map(([id,label,icon])=><button key={id} className={section===id?'active':''} onClick={()=>{setSection(id);if(id==='cabins')setDetailCabinId(null);setQuery('');setNotice('')}}><span className="admin-nav-icon">{icon}</span>{label}{id==='sources'&&ops.sources.some((s)=>s.lastError)?<i className="admin-nav-alert"/>:null}</button>)}</nav><div className="admin-sidebar-bottom"><span className="admin-avatar">{email.slice(0,1).toUpperCase()}</span><div><strong>{email}</strong><small>Majitel</small></div><button title="Odhlásit se" onClick={logout}>↗</button></div></aside>
    <main className="admin-main"><header className="admin-topbar"><div><span>Na Valachy</span><b>/</b><strong>{sectionTitles[section]}</strong></div><div className="admin-top-actions"><a href="/" target="_blank">Zobrazit web ↗</a><button onClick={()=>window.location.reload()} aria-label="Obnovit">↻</button></div></header><div className="admin-page">
      {notice&&<div className="admin-notice" role="status">{notice}</div>}
      {section==='home'&&<><div className="admin-page-title"><div><p className="admin-kicker">{new Date().toLocaleDateString('cs-CZ',{weekday:'long',day:'numeric',month:'long',year:'numeric'})}</p><h1>Dobrý den</h1><p>Tady je aktuální přehled ubytování a provozu.</p></div><div className="admin-title-actions"><button className="admin-outline" disabled={mailBusy} onClick={sendTestEmail}>{mailBusy?'Odesílám…':'Poslat zkušební e-mail'}</button><button className="admin-primary" onClick={()=>setSection('operations')}>Otevřít kalendář <span>→</span></button></div></div><div className="admin-stat-grid"><article><span>Aktivní rezervace</span><strong>{active.length}</strong><small>napříč všemi chalupami</small></article><article><span>Nejbližší příjezd</span><strong>{upcoming[0]?new Date(`${upcoming[0].arrival}T12:00:00`).toLocaleDateString('cs-CZ',{day:'numeric',month:'short'}):'—'}</strong><small>{upcoming[0]?.guest_name||'Žádný nadcházející pobyt'}</small></article><article><span>iCal kalendáře</span><strong>{ops.sources.filter(s=>s.enabled).length}<em> / {ops.sources.length}</em></strong><small>{ops.sources.some(s=>s.lastError)?'Některý zdroj hlásí chybu':'aktivní propojení s portály'}</small></article><article className={ops.conflicts.length?'attention':''}><span>Vyžaduje pozornost</span><strong>{ops.conflicts.length+ops.sources.filter(s=>s.lastError).length}</strong><small>{ops.conflicts.length?'Kolize termínů k prověření':'Kalendáře bez nahlášených chyb'}</small></article></div><div className="admin-columns"><section className="admin-card"><div className="admin-card-heading"><div><h2>Nejbližší pobyty</h2><p>Aktuální příjezdy do vašich chalup</p></div><button onClick={()=>setSection('operations')}>Všechny →</button></div>{upcoming.slice(0,5).map(b=><div className="admin-stay" key={b.id}><div className="admin-date-chip"><b>{new Date(`${b.arrival}T12:00:00`).toLocaleDateString('cs-CZ',{day:'numeric'})}</b><small>{new Date(`${b.arrival}T12:00:00`).toLocaleDateString('cs-CZ',{month:'short'})}</small></div><div><strong>{b.guest_name||'Host'}</strong><small>{ops.cabins.find(c=>c.id===b.cabin_id)?.name} · {b.adults+b.children} hosté</small></div><span>{b.departure.slice(5).replace('-','.')}. odjezd</span></div>)}{!upcoming.length&&<p className="admin-empty">Žádné nadcházející pobyty.</p>}</section><section className="admin-card"><div className="admin-card-heading"><div><h2>Vaše chalupy</h2><p>Rychlý přehled obsazenosti a cen</p></div><button onClick={()=>setSection('cabins')}>Ceník →</button></div>{cabins.map(c=><button className="admin-cabin-summary" key={c.id} onClick={()=>{setSelectedCabin(c);setSection('cabins')}}><span><strong>{c.name}</strong><small>{c.location}</small></span><b>{formatMoney(c.nightPriceCzk)}<small>/ noc</small></b></button>)}</section></div>{(ops.conflicts.length>0||ops.sources.some(s=>s.lastError))&&<section className="admin-warning"><b>Potřebuje vaši pozornost</b>{ops.conflicts.map(c=><p key={c.id}>Kolize · {ops.cabins.find(x=>x.id===c.cabin_id)?.name} · {c.arrival}–{c.departure}</p>)}{ops.sources.filter(s=>s.lastError).map(s=><p key={s.id}>iCal {s.name} · {s.lastError}</p>)}</section>}</>}
      {section==='operations'&&<OperationsClient key="calendar" data={ops} initialSection="calendar"/>}
      {section==='sources'&&<OperationsClient key="sources" data={ops} initialSection="sources"/>}
      {section==='payments'&&<><div className="admin-page-title"><div><p className="admin-kicker">Stripe</p><h1>Platby a transakce</h1><p>Zaplatily se pouze rezervace s ověřenou platbou. Refundace zároveň uvolní termín.</p></div></div><div className="admin-stat-grid admin-payment-stats"><article><span>Celkem přijato</span><strong>{formatMoney(transactions.reduce((sum,t)=>sum+Number(t.amount_czk||0),0))}</strong><small>úspěšně zaplacené rezervace</small></article><article><span>Vráceno hostům</span><strong>{formatMoney(transactions.reduce((sum,t)=>sum+Number(t.refunded_czk||0),0))}</strong><small>zaznamenané refundace</small></article><article><span>Počet transakcí</span><strong>{transactions.length}</strong><small>Stripe platby</small></article><article><span>Čeká na platbu</span><strong>{ops.bookings.filter(b=>b.status==='held').length}</strong><small>dočasné rezervace ve 30minutové lhůtě</small></article></div><div className="admin-list-toolbar"><label className="admin-search"><span>⌕</span><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Hledat hosta, e-mail nebo chalupu…"/></label><span>Platby jsou potvrzené webhookem Stripe</span></div><div className="admin-table-wrap"><table><thead><tr><th>Datum</th><th>Host</th><th>Chalupa a termín</th><th>Zaplatil</th><th>Vráceno</th><th>Stav</th><th></th></tr></thead><tbody>{transactions.filter(t=>`${t.guest_name||''} ${t.guest_email||''} ${cabins.find(c=>c.id===t.cabin_id)?.name||''}`.toLocaleLowerCase('cs-CZ').includes(query.toLocaleLowerCase('cs-CZ').trim())).map(t=><tr key={t.id}><td>{new Date(t.created_at).toLocaleDateString('cs-CZ')}</td><td><b>{t.guest_name||'Host'}</b><small>{t.guest_email||'—'}</small></td><td><b>{cabins.find(c=>c.id===t.cabin_id)?.name||'Chalupa'}</b><small>{t.arrival} – {t.departure}</small></td><td>{formatMoney(Number(t.amount_czk))}</td><td>{formatMoney(Number(t.refunded_czk||0))}</td><td><span className={`admin-payment-status ${t.status}`}>{t.status==='confirmed'?'Zaplaceno':t.status==='refunded'?'Vráceno':'Zrušeno'}</span></td><td>{t.status==='confirmed'&&<button className="admin-table-action" onClick={()=>{setSelectedTransaction(t);setRefundMessage('')}}>Storno / refundace</button>}</td></tr>)}</tbody></table>{!transactions.length&&<p className="admin-empty">Zatím nejsou evidované Stripe transakce.</p>}</div></>}
      {section==='cabins'&&<>
        {detailCabinId===null?<>
          <div className="admin-page-title"><div><p className="admin-kicker">Prezentace a ceny</p><h1>Ubytování</h1><p>Vyberte chatu, jejíž prezentaci a nastavení chcete spravovat.</p></div></div>
          <div className="admin-stay-links">{cabins.map(c=><button className="admin-stay-link" key={c.id} onClick={()=>setDetailCabinId(c.id)}><span className="admin-cabin-symbol">⌂</span><span><strong>{c.name}</strong><small>{c.location}</small></span><b aria-hidden="true">→</b></button>)}</div>
        </>:(()=>{
          const c=cabins.find(item=>item.id===detailCabinId)
          if(!c)return <div className="admin-empty">Ubytování nebylo nalezeno. <button className="admin-table-action" onClick={()=>setDetailCabinId(null)}>Zpět</button></div>
          const lodging=content.find(item=>item.kind==='accomodation'&&item.slug===c.slug)
          const rooms=content.filter(item=>item.kind==='rooms'&&lodging&&(item.meta.accomodation===String(lodging.legacyId)||item.meta.ubytovani===String(lodging.legacyId)))
          const photoUrl=(file:string)=>`/media/${file.split('/').map(encodeURIComponent).join('/')}`
          const cabinPhotos=photoList(lodging?.meta.gallery,cabinGalleries[c.slug]||[])
          const roomPhotos=(room:ContentRow)=>photoList(room.meta.gallery,roomGalleries[c.slug]?.[room.title]||(room.meta.foto?[room.meta.foto]:[]))
          return <>
            <button className="admin-back-link" onClick={()=>setDetailCabinId(null)}>← Zpět na Ubytování</button>
            <div className="admin-page-title admin-detail-title"><div><p className="admin-kicker">Ubytování · detail</p><h1>{c.name}</h1><p>{c.location} · až {c.capacity} hostů · {c.bedrooms} ložnice</p></div><button className="admin-outline" onClick={()=>setSelectedCabin(c)}>Upravit základní údaje a ceny</button></div>
            <section className="admin-detail-card"><div className="admin-card-heading"><div><h2>Ceník a kapacita</h2><p>Nastavení rezervace této chaty</p></div><span className={c.onlineBookingEnabled?'admin-pill on':'admin-pill'}>{c.onlineBookingEnabled?'Online rezervace':'Přijímá poptávky'}</span></div><div className="admin-detail-facts"><div><small>Za noc</small><strong>{formatMoney(c.nightPriceCzk)}</strong></div><div><small>Úklid</small><strong>{formatMoney(c.cleaningFeeCzk)}</strong></div><div><small>Minimální pobyt</small><strong>{c.minimumNights} noci</strong></div><div><small>Kapacita</small><strong>{c.capacity} hostů</strong></div><div><small>Ložnice</small><strong>{c.bedrooms}</strong></div></div><p className="admin-detail-note">{c.meteredChargesNote||'Bez dalších poznámek k doplatkům.'}</p></section>
            <section className="admin-detail-card"><div className="admin-card-heading"><div><h2>Prezentace chaty</h2><p>Popis a fotografie zobrazené na webu</p></div>{lodging&&<button className="admin-outline" onClick={()=>setSelected(lodging)}>Upravit prezentaci</button>}</div>{lodging?<><p className="admin-detail-description">{lodging.meta.desc_short||lodging.excerpt||'Krátký popis není vyplněný.'}</p>{lodging.meta.desc_long||lodging.html?<div className="admin-detail-description">{excerpt(lodging.meta.desc_long||lodging.html,10000)}</div>:null}<div className="admin-photo-strip">{[lodging.meta.photo||lodging.featuredImage,...cabinPhotos].filter(Boolean).map((file,index)=><figure key={`${file}-${index}`}><img src={photoUrl(file)} alt=""/><figcaption>{file}</figcaption></figure>)}</div></>:<p className="admin-empty">Prezentace chaty zatím není v obsahu webu.</p>}</section>
            <section className="admin-detail-card"><div className="admin-card-heading"><div><h2>Pokoje a galerie</h2><p>{rooms.length} místností v detailu této chaty</p></div></div>{rooms.length?rooms.map(room=>{const photos=roomPhotos(room);return <article className="admin-detail-room" key={room.id}><div className="admin-detail-room-heading"><div><h3>{room.title}</h3><p>{excerpt(room.html,350)}</p><small>{photos.length} fotografií</small></div><button className="admin-outline" onClick={()=>setSelected(room)}>Upravit pokoj a fotografie</button></div><div className="admin-photo-strip">{photos.map((file,index)=><figure key={`${room.id}-${file}-${index}`}><img src={photoUrl(file)} alt=""/><figcaption>{file}</figcaption></figure>)}</div></article>}) : <p className="admin-empty">K této chatě nejsou v obsahu přiřazené žádné pokoje.</p>}</section>
          </>
        })()}
      </>}
      {(section==='reviews'||section==='tips'||section==='content')&&<><div className="admin-page-title"><div><p className="admin-kicker">Webový obsah</p><h1>{sectionTitles[section]}</h1><p>{section==='reviews'?'Přehled recenzí hostů a jejich zobrazení na webu.':section==='tips'?'Místa, aktivity a inspirace pro výlety.':'Texty stránek a další obsah prezentace.'}</p></div><div className="admin-title-actions">{section!=='content'&&<button className="admin-primary" onClick={()=>setSelected({id:0,legacyId:0,kind:section==='reviews'?'reviews':'tips',title:'',slug:'',excerpt:'',html:'',featuredImage:'',meta:{}})}>+ Přidat {section==='reviews'?'recenzi':'tip'}</button>}<div className="admin-count">{visibleContent.length}<small> položek</small></div></div></div><div className="admin-list-toolbar"><label className="admin-search"><span>⌕</span><input value={query} onChange={e=>setQuery(e.target.value)} placeholder={section==='reviews'?'Hledat recenzi nebo hosta…':section==='tips'?'Hledat tip na výlet…':'Hledat obsah webu…'}/></label><span>Úprava se projeví přímo na webu</span></div><div className="admin-content-list">{visibleContent.map(item=><article className="admin-content-row" key={item.id}><div className="admin-content-icon">{section==='reviews'?'★':section==='tips'?'↗':'▤'}</div><div className="admin-content-body"><div className="admin-content-title"><h2>{item.title}</h2>{section==='reviews'&&<span className="admin-rating">{'★'.repeat(Math.max(1,Math.min(5,Number(item.meta.rating||5))))}</span>}</div><p>{section==='reviews'?excerpt(item.meta.text||item.excerpt):excerpt(item.excerpt||item.html)}</p><small>{section==='reviews'?`${item.meta.source||'Zdroj neuveden'} · ${item.meta.homepage==='1'?'Zobrazeno na homepage':'Pouze v detailu'}`:item.slug}</small></div><button className="admin-outline" onClick={()=>setSelected(item)}>Upravit</button></article>)}{!visibleContent.length&&<div className="admin-empty">Nic jsme nenašli.</div>}</div></>}
    </div></main>
    {selected&&<div className="admin-modal-backdrop" onClick={()=>setSelected(null)}><section className="admin-modal" role="dialog" aria-modal="true" aria-label={`Upravit ${selected.title}`} onClick={e=>e.stopPropagation()}><button className="admin-modal-close" onClick={()=>setSelected(null)}>×</button><p className="admin-kicker">{sectionTitles[section]}</p><h2>{selected.kind==='rooms'?'Pokoj a fotografie':selected.kind==='accomodation'?'Prezentace chaty':selected.id?'Upravit položku':`Přidat ${selected.kind==='reviews'?'recenzi':'tip na výlet'}`}</h2><form onSubmit={saveContent}><label>{selected.kind==='reviews'?'Jméno autora':'Název'}<input name="title" defaultValue={selected.title} required/></label>{!selected.id&&<label>Adresa stránky (slug)<input name="slug" defaultValue={selected.slug} placeholder="napr-moje-recenze" pattern="[a-z0-9]+(-[a-z0-9]+)*" required/></label>}{selected.kind==='reviews'?<><label>Text recenze<textarea name="reviewText" rows={7} defaultValue={selected.meta.text||selected.excerpt}/></label><div className="admin-form-grid"><label>Zdroj<input name="source" defaultValue={selected.meta.source||''}/></label><label>Hodnocení (1–5)<input name="rating" type="number" min={1} max={5} defaultValue={selected.meta.rating||5}/></label></div><label className="admin-checkbox"><input name="homepage" type="checkbox" defaultChecked={selected.meta.homepage==='1'}/> Zobrazit tuto recenzi na úvodní stránce</label></>:selected.kind==='rooms'?<><label>Popis pokoje<textarea name="html" rows={4} defaultValue={selected.html}/></label><GalleryManager key={selected.id} coverName="roomPhoto" galleryName="gallery" initialCover={selectedCoverFallback} initialGallery={photoList(selected.meta.gallery,selectedGalleryFallback).join('\n')}/><p className="admin-modal-help">Úpravy pořadí a výběru se na webu projeví po uložení pokoje.</p></>:selected.kind==='accomodation'?<><label>Krátký popis<textarea name="excerpt" rows={4} defaultValue={selected.meta.desc_short||selected.excerpt}/></label><GalleryManager key={selected.id} coverName="featuredImage" galleryName="gallery" initialCover={selectedCoverFallback} initialGallery={photoList(selected.meta.gallery,selectedGalleryFallback).join('\n')}/><label>Podrobný popis<textarea name="longDescription" rows={9} defaultValue={selected.meta.desc_long||selected.html}/></label></>:<><label>Krátký popis<input name="excerpt" defaultValue={selected.excerpt}/></label><label>Fotografie (název souboru v /media)<input name="featuredImage" defaultValue={selected.featuredImage}/></label><label>Obsah<textarea name="html" rows={12} defaultValue={selected.html}/></label></>}<div className="admin-modal-actions"><button type="button" className="admin-outline" onClick={()=>setSelected(null)}>Zrušit</button><button className="admin-primary" disabled={busy}>{busy?'Ukládám…':'Uložit změny'}</button></div></form></section></div>}
    {selectedCabin&&<div className="admin-modal-backdrop" onClick={()=>setSelectedCabin(null)}><section className="admin-modal" role="dialog" aria-modal="true" aria-label={`Upravit ${selectedCabin.name}`} onClick={e=>e.stopPropagation()}><button className="admin-modal-close" onClick={()=>setSelectedCabin(null)}>×</button><p className="admin-kicker">Ubytování · ceny</p><h2>{selectedCabin.name}</h2><form onSubmit={saveCabin}><label>Název<input name="name" defaultValue={selectedCabin.name} required/></label><label>Místo<input name="location" defaultValue={selectedCabin.location}/></label><div className="admin-form-grid"><label>Cena za noc (Kč)<input name="nightPriceCzk" type="number" min={0} defaultValue={selectedCabin.nightPriceCzk}/></label><label>Úklid (Kč)<input name="cleaningFeeCzk" type="number" min={0} defaultValue={selectedCabin.cleaningFeeCzk}/></label><label>Minimální počet nocí<input name="minimumNights" type="number" min={1} defaultValue={selectedCabin.minimumNights}/></label><label>Kapacita osob<input name="capacity" type="number" min={1} defaultValue={selectedCabin.capacity}/></label><label>Ložnice<input name="bedrooms" type="number" min={0} defaultValue={selectedCabin.bedrooms}/></label></div><label>Popis<input name="description" defaultValue={selectedCabin.description}/></label><label>Poznámka k doplatkům<textarea name="meteredChargesNote" rows={3} defaultValue={selectedCabin.meteredChargesNote}/></label><div className="admin-modal-actions"><button type="button" className="admin-outline" onClick={()=>setSelectedCabin(null)}>Zrušit</button><button className="admin-primary" disabled={busy}>{busy?'Ukládám…':'Uložit změny'}</button></div></form></section></div>}
    {selectedTransaction&&<div className="admin-modal-backdrop" onClick={()=>setSelectedTransaction(null)}><section className="admin-modal" role="dialog" aria-modal="true" aria-label="Storno a refundace" onClick={e=>e.stopPropagation()}><button className="admin-modal-close" onClick={()=>setSelectedTransaction(null)}>×</button><p className="admin-kicker">Platba Stripe</p><h2>Storno rezervace</h2><p className="admin-modal-intro">{selectedTransaction.guest_name} · {cabins.find(c=>c.id===selectedTransaction.cabin_id)?.name}<br/>{selectedTransaction.arrival} – {selectedTransaction.departure}</p><form onSubmit={refundTransaction}><label>Částka k vrácení (Kč)<input name="amountCzk" type="number" min={0} max={Number(selectedTransaction.amount_czk)-Number(selectedTransaction.refunded_czk||0)} defaultValue={Number(selectedTransaction.amount_czk)-Number(selectedTransaction.refunded_czk||0)} required/></label><p className="admin-modal-help">Potvrzením se rezervace zruší a termín se uvolní. Zadejte 0 Kč, pokud chcete rezervaci zrušit bez refundace.</p>{refundMessage&&<p className="admin-error-message" role="alert">{refundMessage}</p>}<div className="admin-modal-actions"><button type="button" className="admin-outline" onClick={()=>setSelectedTransaction(null)}>Ponechat rezervaci</button><button className="admin-primary" disabled={busy}>{busy?'Zpracovávám…':'Potvrdit storno'}</button></div></form></section></div>}
  </div>
}
