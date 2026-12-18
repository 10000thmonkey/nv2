'use client'
import { useEffect, useMemo, useState } from 'react'

// Calendar days are local dates; toISOString() would shift them to the previous
// UTC day in Czech time and hide the last day of each month.
function dayKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

export default function AvailabilityCalendar({ cabinId, title }: { cabinId?: number; title: string }) {
  const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1))
  const [unavailable, setUnavailable] = useState<string[]>([])
  const first = useMemo(() => new Date(month.getFullYear(), month.getMonth(), 1), [month])
  const last = useMemo(() => new Date(month.getFullYear(), month.getMonth() + 1, 0), [month])
  useEffect(() => {
    if (!cabinId) { setUnavailable([]); return }
    const from = dayKey(first)
    const to = dayKey(new Date(last.getFullYear(), last.getMonth(), last.getDate() + 1))
    fetch(`/api/availability?cabin=${cabinId}&from=${from}&to=${to}`).then(r => r.ok ? r.json() : Promise.reject()).then(data => setUnavailable(data.unavailable || [])).catch(() => setUnavailable([]))
  }, [cabinId, first, last])
  const cells: Array<Date | null> = Array.from({ length: first.getDay() === 0 ? 6 : first.getDay() - 1 }, () => null)
  for (let day = 1; day <= last.getDate(); day++) cells.push(new Date(month.getFullYear(), month.getMonth(), day))
  const monthLabel = new Intl.DateTimeFormat('cs-CZ', { month: 'long', year: 'numeric' }).format(first)
  return <div className="availability-placeholder"><div className="calendar-head"><button aria-label="Předchozí měsíc" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}>‹</button><strong>{title} · {monthLabel}</strong><button aria-label="Další měsíc" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}>›</button></div><div className="calendar-grid">{['Po','Út','St','Čt','Pá','So','Ne'].map(day => <b key={day}>{day}</b>)}{cells.map((date, index) => { const key = date ? dayKey(date) : `empty-${index}`; const booked = date ? unavailable.includes(key) : false; return <span className={booked ? 'booked' : ''} key={key}>{date?.getDate() || ''}</span> })}</div><div className="calendar-legend"><span><i className="available" /> Volno</span><span><i className="booked" /> Obsazeno</span></div></div>
}
