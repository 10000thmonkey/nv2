'use client'
import { useState } from 'react'

type Status = { kind: 'idle' | 'sending' | 'sent' } | { kind: 'error'; message: string }

export default function InquiryForm({ slug, capacity }: { slug: string; capacity?: number }) {
  const [status, setStatus] = useState<Status>({ kind: 'idle' })

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const data = Object.fromEntries(new FormData(form)) as Record<string, string>
    setStatus({ kind: 'sending' })
    try {
      const response = await fetch('/api/inquiry', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...data, slug, guests: data.guests || undefined, message: data.message || undefined }),
      })
      const body = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(body.error || 'Poptávku se nepodařilo odeslat.')
      form.reset()
      setStatus({ kind: 'sent' })
    } catch (error) {
      setStatus({ kind: 'error', message: error instanceof Error ? error.message : 'Poptávku se nepodařilo odeslat.' })
    }
  }

  return <section className="inquiry-form-box" id="poptavka">
    <h2>Poptávka ubytování</h2>
    <p className="inquiry-form-lead">Vyplňte požadovaný termín a hostitel se vám ozve s potvrzením dostupnosti.</p>
    {status.kind === 'sent'
      ? <p className="inquiry-form-done" role="status">Děkujeme, poptávka byla odeslána. Hostitel se vám ozve e-mailem.</p>
      : <form onSubmit={submit}>
        <label>Jméno a příjmení:<input name="name" required minLength={2} maxLength={120} autoComplete="name" /></label>
        <label>E-mail:<input name="email" type="email" required maxLength={200} autoComplete="email" /></label>
        <label>Požadovaný termín:<input name="dates" required minLength={3} maxLength={120} placeholder="např. 12.–15. 7. 2026" /></label>
        <label>Počet osob:<input name="guests" type="number" min={1} max={capacity || 50} inputMode="numeric" /></label>
        <label className="inquiry-form-full">Zpráva:<textarea name="message" rows={5} maxLength={5000} /></label>
        <label className="inquiry-form-hp" aria-hidden="true">Web<input name="website" tabIndex={-1} autoComplete="off" /></label>
        {status.kind === 'error' && <p role="alert" className="inquiry-form-error">{status.message}</p>}
        <button type="submit" disabled={status.kind === 'sending'}>{status.kind === 'sending' ? 'Odesílám…' : 'Odeslat poptávku'}</button>
      </form>}
  </section>
}
