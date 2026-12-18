import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { requireOwner } from '@/lib/admin-auth'
import { pool, transaction } from '@/lib/db'
import { stripe } from '@/lib/stripe'

const schema = z.object({ amountCzk: z.number().int().min(0) })
export async function POST(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  if (!await requireOwner()) return new NextResponse('Unauthorized', { status: 401 })
  const { id } = await context.params
  const data = schema.safeParse(await request.json().catch(() => null))
  if (!data.success || !/^[a-f\d-]{36}$/i.test(id)) return NextResponse.json({ error: 'Neplatné údaje' }, { status: 400 })
  const found = await pool.query(`SELECT * FROM booking WHERE id=$1 AND status='confirmed'`, [id])
  const booking = found.rows[0]
  if (!booking || data.data.amountCzk > booking.amount_czk) return NextResponse.json({ error: 'Rezervaci nelze stornovat' }, { status: 409 })
  try {
    let stripeRefundId: string | null = null
    if (data.data.amountCzk > 0) {
      if (!booking.stripe_payment_intent_id) throw new Error('Platba nemá identifikátor Stripe')
      const refund = await stripe().refunds.create({ payment_intent: booking.stripe_payment_intent_id, amount: data.data.amountCzk * 100 }, { idempotencyKey: `refund-${id}-${data.data.amountCzk}` })
      stripeRefundId = refund.id
    }
    await transaction(async (client) => {
      await client.query(`UPDATE booking SET status=$2,updated_at=now() WHERE id=$1 AND status='confirmed'`, [id, stripeRefundId ? 'refunded' : 'cancelled'])
      if (stripeRefundId) await client.query('INSERT INTO booking_refund (booking_id,stripe_refund_id,amount_czk) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING', [id, stripeRefundId, data.data.amountCzk])
      await client.query(`INSERT INTO booking_notice (booking_id,kind,payload) VALUES ($1,'cancellation',$2) ON CONFLICT DO NOTHING`, [id, JSON.stringify({ refundCzk: data.data.amountCzk })])
    })
    return NextResponse.json({ ok: true })
  } catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : 'Storno selhalo' }, { status: 500 }) }
}
