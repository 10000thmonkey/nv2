import type { NextRequest } from 'next/server'

/**
 * Cron endpoints accept either secret:
 * - CRON_SECRET: sent by Vercel Cron as `Authorization: Bearer <CRON_SECRET>` on GET requests.
 * - ICAL_CRON_SECRET: used by an external scheduler (see deploy/navalachy-cron.example) on POST.
 */
export function isAuthorizedCron(request: NextRequest): boolean {
  const header = request.headers.get('authorization')
  if (!header) return false
  return [process.env.CRON_SECRET, process.env.ICAL_CRON_SECRET].some((secret) => Boolean(secret) && header === `Bearer ${secret}`)
}
