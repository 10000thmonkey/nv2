import nodemailer from 'nodemailer'

function escape(value: unknown): string {
  return String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] || c)
}

export async function deliverNotice(row: {
  kind: string; guest_name?: string; guest_email?: string; arrival?: string;
  departure?: string; cabin_id?: number; payload?: { refundCzk?: number };
}) {
  if (!process.env.SMTP_HOST || !process.env.OWNER_EMAIL) throw new Error('SMTP nebo OWNER_EMAIL není nastaven')
  const transport = nodemailer.createTransport({
    host: process.env.SMTP_HOST, port: Number(process.env.SMTP_PORT || 587),
    secure: Number(process.env.SMTP_PORT || 587) === 465,
    auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD } : undefined,
  })
  const from = process.env.MAIL_FROM || 'info@navalachy.cz'
  const booking = `Pobyt ${escape(row.arrival)} – ${escape(row.departure)}`
  if (row.kind === 'confirmation' && row.guest_email) {
    await transport.sendMail({ from, to: row.guest_email, subject: 'Rezervace potvrzena – Na Valachy', html: `<p>Dobrý den ${escape(row.guest_name)},</p><p>Vaše rezervace je zaplacena a potvrzena. ${booking}.</p><p>Před příjezdem Vám pošleme další informace.</p>` })
  }
  if (row.kind === 'cancellation' && row.guest_email) {
    await transport.sendMail({ from, to: row.guest_email, subject: 'Zrušení rezervace – Na Valachy', html: `<p>Dobrý den ${escape(row.guest_name)},</p><p>Vaše rezervace byla zrušena. ${booking}.</p><p>Vrácená částka: ${escape(row.payload?.refundCzk ?? 0)} Kč.</p>` })
  }
  await transport.sendMail({ from, to: process.env.OWNER_EMAIL, subject: `${row.kind}: Na Valachy`, html: `<p>Událost: ${escape(row.kind)}</p><p>${booking}</p><p>Chata: ${escape(row.cabin_id)}</p>` })
}

export async function deliverSystemAlert(sourceId: number, message: string) {
  if (!process.env.SMTP_HOST || !process.env.OWNER_EMAIL) throw new Error('SMTP nebo OWNER_EMAIL není nastaven')
  const transport = nodemailer.createTransport({
    host: process.env.SMTP_HOST, port: Number(process.env.SMTP_PORT || 587),
    secure: Number(process.env.SMTP_PORT || 587) === 465,
    auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD } : undefined,
  })
  await transport.sendMail({ from: process.env.MAIL_FROM || 'info@navalachy.cz', to: process.env.OWNER_EMAIL, subject: 'Chyba synchronizace kalendáře – Na Valachy', html: `<p>Zdroj ${escape(sourceId)} se nepodařilo načíst.</p><p>${escape(message)}</p>` })
}
