'use client'
import { useEffect, useMemo, useState } from 'react'

// Calendar days are local dates; toISOString() would shift them to the previous
// UTC day in Czech time.
function dayKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

const WEEKDAYS = ['P', 'Ú', 'S', 'Č', 'P', 'S', 'N']
const MONTHS_AHEAD = 24
const monthName = new Intl.DateTimeFormat('cs-CZ', { month: 'long', year: 'numeric' })
const label = (date: Date) => { const text = monthName.format(date); return text.charAt(0).toUpperCase() + text.slice(1) }
const addMonths = (date: Date, months: number) => new Date(date.getFullYear(), date.getMonth() + months, 1)

type DayState = 'free' | 'booked' | 'arrival' | 'departure' | 'past'

/**
 * The API returns booked nights. Like the old site, a day is split diagonally
 * when a stay starts (arrival) or ends (departure) on it, and fully booked only
 * when both the night before and the night after are taken.
 */
function dayState(date: Date, today: string, nights: Set<string>): DayState {
  const key = dayKey(date)
  if (key < today) return 'past'
  const tonight = nights.has(key)
  const lastNight = nights.has(dayKey(new Date(date.getFullYear(), date.getMonth(), date.getDate() - 1)))
  if (tonight && lastNight) return 'booked'
  if (tonight) return 'arrival'
  if (lastNight) return 'departure'
  return 'free'
}

function Month({ month, today, nights, head }: { month: Date; today: string; nights: Set<string>; head: React.ReactNode }) {
  const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate()
  const offset = (month.getDay() + 6) % 7
  const cells: Array<Date | null> = Array.from({ length: offset }, () => null)
  for (let day = 1; day <= days; day++) cells.push(new Date(month.getFullYear(), month.getMonth(), day))
  while (cells.length % 7) cells.push(null)
  return <div className="avail-month">
    <div className="avail-month-head">{head}</div>
    <div className="avail-grid">
      {WEEKDAYS.map((day, index) => <b key={index}>{day}</b>)}
      {cells.map((date, index) => date
        ? <span key={index} className={`avail-day ${dayState(date, today, nights)}`}>{date.getDate()}</span>
        : <span key={index} className="avail-day empty" />)}
    </div>
  </div>
}

export default function AvailabilityCalendar({ cabinId, title }: { cabinId?: number; title: string }) {
  const start = useMemo(() => { const now = new Date(); return new Date(now.getFullYear(), now.getMonth(), 1) }, [])
  const today = useMemo(() => dayKey(new Date()), [])
  const [offset, setOffset] = useState(0)
  const [nights, setNights] = useState<Set<string>>(new Set())
  const first = addMonths(start, offset)
  const second = addMonths(start, offset + 1)

  useEffect(() => {
    if (!cabinId) { setNights(new Set()); return }
    // One extra day before, so a departure on the 1st is shown as split.
    const from = dayKey(new Date(first.getFullYear(), first.getMonth(), 0))
    const to = dayKey(addMonths(start, offset + 2))
    let active = true
    fetch(`/api/availability?cabin=${cabinId}&from=${from}&to=${to}`)
      .then(r => r.ok ? r.json() : Promise.reject())
      .then(data => { if (active) setNights(new Set(data.unavailable || [])) })
      .catch(() => { if (active) setNights(new Set()) })
    return () => { active = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cabinId, offset])

  const options = Array.from({ length: MONTHS_AHEAD }, (_, index) => addMonths(start, index))
  return <div className="availability-placeholder avail-calendar" aria-label={`Kalendář obsazenosti · ${title}`}>
    <div className="avail-months">
      <Month month={first} today={today} nights={nights} head={<>
        <button className="avail-nav" aria-label="Předchozí měsíc" disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - 1))}>◀</button>
        <select aria-label="Vybrat měsíc" value={offset} onChange={event => setOffset(Number(event.target.value))}>
          {options.map((date, index) => <option key={index} value={index}>{label(date)}</option>)}
        </select>
      </>} />
      <Month month={second} today={today} nights={nights} head={<>
        <span className="avail-title">{label(second)}</span>
        <button className="avail-nav" aria-label="Další měsíc" disabled={offset >= MONTHS_AHEAD - 1} onClick={() => setOffset(Math.min(MONTHS_AHEAD - 1, offset + 1))}>▶</button>
      </>} />
    </div>
    <div className="calendar-legend"><span><i className="available" /> Volno</span><span><i className="booked" /> Obsazeno</span></div>
  </div>
}
