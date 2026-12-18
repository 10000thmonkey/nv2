import { NextResponse } from 'next/server'
import { requireOwner } from '@/lib/admin-auth'
import { sendTestEmail } from '@/lib/mail'

export async function POST() {
  if (!await requireOwner()) return new NextResponse('Unauthorized', { status: 401 })
  try {
    return NextResponse.json(await sendTestEmail())
  } catch (error) {
    console.error('Test email failed', error)
    const message = error instanceof Error ? error.message : 'Neznámá chyba'
    return NextResponse.json({ error: `E-mail se nepodařilo odeslat: ${message}` }, { status: 500 })
  }
}
