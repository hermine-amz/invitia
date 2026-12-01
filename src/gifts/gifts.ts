/**
 * « Cadeaux des mariés » — shared types and helpers.
 *
 * No payment is processed here: guests send money from their own Mobile Money app.
 * Invitia only shows the couple's receiving details and helps guests confirm their gift.
 */

export type GiftOperatorId = 'mtn' | 'moov' | 'celtiis'

export const GIFT_OPERATOR_IDS: GiftOperatorId[] = ['mtn', 'moov', 'celtiis']

/**
 * Official operator logos, served from /public/operators/. Set a path once the file is in
 * place; until then the operator is shown with a coloured badge (no broken image, no 404).
 */
export const GIFT_LOGOS: Partial<Record<GiftOperatorId, string>> = {
  // mtn: '/operators/mtn.png',
  // moov: '/operators/moov.png',
  // celtiis: '/operators/celtiis.png',
}

export const GIFT_OPERATORS: Record<
  GiftOperatorId,
  { label: string; short: string; accent: string; accentInk: string }
> = {
  mtn: { label: 'MTN Mobile Money', short: 'MTN', accent: '#ffcb05', accentInk: '#1f1a12' },
  moov: { label: 'Moov Money', short: 'Moov', accent: '#1d5fae', accentInk: '#ffffff' },
  celtiis: { label: 'Celtiis', short: 'Celtiis', accent: '#118a7e', accentInk: '#ffffff' },
}

/** One operator the couple accepts gifts on (only enabled ones ever reach guests). */
export interface GiftChannel {
  operator: GiftOperatorId
  phone: string
  accountName: string
}

export interface GiftConfig {
  channels: GiftChannel[]
  /** Couple's WhatsApp (digits only, with country code). Optional. */
  whatsappNumber?: string | null
}

// --- Phone numbers ---------------------------------------------------------------

/** Keeps digits and an optional leading "+": "+229 01 97-00 00 01" → "+2290197000001". */
export function normalizePhone(input: string): string {
  const trimmed = input.trim()
  const plus = trimmed.startsWith('+') ? '+' : ''
  return plus + trimmed.replace(/\D/g, '')
}

export function isValidPhone(normalized: string): boolean {
  return /^\+?[0-9]{8,15}$/.test(normalized)
}

/** WhatsApp numbers are stored without "+" (wa.me format). */
export function normalizeWhatsApp(input: string): string {
  return input.replace(/\D/g, '')
}

export function isValidWhatsApp(normalized: string): boolean {
  return /^[0-9]{8,15}$/.test(normalized)
}

/** Readable grouping: "0197000001" → "01 97 00 00 01", "+2290197000001" → "+229 01 97 00 00 01". */
export function formatPhone(phone: string): string {
  const plus = phone.startsWith('+')
  let digits = phone.replace(/\D/g, '')
  let prefix = ''
  if (plus && digits.startsWith('229') && digits.length > 9) {
    prefix = '+229 '
    digits = digits.slice(3)
  } else if (plus) {
    prefix = '+'
  }
  const groups: string[] = []
  let rest = digits
  if (rest.length % 2 === 1) {
    groups.push(rest.slice(0, 3))
    rest = rest.slice(3)
  }
  for (let i = 0; i < rest.length; i += 2) groups.push(rest.slice(i, i + 2))
  return prefix + groups.join(' ')
}

/** What guests paste into their Mobile Money app: digits only, as entered by the couple. */
export function copyablePhone(phone: string): string {
  return phone.replace(/\s/g, '')
}

// --- Amount ----------------------------------------------------------------------

/** "10000" → "10 000" (regular spaces, readable everywhere, including WhatsApp). */
export function formatAmount(raw: string): string {
  const digits = raw.replace(/\D/g, '').replace(/^0+(?=\d)/, '')
  if (!digits) return ''
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, ' ')
}

// --- WhatsApp --------------------------------------------------------------------

export interface GiftMessageInput {
  couple: string
  occasion: string
  amount?: string
  operator?: GiftOperatorId
  message?: string
  guestName?: string
}

export function buildGiftMessage({ couple, occasion, amount, operator, message, guestName }: GiftMessageInput) {
  const lines = [`Bonjour ${couple} ❤️`, `Je viens d'effectuer un cadeau pour votre ${occasion}.`]
  const formatted = amount ? formatAmount(amount) : ''
  if (formatted) lines.push(`Montant : ${formatted} FCFA`)
  if (operator) lines.push(`Envoyé via ${GIFT_OPERATORS[operator].label}`)
  lines.push('')
  lines.push(message?.trim() || 'Je vous souhaite beaucoup de bonheur !')
  if (guestName?.trim()) lines.push(`— ${guestName.trim()}`)
  return lines.join('\n')
}

/** wa.me link: addressed to the couple when their number is known, otherwise WhatsApp asks for a contact. */
export function whatsappUrl(text: string, number?: string | null) {
  const target = number && isValidWhatsApp(number) ? number : ''
  return `https://wa.me/${target}?text=${encodeURIComponent(text)}`
}
