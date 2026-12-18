'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'

export default function BookingStatus({ params }: { params: Promise<{ id: string }> }) {
  const [status, setStatus] = useState('Načítám stav platby…')
  useEffect(() => { let active = true; params.then(({ id }) => fetch(`/api/booking/${id}`).then((r) => r.json()).then((data) => { if (active) setStatus(data.status === 'confirmed' ? 'Rezervace je potvrzena. Potvrzení jsme odeslali e-mailem.' : 'Čekáme na potvrzení platby. Tuto stránku můžete později znovu načíst.') }).catch(() => { if (active) setStatus('Stav rezervace nyní není dostupný.') })); return () => { active = false } }, [params])
  return <div className="listing wrap"><h1>Stav rezervace</h1><p>{status}</p><Link href="/">Zpět na úvodní stránku</Link></div>
}
