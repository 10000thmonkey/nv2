import { headers } from 'next/headers'
import { cms } from './payload'

export async function requireOwner() {
  const payload = await cms()
  const auth = await payload.auth({ headers: await headers() })
  if (!auth.user || (auth.user as { role?: string }).role !== 'owner') return null
  return auth.user
}
