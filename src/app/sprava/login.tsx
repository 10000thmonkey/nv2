'use client'
import { useState, type FormEvent } from 'react'

export default function AdminLogin() {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true); setError('')
    const body = Object.fromEntries(new FormData(event.currentTarget))
    try {
      const response = await fetch('/api/users/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      if (!response.ok) throw new Error('Přihlášení se nezdařilo. Zkontrolujte e-mail a heslo.')
      window.location.reload()
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Přihlášení se nezdařilo.') } finally { setBusy(false) }
  }
  return <main className="admin-login"><form onSubmit={submit}><img src="/media/Logo-navalachy-Modre.svg" alt="Na Valachy"/><p className="admin-kicker">Provozní správa</p><h1>Přihlášení</h1><p className="admin-muted">Správa rezervací, kalendářů a obsahu webu.</p><label>E-mail<input name="email" type="email" autoComplete="username" required autoFocus/></label><label>Heslo<input name="password" type="password" autoComplete="current-password" required/></label>{error && <p className="admin-error-message" role="alert">{error}</p>}<button className="admin-primary" disabled={busy}>{busy ? 'Přihlašuji…' : 'Přihlásit se'}</button></form></main>
}
