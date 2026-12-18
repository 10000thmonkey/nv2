'use client'

import { useEffect, useMemo, useRef, useState, type DragEvent } from 'react'

type ImageAsset = { filename: string; size: number; url: string; id: string | null; alt: string }

function humanSize(size: number) {
  return size >= 1024 * 1024 ? `${(size / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(size / 1024))} kB`
}

// Photos from phones and cameras are often 5–20 MB. Shrink anything over the limit to at most
// 2560 px on the long side (JPEG, quality 0.86) before upload. GIFs are sent as-is to keep animation.
const UPLOAD_LIMIT = 4 * 1024 * 1024
async function fitForUpload(file: File): Promise<File> {
  if (file.size <= UPLOAD_LIMIT || file.type === 'image/gif') return file
  const bitmap = await createImageBitmap(file)
  for (const [maxSide, quality] of [[2560, 0.86], [2048, 0.8], [1600, 0.75]] as const) {
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(bitmap.width * scale)
    canvas.height = Math.round(bitmap.height * scale)
    canvas.getContext('2d')?.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality))
    if (blob && blob.size <= UPLOAD_LIMIT) {
      bitmap.close()
      return new File([blob], file.name.replace(/\.[^.]+$/, '') + '.jpg', { type: 'image/jpeg' })
    }
  }
  bitmap.close()
  throw new Error('Fotografii se nepodařilo zmenšit pod 4 MB.')
}

