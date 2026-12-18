import nodemailer from 'nodemailer'

function escape(value: unknown): string {
  return String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] || c)
}

const mailFrom = () => process.env.MAIL_FROM || 'Na Valachy <info@navalachy.cz>'

function createTransport() {
  if (!process.env.SMTP_HOST || !process.env.OWNER_EMAIL) throw new Error('SMTP nebo OWNER_EMAIL není nastaven')
  const port = Number(process.env.SMTP_PORT || 587)
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST, port, secure: port === 465,
    auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD } : undefined,
  })
}

/** Sends a test message to OWNER_EMAIL so the owner can check the SMTP settings from /sprava. */
export async function sendTestEmail() {
  const transport = createTransport()
  await transport.verify()
  const info = await transport.sendMail({
    from: mailFrom(), to: process.env.OWNER_EMAIL,
    subject: 'Zkušební e-mail – Na Valachy',
    html: `<p>Odesílání e-mailů z webu funguje.</p><p>Odesláno ${escape(new Date().toLocaleString('cs-CZ', { timeZone: 'Europe/Prague' }))} přes ${escape(process.env.SMTP_HOST)}.</p>`,
  })
  return { to: String(process.env.OWNER_EMAIL), messageId: info.messageId }
}

export async function deliverNotice(row: {
  kind: string; guest_name?: string; guest_email?: string; arrival?: string;
  departure?: string; cabin_id?: number; payload?: { refundCzk?: number };
}) {
  const transport = createTransport()
  const from = mailFrom()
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
  const transport = createTransport()
  await transport.sendMail({ from: mailFrom(), to: process.env.OWNER_EMAIL, subject: 'Chyba synchronizace kalendáře – Na Valachy', html: `<p>Zdroj ${escape(sourceId)} se nepodařilo načíst.</p><p>${escape(message)}</p>` })
}
