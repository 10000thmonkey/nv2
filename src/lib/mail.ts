import nodemailer from 'nodemailer'

function escape(value: unknown): string {
  return String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] || c)
}

// The sender must differ from OWNER_EMAIL: Gmail files mail "from yourself" (a Send-as alias)
// under All Mail instead of the inbox. Replies still go to info@navalachy.cz.
const mailFrom = () => process.env.MAIL_FROM || 'Na Valachy <rezervace@navalachy.cz>'
const replyTo = () => process.env.MAIL_REPLY_TO || 'info@navalachy.cz'
const ownerEmail = () => process.env.OWNER_EMAIL || 'info@navalachy.cz'

// Resend (RESEND_API_KEY) is used through its SMTP interface, so no extra SDK is needed.
// Any other provider works through the SMTP_* variables, which take precedence.
function createTransport() {
  if (process.env.SMTP_HOST) {
    const port = Number(process.env.SMTP_PORT || 587)
    return nodemailer.createTransport({
      host: process.env.SMTP_HOST, port, secure: port === 465,
      auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD } : undefined,
    }, { replyTo: replyTo() })
  }
  if (process.env.RESEND_API_KEY) {
    return nodemailer.createTransport({ host: 'smtp.resend.com', port: 465, secure: true, auth: { user: 'resend', pass: process.env.RESEND_API_KEY } }, { replyTo: replyTo() })
  }
  throw new Error('Odesílání e-mailů není nastaveno (chybí RESEND_API_KEY nebo SMTP_HOST)')
}

const providerName = () => process.env.SMTP_HOST || (process.env.RESEND_API_KEY ? 'Resend' : '')

/** Sends a test message to OWNER_EMAIL so the owner can check the SMTP settings from /sprava. */
export async function sendTestEmail() {
  const transport = createTransport()
  await transport.verify()
  const info = await transport.sendMail({
    from: mailFrom(), to: ownerEmail(),
    subject: 'Zkušební e-mail – Na Valachy',
    html: `<p>Odesílání e-mailů z webu funguje.</p><p>Odesláno ${escape(new Date().toLocaleString('cs-CZ', { timeZone: 'Europe/Prague' }))} přes ${escape(providerName())}.</p>`,
  })
  return { to: ownerEmail(), messageId: info.messageId }
}

/** Sends an accommodation inquiry from the cabin page to OWNER_EMAIL; replies go straight to the guest. */
export async function sendInquiry(inquiry: { cabin: string; name: string; email: string; dates: string; guests?: number; message?: string; url?: string }) {
  const transport = createTransport()
  const rows: Array<[string, unknown]> = [
    ['Ubytování', inquiry.cabin], ['Jméno', inquiry.name], ['E-mail', inquiry.email],
    ['Požadovaný termín', inquiry.dates], ['Počet osob', inquiry.guests ?? '–'],
  ]
  const message = inquiry.message ? `<p><b>Zpráva:</b></p><p>${escape(inquiry.message).replace(/\n/g, '<br>')}</p>` : ''
  const link = inquiry.url ? `<p style="color:#888">Odesláno ze stránky ${escape(inquiry.url)}</p>` : ''
  await transport.sendMail({
    from: mailFrom(), to: ownerEmail(), replyTo: { name: inquiry.name, address: inquiry.email },
    subject: `Poptávka: ${inquiry.cabin} – ${inquiry.dates}`,
    html: `<p>Nová poptávka ubytování z webu. Odpovědí na tento e-mail napíšete přímo hostovi.</p><table>${rows.map(([k, v]) => `<tr><td style="padding:2px 12px 2px 0;color:#888">${k}</td><td>${escape(v)}</td></tr>`).join('')}</table>${message}${link}`,
  })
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
  await transport.sendMail({ from, to: ownerEmail(), subject: `${row.kind}: Na Valachy`, html: `<p>Událost: ${escape(row.kind)}</p><p>${booking}</p><p>Chata: ${escape(row.cabin_id)}</p>` })
}

export async function deliverSystemAlert(sourceId: number, message: string) {
  const transport = createTransport()
  await transport.sendMail({ from: mailFrom(), to: ownerEmail(), subject: 'Chyba synchronizace kalendáře – Na Valachy', html: `<p>Zdroj ${escape(sourceId)} se nepodařilo načíst.</p><p>${escape(message)}</p>` })
}
