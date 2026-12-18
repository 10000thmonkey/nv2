'use client'
import { useState } from 'react'

// Same as the old theme's host box ("box info") on the cabin page.
export default function HostInfo({ name = 'Ubytování Azzy', email = 'chataazzy@seznam.cz', phone = '+420 739 697 283', photo = '/media/Screenshot-from-2023-01-04-04-21-57.webp', selfCheckin, checkin, checkout }: { name?: string; email?: string; phone?: string; photo?: string; selfCheckin?: string; checkin?: string; checkout?: string }) {
  const [showPhone, setShowPhone] = useState(false)
  return <section className="host-box">
    <div className="host-box-host">
      <div className="host-box-avatar"><img src={photo} alt={name} /></div>
      <div className="host-box-col">
        <h3>{name}</h3>
        <div className="host-box-icons">
          <div><i className="nvicon nvicon-phone" />{showPhone ? <span>{phone}</span> : <button onClick={() => setShowPhone(true)}>Zobrazit</button>}</div>
          <div><i className="nvicon nvicon-email" /><a href={`mailto:${email}`}>{email}</a></div>
        </div>
        <a className="host-box-button" href={`mailto:${email}?subject=Rychl%C3%BD%20dotaz`}>Rychlý dotaz <i className="nvicon nvicon-write" /></a>
      </div>
    </div>
    <div className="host-box-col">
      <h3>Důležité informace</h3>
      <div className="host-box-icons">
        {selfCheckin && selfCheckin !== '0' && <div><i className="nvicon nvicon-locker" />Self check-in</div>}
        {checkin && <div><i className="nvicon nvicon-in" />Check-in: {checkin}</div>}
        {checkout && <div><i className="nvicon nvicon-out" />Check-out: {checkout}</div>}
      </div>
    </div>
  </section>
}
