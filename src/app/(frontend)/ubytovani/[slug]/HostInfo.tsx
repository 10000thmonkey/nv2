'use client'
import { useState } from 'react'
export default function HostInfo({ name = 'Ubytování Azzy', email = 'chataazzy@seznam.cz', phone = '' , selfCheckin, checkin, checkout }: { name?: string; email?: string; phone?: string; selfCheckin?: string; checkin?: string; checkout?: string }) {
  const [showPhone, setShowPhone] = useState(false)
  return <section className="host-info"><div className="host-contact"><div className="host-avatar"><img src="/media/logo-azzy@2x.ico" alt="Ubytování Azzy" /></div><div><h3>{name}</h3><div className="host-links"><button onClick={() => setShowPhone(true)}>⌕ {showPhone ? phone || '+420 739 697 283' : 'Zobrazit'}</button><a href={`mailto:${email}`}>✉ {email}</a></div><a className="quick-question" href={`mailto:${email}?subject=Rychlý dotaz`}>Rychlý dotaz ✎</a></div></div><div><h3>Důležité informace</h3><div className="important-list">{selfCheckin && <span>▣ Self check-in</span>}{checkin && <span>↘ Check-in: {checkin}</span>}{checkout && <span>↗ Check-out: {checkout}</span>}</div></div></section>
}
