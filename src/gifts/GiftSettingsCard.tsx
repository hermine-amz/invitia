import { useEffect, useMemo, useState } from 'react'
import { Check, Gift, Trash2 } from 'lucide-react'
import {
  GIFT_LOGOS,
  GIFT_OPERATOR_IDS,
  GIFT_OPERATORS,
  formatPhone,
  isValidPhone,
  isValidWhatsApp,
  normalizePhone,
  normalizeWhatsApp,
  type GiftOperatorId,
} from './gifts'
import { deleteGiftSettings, loadGiftSettings, saveGiftSettings, type GiftSettingsRow } from './api'
import './gifts.css'

interface OperatorForm {
  enabled: boolean
  number: string
  name: string
}

interface FormState {
  enabled: boolean
  operators: Record<GiftOperatorId, OperatorForm>
  whatsapp: string
}

const emptyForm = (): FormState => ({
  enabled: false,
  operators: {
    mtn: { enabled: false, number: '', name: '' },
    moov: { enabled: false, number: '', name: '' },
    celtiis: { enabled: false, number: '', name: '' },
  },
  whatsapp: '',
})

function fromRow(row: GiftSettingsRow | null): FormState {
  if (!row) return emptyForm()
  const op = (id: GiftOperatorId): OperatorForm => ({
    enabled: row[`${id}_enabled`],
    number: row[`${id}_number`] ? formatPhone(row[`${id}_number`] as string) : '',
    name: row[`${id}_name`] ?? '',
  })
  return {
    enabled: row.enabled,
    operators: { mtn: op('mtn'), moov: op('moov'), celtiis: op('celtiis') },
    whatsapp: row.whatsapp_number ?? '',
  }
}

type Errors = Partial<Record<`${GiftOperatorId}.number` | `${GiftOperatorId}.name` | 'whatsapp' | 'global', string>>

function validate(form: FormState): Errors {
  const errors: Errors = {}
  for (const id of GIFT_OPERATOR_IDS) {
    const op = form.operators[id]
    const number = normalizePhone(op.number)
    const name = op.name.trim()
    if (op.number.trim() && !isValidPhone(number)) errors[`${id}.number`] = 'Numéro invalide (8 à 15 chiffres).'
    if (name && (name.length < 2 || name.length > 80)) errors[`${id}.name`] = 'Entre 2 et 80 caractères.'
    if (op.enabled) {
      if (!op.number.trim()) errors[`${id}.number`] = 'Numéro requis pour activer cet opérateur.'
      if (!name) errors[`${id}.name`] = '« Nom à trouver » requis.'
    }
  }
  const wa = normalizeWhatsApp(form.whatsapp)
  if (form.whatsapp.trim() && !isValidWhatsApp(wa)) errors.whatsapp = 'Numéro WhatsApp invalide (avec l’indicatif, ex. 229…).'
  if (form.enabled && !GIFT_OPERATOR_IDS.some((id) => form.operators[id].enabled))
    errors.global = 'Activez au moins un opérateur pour proposer les cadeaux aux invités.'
  return errors
}

/**
 * « Cadeaux » settings of an event (dashboard). Only the event owner can read or save
 * them (RLS); guests only ever receive the enabled operators of a published invitation.
 */
