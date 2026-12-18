import Stripe from 'stripe'

export function stripe() {
  if (!process.env.STRIPE_SECRET_KEY) throw new Error('Stripe není nakonfigurován')
  return new Stripe(process.env.STRIPE_SECRET_KEY)
}

