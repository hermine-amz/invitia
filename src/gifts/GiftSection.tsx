import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { Check, ChevronDown, Copy, ImagePlus, MessageCircle, X } from 'lucide-react'
import {
  GIFT_LOGOS,
  GIFT_OPERATORS,
  buildGiftMessage,
  copyablePhone,
  formatAmount,
  formatPhone,
  whatsappUrl,
  type GiftConfig,
  type GiftOperatorId,
} from './gifts'
import './gifts.css'

export interface GiftSectionProps {
  config: GiftConfig
  /** Names as they should appear in the WhatsApp message, e.g. "Priscy & Jux". */
  couple: string
  /** "mariage", "dot", "anniversaire"… used in "un cadeau pour votre …". */
  occasion?: string
  /** 'classic' for Invitia's generic invitation, 'demo' for the Priscy & Jux art direction. */
  variant?: 'classic' | 'demo'
  /** Render the built-in title block (bespoke invitations may provide their own). */
  showHeader?: boolean
}

type ShareStatus =
  | { kind: 'idle' }
  | { kind: 'message-opened' }
  | { kind: 'shot-shared' }
  | { kind: 'shot-cancelled' }
  | { kind: 'shot-failed' }

/** Can this browser hand an image file to the native share sheet (and so to WhatsApp)? */
function canShareFile(file: File | null) {
  if (!file || typeof navigator === 'undefined' || !navigator.canShare) return false
  try {
    return navigator.canShare({ files: [file] })
  } catch {
    return false
  }
}

async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    // Older iOS / insecure contexts: fall back to a temporary, off-screen selection.
    const area = document.createElement('textarea')
    area.value = text
    area.setAttribute('readonly', '')
    area.style.position = 'fixed'
    area.style.opacity = '0'
    document.body.appendChild(area)
    area.select()
    area.setSelectionRange(0, text.length)
    const ok = document.execCommand('copy')
    area.remove()
    return ok
  }
}

/**
 * « Un cadeau pour les mariés » — guests pick their Mobile Money operator, copy the
 * couple's number, send the gift from their own app, then confirm on WhatsApp.
 *
 * The optional screenshot never leaves the device except through the native share sheet
 * the guest drives themselves: no upload, no storage, and the object URL is revoked as
 * soon as it is no longer needed (or when the page is left).
 */
