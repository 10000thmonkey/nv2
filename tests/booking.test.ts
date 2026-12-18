import test from 'node:test'
import assert from 'node:assert/strict'
import { quote } from '../src/lib/booking'
import { parseCalendar } from '../src/lib/ical'

const cabin = { id: 1, capacity: 6, nightPriceCzk: 2500, cleaningFeeCzk: 750, minimumNights: 2, onlineBookingEnabled: true }

test('celá cena zahrnuje každou noc a úklid právě jednou', () => {
  assert.deepEqual(quote(cabin, '2030-06-01', '2030-06-04', 4), {
    nights: 3, lodgingCzk: 7500, cleaningCzk: 750, totalCzk: 8250, currency: 'CZK',
  })
})

test('odjezd je konec intervalu, ne další placená noc', () => {
  assert.equal(quote(cabin, '2030-06-01', '2030-06-03', 2).nights, 2)
  assert.throws(() => quote(cabin, '2030-06-01', '2030-06-01', 2))
  assert.throws(() => quote(cabin, '2030-06-01', '2030-06-03', 7))
})

test('iCal čte blokované noci a ignoruje zrušené události', () => {
  const events = parseCalendar(`BEGIN:VCALENDAR\r\nVERSION:2.0\r\nBEGIN:VEVENT\r\nUID:one\r\nDTSTART;VALUE=DATE:20300601\r\nDTEND;VALUE=DATE:20300603\r\nSUMMARY:Booked\r\nEND:VEVENT\r\nBEGIN:VEVENT\r\nUID:two\r\nDTSTART;VALUE=DATE:20300605\r\nDTEND;VALUE=DATE:20300607\r\nSTATUS:CANCELLED\r\nEND:VEVENT\r\nEND:VCALENDAR\r\n`)
  assert.deepEqual(events, [{ uid: 'one', arrival: '2030-06-01', departure: '2030-06-03', summary: 'Booked' }])
})
