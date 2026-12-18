import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { cms } from '@/lib/payload'
import { holdBooking, releaseHold } from '@/lib/booking'
import { stripe } from '@/lib/stripe'
import { pool } from '@/lib/db'

const schema = z.object({
  cabin: z.number().int().positive(), arrival: z.iso.date(), departure: z.iso.date(),
  adults: z.number().int().min(1), children: z.number().int().min(0),
  name: z.string().trim().min(2).max(160), email: z.email(), phone: z.string().max(40).optional(),
  acceptTerms: z.literal(true),
})

export async function POST(request: NextRequest) {
  const input = schema.safeParse(await request.json().catch(() => null))
  if (!input.success) return NextResponse.json({ error: 'Zkontrolujte údaje rezervace a souhlas s podmínkami.' }, { status: 400 })
  let holdId: string | undefined
  try {
    const payload = await cms()
    const cabin = await payload.findByID({ collection: 'cabins', id: input.data.cabin })
    const sources = await payload.find({ collection: 'calendar-sources', where: { and: [
      { cabin: { equals: cabin.id } }, { enabled: { equals: true } },
    ] }, limit: 10, depth: 0, overrideAccess: true })
    if (!sources.docs.some((s) => s.source === 'airbnb') || !sources.docs.some((s) => s.source === 'booking') || sources.docs.some((s) => !s.lastSuccessAt || Date.now() - Date.parse(s.lastSuccessAt) > 20 * 60_000)) {
      throw new Error('Kalendáře portálů se nepodařilo čerstvě ověřit. Rezervace je dočasně pozastavena.')
    }
    const held = await holdBooking({
      cabin: { id: Number(cabin.id), capacity: Number(cabin.capacity), nightPriceCzk: Number(cabin.nightPriceCzk), cleaningFeeCzk: Number(cabin.cleaningFeeCzk), minimumNights: Number(cabin.minimumNights), onlineBookingEnabled: Boolean(cabin.onlineBookingEnabled) },
      arrival: input.data.arrival, departure: input.data.departure, adults: input.data.adults, children: input.data.children,
      name: input.data.name, email: input.data.email, phone: input.data.phone,
      termsVersion: process.env.TERMS_VERSION || 'draft-review-required',
    })
    holdId = held.id
    const origin = process.env.NEXT_PUBLIC_SITE_URL || request.nextUrl.origin
    const session = await stripe().checkout.sessions.create({
      mode: 'payment', locale: 'cs', allowed_payment_method_types: ['card'],
      expires_at: Math.floor(Date.now() / 1000) + 30 * 60,
      client_reference_id: held.id,
      customer_email: input.data.email,
      metadata: { bookingId: held.id },
      line_items: [{ price_data: { currency: 'czk', unit_amount: held.price.totalCzk * 100,
        product_data: { name: `${cabin.name}: ${input.data.arrival} – ${input.data.departure}` } }, quantity: 1 }],
      success_url: `${origin}/rezervace/stav/${held.id}`,
      cancel_url: `${origin}/ubytovani/${cabin.slug}/?rezervace=zrusena`,
    }, { idempotencyKey: `booking-${held.id}` })
    await pool.query('UPDATE booking SET stripe_session_id=$2 WHERE id=$1', [held.id, session.id])
    return NextResponse.json({ url: session.url })
  } catch (error) {
    if (holdId) await releaseHold(holdId)
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Rezervaci nelze dokončit' }, { status: 409 })
  }
}