export function GiftSection({ config, couple, occasion = 'mariage', variant = 'classic', showHeader = true }: GiftSectionProps) {
  const channels = config.channels
  const [selected, setSelected] = useState<GiftOperatorId | null>(channels[0]?.operator ?? null)
  const [copied, setCopied] = useState(false)
  const [amount, setAmount] = useState('')
  const [guestName, setGuestName] = useState('')
  const [message, setMessage] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [status, setStatus] = useState<ShareStatus>({ kind: 'idle' })
  // The confirmation tools stay folded until the guest has actually sent their gift.
  const [confirmOpen, setConfirmOpen] = useState(false)
  const fileInput = useRef<HTMLInputElement>(null)
  const copyTimer = useRef(0)
  const uid = useId()

  // Keep the selection valid if the couple's settings change.
  useEffect(() => {
    if (!channels.some((c) => c.operator === selected)) setSelected(channels[0]?.operator ?? null)
  }, [channels, selected])

  const releaseFile = useCallback(() => {
    setPreview((url) => {
      if (url) URL.revokeObjectURL(url)
      return null
    })
    setFile(null)
    if (fileInput.current) fileInput.current.value = ''
  }, [])

  // Free the screenshot when the guest leaves the page or the section unmounts.
  useEffect(() => {
    const onLeave = () => releaseFile()
    window.addEventListener('pagehide', onLeave)
    return () => {
      window.removeEventListener('pagehide', onLeave)
      releaseFile()
      window.clearTimeout(copyTimer.current)
    }
  }, [releaseFile])

  if (!channels.length || !selected) return null
  const channel = channels.find((c) => c.operator === selected) ?? channels[0]
  const meta = GIFT_OPERATORS[channel.operator]

  const onCopy = async () => {
    const ok = await copyText(copyablePhone(channel.phone))
    if (!ok) return
    setCopied(true)
    window.clearTimeout(copyTimer.current)
    copyTimer.current = window.setTimeout(() => setCopied(false), 2400)
  }

  const onPickFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const next = e.target.files?.[0] ?? null
    setPreview((url) => {
      if (url) URL.revokeObjectURL(url)
      return next ? URL.createObjectURL(next) : null
    })
    setFile(next)
    setStatus({ kind: 'idle' })
  }

  const text = buildGiftMessage({ couple, occasion, amount, operator: channel.operator, message, guestName })
  const fileShareable = canShareFile(file)

  // A website cannot open a WhatsApp chat with an image attached: wa.me links carry text
  // only, and files can only travel through the system share sheet (where WhatsApp asks which
  // chat to use). So the message and the screenshot are two separate, reliable steps.
  const directChat = Boolean(config.whatsappNumber)

  /** Step 1 — opens the couple's chat directly (when their number is set) with the message ready. */
  const sendMessage = () => {
    window.open(whatsappUrl(text, config.whatsappNumber), '_blank', 'noopener,noreferrer')
    setStatus({ kind: 'message-opened' })
  }

  /**
   * Step 2 — shares the screenshot alone: WhatsApp on iPhone drops the image when text and file
   * are shared together. The message is copied too, so it can be pasted as a caption.
   */
  const sendScreenshot = async () => {
    if (!file || !fileShareable) return
    void copyText(text)
    try {
      await navigator.share({ files: [file] })
      // The browser only confirms the share sheet completed, not that WhatsApp sent it.
      setStatus({ kind: 'shot-shared' })
      releaseFile()
    } catch (err) {
      setStatus({ kind: (err as DOMException)?.name === 'AbortError' ? 'shot-cancelled' : 'shot-failed' })
    }
  }

  return (
    <div className={`gift gift--${variant}`}>
      {showHeader && (
        <header className="gift-header">
          <span className="gift-kicker">UN CADEAU POUR LES MARIÉS</span>
          <h2>
            Un geste, <em>de tout cœur.</em>
          </h2>
          <p>Votre présence est notre plus beau cadeau. Pour nous gâter, envoyez votre présent par Mobile Money.</p>
        </header>
      )}

      <div className="gift-card">
        <div className="gift-operators" role="radiogroup" aria-label="Opérateur Mobile Money">
          {channels.map((c) => {
            const m = GIFT_OPERATORS[c.operator]
            const logo = GIFT_LOGOS[c.operator]
            const active = c.operator === channel.operator
            return (
              <button
                key={c.operator}
                type="button"
                role="radio"
                aria-checked={active}
                aria-label={m.label}
                className={`gift-operator ${active ? 'is-active' : ''}`}
                style={{ ['--op-accent' as string]: m.accent, ['--op-ink' as string]: m.accentInk }}
                onClick={() => {
                  setSelected(c.operator)
                  setCopied(false)
                }}
              >
                {logo ? (
                  // The logo names the operator; the button's aria-label reads it out.
                  <img className="gift-op-logo" src={logo} alt="" width={320} height={160} />
                ) : (
                  // No official logo yet: the coloured badge alone names the operator.
                  <span className="gift-op-badge is-large" aria-hidden="true">{m.short}</span>
                )}
              </button>
            )
          })}
        </div>

        <div
          className="gift-details"
          key={channel.operator}
          style={{ ['--op-accent' as string]: meta.accent, ['--op-ink' as string]: meta.accentInk }}
          aria-live="polite"
        >
          <div className="gift-details-main">
            <span className="gift-details-label">{meta.label}</span>
            <strong className="gift-number">{formatPhone(channel.phone)}</strong>
            <span className="gift-account">
              Nom à trouver : <strong>{channel.accountName}</strong>
            </span>
          </div>
          <button type="button" className={`gift-copy ${copied ? 'is-copied' : ''}`} onClick={onCopy}>
            {copied ? <Check size={16} /> : <Copy size={16} />}
            <span>{copied ? 'Copié' : 'Copier le numéro'}</span>
          </button>
          <span className="gift-visually-hidden" role="status">
            {copied ? `Numéro ${meta.short} copié dans le presse-papiers` : ''}
          </span>
        </div>

        <button
          type="button"
          className={`gift-confirm-toggle ${confirmOpen ? 'is-open' : ''}`}
          aria-expanded={confirmOpen}
          aria-controls={`${uid}-confirm`}
          onClick={() => setConfirmOpen((o) => !o)}
        >
          <span>J’ai envoyé mon cadeau</span>
          <ChevronDown size={16} aria-hidden="true" />
        </button>

        {confirmOpen && (
          <div className="gift-confirm" id={`${uid}-confirm`}>
            <div className="gift-fields">
              <label>
                <span className="gift-label">
                  Montant <small>(facultatif)</small>
                </span>
                <span className="gift-amount">
                  <input
                    inputMode="numeric"
                    placeholder="10 000"
                    value={formatAmount(amount)}
                    maxLength={15}
                    onChange={(e) => setAmount(e.target.value.replace(/\D/g, '').slice(0, 12))}
                  />
                  <span>FCFA</span>
                </span>
              </label>
              <label>
                <span className="gift-label">
                  Votre nom <small>(facultatif)</small>
                </span>
                <input value={guestName} maxLength={80} placeholder="Prénom et nom" onChange={(e) => setGuestName(e.target.value)} />
              </label>
              <label className="gift-field-wide">
                <span className="gift-label">
                  Un petit mot <small>(facultatif)</small>
                </span>
                <textarea
                  rows={2}
                  maxLength={500}
                  placeholder="Je vous souhaite beaucoup de bonheur !"
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                />
              </label>
            </div>

            <div className="gift-shot">
              <input
                ref={fileInput}
                id={`${uid}-shot`}
                type="file"
                accept="image/*"
                className="gift-visually-hidden"
                onChange={onPickFile}
              />
              {preview && file ? (
                <div className="gift-shot-preview">
                  <img src={preview} alt="Aperçu de votre capture d’écran" />
                  <span>
                    <strong>Capture jointe</strong>
                    <small>Elle reste sur votre téléphone.</small>
                  </span>
                  <button type="button" className="gift-shot-remove" onClick={releaseFile} aria-label="Retirer la capture">
                    <X size={16} />
                  </button>
                </div>
              ) : (
                <label htmlFor={`${uid}-shot`} className="gift-shot-pick">
                  <ImagePlus size={17} />
                  <span>
                    Joindre une capture <small>(facultatif)</small>
                  </span>
                </label>
              )}
              {file && !fileShareable && (
                <p className="gift-note">
                  Votre navigateur ne peut pas envoyer la capture lui-même : dans la discussion WhatsApp, ajoutez-la avec
                  le trombone 📎.
                </p>
              )}
            </div>

            <button type="button" className="gift-whatsapp" onClick={sendMessage}>
              <MessageCircle size={18} />
              <span>Envoyer le message aux mariés</span>
            </button>
            {file && fileShareable && (
              <button type="button" className="gift-shot-send" onClick={sendScreenshot}>
                <ImagePlus size={17} />
                <span>Envoyer la capture</span>
              </button>
            )}
            {file && fileShareable && (
              <p className="gift-hint">
                WhatsApp vous demandera où envoyer l’image : choisissez la discussion de {couple}. Le message est aussi
                copié pour le coller en légende.
              </p>
            )}

            <p className="gift-status" role="status">
              {status.kind === 'message-opened' &&
                (directChat
                  ? 'La discussion avec les mariés s’ouvre, votre message est prêt : appuyez sur Envoyer.'
                  : 'WhatsApp s’ouvre avec votre message : choisissez la discussion des mariés puis envoyez.')}
              {status.kind === 'shot-shared' &&
                'Capture transmise à WhatsApp. Vérifiez qu’elle est bien partie dans la discussion des mariés.'}
              {status.kind === 'shot-cancelled' && 'Envoi de la capture annulé : rien n’a été envoyé.'}
              {status.kind === 'shot-failed' &&
                'Le partage n’a pas pu s’ouvrir : ajoutez la capture dans la discussion avec le trombone 📎.'}
            </p>
          </div>
        )}
      </div>
    </div>
  )
}
