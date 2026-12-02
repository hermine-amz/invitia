import { useEffect, useState } from 'react'
import { Check, Copy, ExternalLink, HeartHandshake, MessageCircle, RefreshCw } from 'lucide-react'
import { createOrRenewShareToken, disableShareToken, loadShareToken, shareUrl } from './api'
import './couple.css'

type Confirm = 'renew' | 'disable' | null

/**
 * Dashboard card: a private link the couple opens to follow their guests' answers live.
 * Read-only for them; the owner can change it (old link dies) or switch it off.
 */
export function CoupleShareCard({ eventId, couple }: { eventId: string; couple: string }) {
  const [token, setToken] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [confirm, setConfirm] = useState<Confirm>(null)
  const [copied, setCopied] = useState(false)
  const [status, setStatus] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null)

  useEffect(() => {
    let alive = true
    loadShareToken(eventId).then(({ token, error }) => {
      if (!alive) return
      setToken(token)
      if (error) setStatus({ kind: 'error', text: error })
      setLoading(false)
    })
    return () => {
      alive = false
    }
  }, [eventId])

  const url = token ? shareUrl(token) : ''

  const create = async (renew: boolean) => {
    setBusy(true)
    setStatus(null)
    const { token: next, error } = await createOrRenewShareToken(eventId)
    setBusy(false)
    setConfirm(null)
    if (error || !next) return setStatus({ kind: 'error', text: error ?? 'Le lien n’a pas pu être créé.' })
    setToken(next)
    setStatus({
      kind: 'ok',
      text: renew ? 'Nouveau lien créé. L’ancien ne fonctionne plus : envoyez celui-ci aux mariés.' : 'Lien créé. Envoyez-le aux mariés.',
    })
  }

  const disable = async () => {
    setBusy(true)
    setStatus(null)
    const { error } = await disableShareToken(eventId)
    setBusy(false)
    setConfirm(null)
    if (error) return setStatus({ kind: 'error', text: error })
    setToken(null)
    setStatus({ kind: 'ok', text: 'Lien désactivé. Les mariés n’ont plus accès au suivi.' })
  }

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      setStatus({ kind: 'error', text: 'Copie impossible : sélectionnez le lien et copiez-le manuellement.' })
    }
  }

  const whatsapp =
    'https://wa.me/?text=' +
    encodeURIComponent(
      `Bonjour ${couple} ✨\nVoici votre lien privé pour suivre en direct les réponses de vos invités :\n${url}\n\nGardez-le pour vous : toute personne qui a ce lien peut voir la liste.`,
    )

  return (
    <section className="client-detail-card couple-share" aria-labelledby="couple-share-title">
      <div className="section-heading">
        <div>
          <h2 id="couple-share-title">Suivi des mariés</h2>
          <p>Un lien privé pour que les mariés voient les réponses en direct, sans compte ni mot de passe.</p>
        </div>
        <span className={'pill ' + (token ? 'pill-live' : 'pill-draft')}>
          <i />
          {token ? 'Lien actif' : 'Aucun lien'}
        </span>
      </div>

      {loading ? (
        <p className="muted">Chargement…</p>
      ) : token ? (
        <>
          <div className="couple-share-link">
            <input readOnly value={url} aria-label="Lien de suivi des mariés" onFocus={(e) => e.currentTarget.select()} />
            <button type="button" className="secondary-button" onClick={copy}>
              {copied ? <Check size={15} /> : <Copy size={15} />} {copied ? 'Copié' : 'Copier'}
            </button>
          </div>
          <div className="couple-share-actions">
            <a className="primary-button" href={whatsapp} target="_blank" rel="noreferrer">
              <MessageCircle size={15} /> Envoyer sur WhatsApp
            </a>
            <a className="secondary-button" href={url} target="_blank" rel="noreferrer">
              <ExternalLink size={15} /> Voir comme les mariés
            </a>
          </div>
          <p className="couple-share-note">
            Lecture seule : nom, réponse, nombre de personnes et message. Les e-mails et téléphones des invités ne sont
            jamais affichés.
          </p>
          <div className="couple-share-danger">
            {confirm ? (
              <span className="gift-confirm-delete">
                {confirm === 'renew'
                  ? 'Créer un nouveau lien ? L’ancien cessera de fonctionner.'
                  : 'Désactiver le lien ? Les mariés n’auront plus accès au suivi.'}
                <button type="button" className="secondary-button" onClick={() => setConfirm(null)} disabled={busy}>
                  Annuler
                </button>
                <button
                  type="button"
                  className="primary-button danger-button"
                  onClick={() => (confirm === 'renew' ? create(true) : disable())}
                  disabled={busy}
                >
                  {confirm === 'renew' ? 'Oui, changer' : 'Oui, désactiver'}
                </button>
              </span>
            ) : (
              <>
                <button type="button" className="text-button" onClick={() => setConfirm('renew')} disabled={busy}>
                  <RefreshCw size={13} /> Changer le lien
                </button>
                <button type="button" className="text-button is-danger" onClick={() => setConfirm('disable')} disabled={busy}>
                  Désactiver
                </button>
              </>
            )}
          </div>
        </>
      ) : (
        <div className="couple-share-empty">
          <HeartHandshake size={20} />
          <p>Créez le lien, puis envoyez-le aux mariés sur WhatsApp. Ils verront chaque nouvelle réponse arriver.</p>
          <button type="button" className="primary-button" onClick={() => create(false)} disabled={busy}>
            {busy ? 'Création…' : 'Créer le lien de suivi'}
          </button>
        </div>
      )}

      {status && (
        <p className={status.kind === 'ok' ? 'auth-notice' : 'auth-error'} role={status.kind === 'ok' ? 'status' : 'alert'}>
          {status.text}
        </p>
      )}
    </section>
  )
}