export default function GalleryManager({ coverName, galleryName, initialCover, initialGallery }: { coverName: string; galleryName: string; initialCover: string; initialGallery: string }) {
  const [cover, setCover] = useState(initialCover)
  const [images, setImages] = useState(initialGallery.split(/[\n,]+/).map((name) => name.trim()).filter((name) => Boolean(name) && !/^\d+$/.test(name)))
  const [assets, setAssets] = useState<ImageAsset[]>([])
  const [search, setSearch] = useState('')
  const [libraryOpen, setLibraryOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [dragIndex, setDragIndex] = useState<number | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    let live = true
    fetch('/api/admin/media').then((response) => response.json().then((data) => ({ response, data }))).then(({ response, data }) => {
      if (!live) return
      if (!response.ok) throw new Error(data.error || 'Knihovnu fotografií se nepodařilo načíst.')
      setAssets(data.images)
    }).catch((error) => { if (live) setMessage(error instanceof Error ? error.message : 'Knihovnu fotografií se nepodařilo načíst.') })
    return () => { live = false }
  }, [])

  const assetByName = useMemo(() => new Map(assets.map((asset) => [asset.filename, asset])), [assets])
  const filteredAssets = useMemo(() => {
    const query = search.trim().toLocaleLowerCase('cs-CZ')
    return assets.filter((asset) => !query || asset.filename.toLocaleLowerCase('cs-CZ').includes(query)).slice(0, 120)
  }, [assets, search])

  function imageUrl(filename: string) {
    return assetByName.get(filename)?.url || `/media/${filename.split('/').map(encodeURIComponent).join('/')}`
  }

  async function upload(files: FileList | File[]) {
    const chosen = Array.from(files).filter((file) => file.type.startsWith('image/'))
    if (!chosen.length) { setMessage('Vyberte obrazové soubory.'); return }
    if (chosen.length > 20) { setMessage('Najednou lze nahrát nejvýše 20 fotografií.'); return }
    setBusy(true); setMessage('')
    const added: ImageAsset[] = []
    const failed: string[] = []
    try {
      // One photo per request: the hosting limits a request to 4.5 MB.
      for (const [index, original] of chosen.entries()) {
        setMessage(`Nahrávám ${index + 1} z ${chosen.length}…`)
        try {
          const file = await fitForUpload(original)
          const form = new FormData()
          form.append('files', file)
          const response = await fetch('/api/admin/media', { method: 'POST', body: form })
          const result = await response.json().catch(() => ({ error: response.status === 413 ? 'Fotografie je příliš velká.' : '' }))
          if (!response.ok) throw new Error(result.error || 'Nahrání se nepodařilo.')
          added.push(...result.images)
        } catch (error) { failed.push(`${original.name}: ${error instanceof Error ? error.message : 'chyba'}`) }
      }
      if (added.length) {
        setAssets((current) => [...added, ...current.filter((asset) => !added.some((image) => image.filename === asset.filename))])
        setImages((current) => [...current, ...added.map((image) => image.filename)])
      }
      const done = added.length ? `Nahráno ${added.length} ${added.length === 1 ? 'fotografie' : 'fotografií'}.` : ''
      setMessage([done, failed.length ? `Nepodařilo se: ${failed.join('; ')}` : ''].filter(Boolean).join(' '))
    } finally { setBusy(false); if (inputRef.current) inputRef.current.value = '' }
  }

  function dropFiles(event: DragEvent<HTMLElement>) {
    if (!Array.from(event.dataTransfer.files).length) return
    event.preventDefault()
    void upload(event.dataTransfer.files)
  }

  function moveImage(from: number, to: number) {
    if (to < 0 || to >= images.length || from === to) return
    setImages((current) => { const next = [...current]; const [item] = next.splice(from, 1); next.splice(to, 0, item); return next })
  }

  async function deleteUpload(asset: ImageAsset) {
    if (!asset.id || !window.confirm(`Opravdu odstranit soubor ${asset.filename}?`)) return
    setBusy(true); setMessage('')
    try {
      const response = await fetch(`/api/admin/media/${asset.id}`, { method: 'DELETE' })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Fotografii se nepodařilo odstranit.')
      setAssets((current) => current.filter((item) => item.id !== asset.id))
      setImages((current) => current.filter((item) => item !== asset.filename))
      if (cover === asset.filename) setCover('')
      setMessage('Soubor byl odstraněn.')
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Fotografii se nepodařilo odstranit.') } finally { setBusy(false) }
  }

  return <div className="admin-gallery-manager" onDragOver={(event) => { if (event.dataTransfer.types.includes('Files')) event.preventDefault() }} onDrop={dropFiles}>
    <input type="hidden" name={coverName} value={cover}/>
    <input type="hidden" name={galleryName} value={images.join('\n')}/>
    <section className="admin-gallery-cover"><div><strong>Hlavní fotografie</strong><small>Úvodní snímek prezentace této chaty nebo pokoje.</small></div>{cover?<div className="admin-gallery-cover-preview"><img src={imageUrl(cover)} alt="Hlavní fotografie"/><span>{cover}</span><button type="button" className="admin-table-action" onClick={()=>setCover('')}>Odebrat</button></div>:<p className="admin-gallery-empty-cover">Hlavní fotografie není vybraná.</p>}</section>
    <div className="admin-gallery-heading"><div><strong>Galerie</strong><small>{images.length} fotografií · přetáhněte snímky pro změnu pořadí</small></div><button type="button" className="admin-outline" onClick={()=>setLibraryOpen((open)=>!open)}>{libraryOpen?'Skrýt knihovnu':'Přidat z knihovny'}</button></div>
    <div className="admin-gallery-grid">{images.map((filename,index)=><article className="admin-gallery-item" key={`${filename}-${index}`} draggable onDragStart={(event)=>{setDragIndex(index);event.dataTransfer.effectAllowed='move';event.dataTransfer.setData('text/plain',String(index))}} onDragEnd={()=>setDragIndex(null)} onDragOver={(event)=>{if(dragIndex!==null){event.preventDefault();event.dataTransfer.dropEffect='move'}}} onDrop={(event)=>{if(!event.dataTransfer.files.length){event.preventDefault();const from=Number(event.dataTransfer.getData('text/plain'));moveImage(from,index);setDragIndex(null)}}}>
      <img src={imageUrl(filename)} alt=""/><div className="admin-gallery-item-controls"><button type="button" title="Posunout doleva" disabled={!index} onClick={()=>moveImage(index,index-1)}>←</button><button type="button" title="Posunout doprava" disabled={index===images.length-1} onClick={()=>moveImage(index,index+1)}>→</button><button type="button" onClick={()=>setCover(filename)}>{cover===filename?'Hlavní ✓':'Nastavit hlavní'}</button><button type="button" title="Odebrat z galerie" onClick={()=>setImages((current)=>current.filter((_,i)=>i!==index))}>×</button></div><small title={filename}>{filename}</small>
    </article>)}</div>
    <div className={`admin-gallery-dropzone ${busy?'busy':''}`} onClick={()=>!busy&&inputRef.current?.click()} role="button" tabIndex={0} onKeyDown={(event)=>{if((event.key==='Enter'||event.key===' ')&&!busy){event.preventDefault();inputRef.current?.click()}}}><span>＋</span><strong>{busy?'Nahrávám fotografie…':'Přetáhněte sem fotky nebo klikněte a vyberte soubory'}</strong><small>JPG, PNG, WebP, AVIF nebo GIF · větší fotky se automaticky zmenší · až 20 souborů najednou</small><input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp,image/avif,image/gif" multiple hidden disabled={busy} onChange={(event)=>event.target.files&&void upload(event.target.files)}/></div>
    {libraryOpen&&<section className="admin-gallery-library"><div className="admin-gallery-library-head"><div><strong>Knihovna fotografií</strong><small>Vyberte existující snímek; starší fotografie nelze z disku odstranit.</small></div><input value={search} onChange={(event)=>setSearch(event.target.value)} placeholder="Hledat podle názvu souboru" aria-label="Hledat fotografii"/></div><div className="admin-gallery-library-grid">{filteredAssets.map((asset)=><article key={asset.filename}><img src={asset.url} alt={asset.alt}/><small title={asset.filename}>{asset.filename}</small><div><button type="button" onClick={()=>setImages((current)=>current.includes(asset.filename)?current:[...current,asset.filename])} disabled={images.includes(asset.filename)}>{images.includes(asset.filename)?'V galerii':'Přidat'}</button><button type="button" onClick={()=>setCover(asset.filename)}>{cover===asset.filename?'Hlavní ✓':'Hlavní'}</button>{asset.id&&<button type="button" className="delete" disabled={busy} onClick={()=>void deleteUpload(asset)}>Smazat soubor</button>}</div></article>)}</div>{!filteredAssets.length&&<p className="admin-empty">Žádné fotografie neodpovídají hledání.</p>}{assets.length>filteredAssets.length&&<small className="admin-gallery-library-more">Zobrazeno prvních {filteredAssets.length} z {assets.length}. Zpřesněte hledání.</small>}</section>}
    {message&&<p className="admin-gallery-message" role="status">{message}</p>}
  </div>
}