export function GiftSettingsCard({ eventId, published }: { eventId: string; published: boolean }) {
  const [form, setForm] = useState<FormState>(emptyForm)
  const [saved, setSaved] = useState<FormState>(emptyForm)
  const [hasRow, setHasRow] = useState(false)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [errors, setErrors] = useState<Errors>({})
  const [status, setStatus] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)

  useEffect(() => {
    let alive = true
    loadGiftSettings(eventId).then(({ data, error }) => {
      if (!alive) return
      if (error) setStatus({ kind: 'error', text: 'Chargement des cadeaux impossible : ' + error })
      const next = fromRow(data)
      setForm(next)
      setSaved(next)
      setHasRow(Boolean(data))
      setLoading(false)
    })
    return () => {
      alive = false
    }
  }, [eventId])

  const dirty = useMemo(() => JSON.stringify(form) !== JSON.stringify(saved), [form, saved])
  const activeCount = GIFT_OPERATOR_IDS.filter((id) => form.operators[id].enabled).length

  const setOperator = (id: GiftOperatorId, patch: Partial<OperatorForm>) => {
    setForm((f) => ({ ...f, operators: { ...f.operators, [id]: { ...f.operators[id], ...patch } } }))
    setStatus(null)
  }

  const clearOperator = (id: GiftOperatorId) => setOperator(id, { enabled: false, number: '', name: '' })

  const save = async (e: React.FormEvent) => {
    e.preventDefault()
    const found = validate(form)
    setErrors(found)
    if (Object.keys(found).length) {
      setStatus({ kind: 'error', text: 'Corrigez les champs signalés avant d’enregistrer.' })
      return
    }
    setBusy(true)
    const op = (id: GiftOperatorId) => {
      const number = normalizePhone(form.operators[id].number)
      const name = form.operators[id].name.trim()
      return {
        [`${id}_enabled`]: form.operators[id].enabled,
        [`${id}_number`]: number || null,
        [`${id}_name`]: name || null,
      }
    }
    const wa = normalizeWhatsApp(form.whatsapp)
    const { error } = await saveGiftSettings(eventId, {
      enabled: form.enabled,
      ...op('mtn'),
      ...op('moov'),
      ...op('celtiis'),
      whatsapp_number: wa || null,
    } as Parameters<typeof saveGiftSettings>[1])
    setBusy(false)
    if (error) {
      setStatus({ kind: 'error', text: error })
      return
    }
    const normalized: FormState = {
      ...form,
      operators: {
        mtn: { ...form.operators.mtn, number: form.operators.mtn.number ? formatPhone(normalizePhone(form.operators.mtn.number)) : '' },
        moov: { ...form.operators.moov, number: form.operators.moov.number ? formatPhone(normalizePhone(form.operators.moov.number)) : '' },
        celtiis: { ...form.operators.celtiis, number: form.operators.celtiis.number ? formatPhone(normalizePhone(form.operators.celtiis.number)) : '' },
      },
      whatsapp: wa,
    }
    setForm(normalized)
    setSaved(normalized)
    setHasRow(true)
    setStatus({ kind: 'ok', text: 'Paramètres des cadeaux enregistrés.' })
  }

  const remove = async () => {
    setBusy(true)
    const { error } = await deleteGiftSettings(eventId)
    setBusy(false)
    setConfirmDelete(false)
    if (error) {
      setStatus({ kind: 'error', text: 'Suppression impossible : ' + error })
      return
    }
    const empty = emptyForm()
    setForm(empty)
    setSaved(empty)
    setHasRow(false)
    setErrors({})
    setStatus({ kind: 'ok', text: 'Toutes les coordonnées de cadeaux ont été supprimées.' })
  }

  return (
    <section className="client-detail-card gift-settings" aria-labelledby="gift-settings-title">
      <div className="section-heading">
        <div>
          <h2 id="gift-settings-title">Cadeaux des mariés</h2>
          <p>Mobile Money : les invités envoient eux-mêmes leur cadeau, aucun argent ne transite par Invitia.</p>
        </div>
        <span className={'pill ' + (form.enabled && activeCount ? 'pill-live' : 'pill-draft')}>
          <i />
          {form.enabled && activeCount ? `Actif · ${activeCount} opérateur${activeCount > 1 ? 's' : ''}` : 'Désactivé'}
        </span>
      </div>

      {loading ? (
        <p className="muted">Chargement des paramètres…</p>
      ) : (
        <form onSubmit={save} noValidate>
          <label className="gift-switch-row">
            <span>
              <strong>Proposer les cadeaux sur l’invitation</strong>
              <small>
                {published
                  ? 'La section « Un cadeau pour les mariés » apparaît sur l’invitation publiée.'
                  : 'Visible par les invités dès que l’invitation sera publiée.'}
              </small>
            </span>
            <input
              type="checkbox"
              role="switch"
              className="gift-switch"
              checked={form.enabled}
              onChange={(e) => {
                setForm((f) => ({ ...f, enabled: e.target.checked }))
                setStatus(null)
              }}
            />
          </label>
          {errors.global && <p className="gift-field-error" role="alert">{errors.global}</p>}

          <div className="gift-operator-list">
            {GIFT_OPERATOR_IDS.map((id) => {
              const op = form.operators[id]
              const meta = GIFT_OPERATORS[id]
              return (
                <fieldset
                  key={id}
                  className={`gift-operator-settings ${op.enabled ? 'is-on' : ''}`}
                  style={{ ['--op-accent' as string]: meta.accent, ['--op-ink' as string]: meta.accentInk }}
                >
                  <legend className="gift-visually-hidden">{meta.label}</legend>
                  <div className="gift-operator-head">
                    {GIFT_LOGOS[id] ? (
                      <img className="gift-op-mini-logo" src={GIFT_LOGOS[id]} alt="" width={320} height={160} />
                    ) : (
                      <span className="gift-op-badge" aria-hidden="true">{meta.short}</span>
                    )}
                    <strong>{meta.label}</strong>
                    <input
                      type="checkbox"
                      role="switch"
                      className="gift-switch"
                      aria-label={`Activer ${meta.label}`}
                      checked={op.enabled}
                      onChange={(e) => setOperator(id, { enabled: e.target.checked })}
                    />
                  </div>
                  <div className="gift-operator-fields">
                    <label>
                      Numéro {meta.short}
                      <input
                        inputMode="tel"
                        autoComplete="off"
                        placeholder="Ex. 01 97 00 00 00"
                        value={op.number}
                        maxLength={24}
                        aria-invalid={Boolean(errors[`${id}.number`])}
                        onChange={(e) => setOperator(id, { number: e.target.value })}
                      />
                      {errors[`${id}.number`] && <span className="gift-field-error">{errors[`${id}.number`]}</span>}
                    </label>
                    <label>
                      Nom à trouver
                      <input
                        autoComplete="off"
                        placeholder="Nom affiché lors du transfert"
                        value={op.name}
                        maxLength={80}
                        aria-invalid={Boolean(errors[`${id}.name`])}
                        onChange={(e) => setOperator(id, { name: e.target.value })}
                      />
                      {errors[`${id}.name`] && <span className="gift-field-error">{errors[`${id}.name`]}</span>}
                    </label>
                  </div>
                  {(op.number || op.name) && (
                    <button type="button" className="gift-clear-link" onClick={() => clearOperator(id)}>
                      Effacer les coordonnées {meta.short}
                    </button>
                  )}
                </fieldset>
              )
            })}
          </div>

          <label className="gift-whatsapp-field">
            <span className="gift-label">WhatsApp des mariés <small>(facultatif)</small></span>
            <input
              inputMode="tel"
              autoComplete="off"
              placeholder="Avec l’indicatif, ex. 229 01 97 00 00 00"
              value={form.whatsapp}
              maxLength={24}
              aria-invalid={Boolean(errors.whatsapp)}
              onChange={(e) => {
                setForm((f) => ({ ...f, whatsapp: e.target.value }))
                setStatus(null)
              }}
            />
            <span className="gift-field-hint">
              Les invités pourront vous envoyer leur message de confirmation directement. Sans numéro, WhatsApp leur
              demandera de choisir un contact.
            </span>
            {errors.whatsapp && <span className="gift-field-error">{errors.whatsapp}</span>}
          </label>

          {status && (
            <p className={status.kind === 'ok' ? 'auth-notice' : 'auth-error'} role={status.kind === 'ok' ? 'status' : 'alert'}>
              {status.text}
            </p>
          )}

          <div className="gift-settings-actions">
            {hasRow &&
              (confirmDelete ? (
                <span className="gift-confirm-delete">
                  Supprimer toutes les coordonnées ?
                  <button type="button" className="secondary-button" onClick={() => setConfirmDelete(false)} disabled={busy}>
                    Annuler
                  </button>
                  <button type="button" className="primary-button danger-button" onClick={remove} disabled={busy}>
                    Oui, supprimer
                  </button>
                </span>
              ) : (
                <button type="button" className="secondary-button" onClick={() => setConfirmDelete(true)} disabled={busy}>
                  <Trash2 size={15} /> Tout supprimer
                </button>
              ))}
            <button type="submit" className="primary-button" disabled={busy || !dirty}>
              {busy ? 'Enregistrement…' : dirty ? 'Enregistrer' : 'Enregistré'} {dirty ? <Gift size={15} /> : <Check size={15} />}
            </button>
          </div>
        </form>
      )}
    </section>
  )
}
