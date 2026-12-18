import { NextRequest, NextResponse } from 'next/server'
import { stripe } from '@/lib/stripe'
import { transaction } from '@/lib/db'

export async function POST(request: NextRequest) {
  const signature = request.headers.get('stripe-signature')
  if (!signature || !process.env.STRIPE_WEBHOOK_SECRET) return new NextResponse('Webhook není nakonfigurován', { status: 503 })
  let event
  try {
    event = stripe().webhooks.constructEvent(await request.text(), signature, process.env.STRIPE_WEBHOOK_SECRET)
  } catch {
    return new NextResponse('Neplatný podpis', { status: 400 })
  }
  try {
    await transaction(async (client) => {
      const inserted = await client.query('INSERT INTO booking_event (stripe_event_id) VALUES ($1) ON CONFLICT DO NOTHING RETURNING stripe_event_id', [event.id])
      if (!inserted.rowCount) return
      if (event.type !== 'checkout.session.completed' && event.type !== 'checkout.session.expired') return
      const session = event.data.object
      const bookingId = session.client_reference_id
      if (!bookingId) return
      const result = await client.query('SELECT * FROM booking WHERE id=$1 FOR UPDATE', [bookingId])
      const booking = result.rows[0]
      if (!booking || booking.stripe_session_id !== session.id) return
      if (event.type === 'checkout.session.expired') {
        await client.query(`UPDATE booking SET status='expired',updated_at=now() WHERE id=$1 AND status='held'`, [bookingId])
        return
      }
      if (session.payment_status !== 'paid') return
      if (session.amount_total !== booking.amount_czk * 100 || session.currency !== 'czk') throw new Error('Nesouhlasí zaplacená cena')
      if (booking.status !== 'held') {
        await client.query(`INSERT INTO booking_notice (booking_id,kind,payload) VALUES ($1,'late-payment',$2) ON CONFLICT DO NOTHING`, [bookingId, JSON.stringify({ sessionId: session.id })])
        return
      }
      await client.query(`UPDATE booking SET status='confirmed',stripe_payment_intent_id=$2,updated_at=now() WHERE id=$1`, [bookingId, session.payment_intent])
      await client.query(`INSERT INTO booking_notice (booking_id,kind) VALUES ($1,'confirmation') ON CONFLICT DO NOTHING`, [bookingId])
    })
    return NextResponse.json({ received: true })
  } catch {
    return new NextResponse('Zpracování selhalo, Stripe zprávu zopakuje', { status: 500 })
  }
}

