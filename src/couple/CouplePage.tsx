import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useParams } from 'react-router-dom'
import { CalendarDays, ExternalLink, MapPin, RefreshCw, Search } from 'lucide-react'
import { fetchCoupleView, type CoupleGuest, type CoupleView } from './api'
import './couple.css'

const REFRESH_MS = 20_000

type Filter = 'all' | 'yes' | 'no' | 'maybe'

const people = (g: CoupleGuest) => Math.max(1, g.party_size ?? 1)

function ago(iso: string, now: number) {
  const s = Math.max(0, Math.round((now - new Date(iso).getTime()) / 1000))
  if (s < 60) return 'à l’instant'
  const m = Math.round(s / 60)
  if (m < 60) return `il y a ${m} min`
  const h = Math.round(m / 60)
  if (h < 24) return `il y a ${h} h`
  return new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })
}

/**
 * /suivi/:token — the couple's private, read-only view of their RSVPs.
 * Refreshes by itself every 20 s while the page is on screen, and as soon as it comes back.
 */
export default function CouplePage() {
  const { token = '' } = useParams()
  const [view, setView] = useState<CoupleView | null>(null)
  const [state, setState] = useState<'loading' | 'ready' | 'invalid' | 'error'>('loading')
  const [error, setError] = useState('')
  const [updatedAt, setUpdatedAt] = useState(0)
  const [now, setNow] = useState(Date.now())
  const [refreshing, setRefreshing] = useState(false)
  const [filter, setFilter] = useState<Filter>('all')
  const [query, setQuery] = useState('')
  const [fresh, setFresh] = useState<Set<string>>(new Set())
  const known = useRef<Set<string> | null>(null)

  const load = useCallback(async () => {
    setRefreshing(true)
    const { view, error } = await fetchCoupleView(token)
    setRefreshing(false)
    if (error) {
      // Keep showing the last list if a refresh fails (e.g. weak network).
      setState((s) => (s === 'ready' ? s : 'error'))
      setError(error)
      return
    }
    if (!view) {
      setView(null)
      setState('invalid')
      return
    }
    // Highlight answers that arrived since the page was opened.
    const ids = new Set(view.guests.map((g) => g.id))
    if (known.current) {
      const added = view.guests.filter((g) => !known.current!.has(g.id)).map((g) => g.id)
      if (added.length) setFresh((f) => new Set([...f, ...added]))
    }
    known.current = ids
    setView(view)
    setError('')
    setState('ready')
    setUpdatedAt(Date.now())
  }, [token])

  useEffect(() => {
    load()
    let timer = window.setInterval(() => !document.hidden && load(), REFRESH_MS)
    const onVisible = () => {
      if (document.hidden) return
      load()
      window.clearInterval(timer)
      timer = window.setInterval(() => !document.hidden && load(), REFRESH_MS)
    }
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('focus', onVisible)
    const clock = window.setInterval(() => setNow(Date.now()), 5000)
    return () => {
      window.clearInterval(timer)
      window.clearInterval(clock)
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('focus', onVisible)
    }
  }, [load])

  // Private page: never indexed, couple's names in the tab.
  useEffect(() => {
    const meta = document.createElement('meta')
    meta.name = 'robots'
    meta.content = 'noindex, nofollow'
    document.head.appendChild(meta)
    const prev = document.title
    return () => {
      meta.remove()
      document.title = prev
    }
  }, [])
  useEffect(() => {
    if (view) document.title = `Réponses · ${view.event.hosts || view.event.title}`
  }, [view])

  const guests = view?.guests ?? []
  const stats = useMemo(() => {
    const yes = guests.filter((g) => g.attendance === 'yes')
    return {
      yes: yes.length,
      expected: yes.reduce((n, g) => n + people(g), 0),
      no: guests.filter((g) => g.attendance === 'no').length,
      maybe: guests.filter((g) => g.attendance === 'maybe').length,
      total: guests.length,
    }
  }, [guests])

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase()
    return guests.filter(
      (g) => (filter === 'all' || g.attendance === filter) && (!q || g.full_name.toLowerCase().includes(q)),
    )
  }, [guests, filter, query])

  if (state === 'loading') {
    return (
      <div className="cp cp-center">
        <img src="/brand/invitia-bordeaux.svg" alt="invitia" className="cp-logo" />
        <p>Chargement des réponses…</p>
      </div>
    )
  }

  if (state === 'invalid' || (state === 'error' && !view)) {
    return (
      <div className="cp cp-center">
        <img src="/brand/invitia-bordeaux.svg" alt="invitia" className="cp-logo" />
        <h1>{state === 'invalid' ? 'Ce lien n’est plus actif' : 'Impossible de charger les réponses'}</h1>
        <p>
          {state === 'invalid'
            ? 'Il a peut-être été remplacé par un nouveau lien. Demandez à Invitia de vous renvoyer le bon lien.'
            : error}
        </p>
        {state === 'error' && (
          <button type="button" className="cp-btn" onClick={load}>
            Réessayer
          </button>
        )}
      </div>
    )
  }

  const ev = view!.event
  const date = ev.event_date ? new Date(ev.event_date) : null
  const label = (a: CoupleGuest['attendance']) => (a === 'yes' ? 'Présent(e)' : a === 'no' ? 'Absent(e)' : 'À confirmer')
  const filters: { id: Filter; label: string; count: number }[] = [
    { id: 'all', label: 'Toutes', count: stats.total },
    { id: 'yes', label: 'Présents', count: stats.yes },
    { id: 'no', label: 'Absents', count: stats.no },
    ...(stats.maybe ? [{ id: 'maybe' as Filter, label: 'À confirmer', count: stats.maybe }] : []),
  ]

  return (
    <div className="cp">
      <header className="cp-hero">
        <img src="/brand/invitia-creme.svg" alt="invitia" className="cp-logo" />
        <p className="cp-kicker">Suivi des réponses</p>
        <h1>{ev.hosts || ev.title}</h1>
        <div className="cp-meta">
          {date && (
            <span>
              <CalendarDays size={14} />
              {(() => {
                const d = date.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
                return d.charAt(0).toUpperCase() + d.slice(1)
              })()}
            </span>
          )}
          {ev.venue_name && (
            <span>
              <MapPin size={14} />
              {ev.venue_name}
            </span>
          )}
        </div>
        <div className="cp-live">
          <i className={refreshing ? 'is-busy' : ''} />
          En direct · mis à jour {updatedAt ? ago(new Date(updatedAt).toISOString(), now) : '…'}
          <button type="button" onClick={load} aria-label="Actualiser maintenant" disabled={refreshing}>
            <RefreshCw size={14} />
          </button>
        </div>
        {error && <p className="cp-warn">Connexion instable : nouvel essai automatique dans quelques secondes.</p>}
      </header>

      <main className="cp-main">
        <section className="cp-stats" aria-label="Résumé">
          <div className="cp-stat is-main">
            <strong>{stats.expected}</strong>
            <span>personne{stats.expected > 1 ? 's' : ''} attendue{stats.expected > 1 ? 's' : ''}</span>
          </div>
          <div className="cp-stat">
            <strong>{stats.yes}</strong>
            <span>réponse{stats.yes > 1 ? 's' : ''} « oui »</span>
          </div>
          <div className="cp-stat">
            <strong>{stats.no}</strong>
            <span>absent{stats.no > 1 ? 's' : ''}</span>
          </div>
          <div className="cp-stat">
            <strong>{stats.total}</strong>
            <span>réponse{stats.total > 1 ? 's' : ''} au total</span>
          </div>
        </section>

        <div className="cp-tools">
          <div className="cp-filters" role="tablist" aria-label="Filtrer">
            {filters.map((f) => (
              <button
                key={f.id}
                type="button"
                role="tab"
                aria-selected={filter === f.id}
                className={filter === f.id ? 'is-active' : ''}
                onClick={() => setFilter(f.id)}
              >
                {f.label} <em>{f.count}</em>
              </button>
            ))}
          </div>
          <label className="cp-search">
            <Search size={16} />
            <input
              type="search"
              placeholder="Rechercher un invité"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
        </div>

        {stats.total === 0 ? (
          <p className="cp-empty">
            Aucune réponse pour l’instant. Dès qu’un invité répond, il apparaît ici automatiquement.
          </p>
        ) : shown.length === 0 ? (
          <p className="cp-empty">Aucun invité ne correspond.</p>
        ) : (
          <ul className="cp-list">
            {shown.map((g) => (
              <li key={g.id} className={fresh.has(g.id) ? 'is-new' : ''}>
                <div className="cp-row">
                  <div>
                    <strong>{g.full_name}</strong>
                    <small>
                      {g.attendance === 'yes' ? `${people(g)} personne${people(g) > 1 ? 's' : ''} · ` : ''}
                      {ago(g.created_at, now)}
                      {fresh.has(g.id) && <b className="cp-new">Nouveau</b>}
                    </small>
                  </div>
                  <span className={`cp-pill is-${g.attendance}`}>{label(g.attendance)}</span>
                </div>
                {g.message && <p className="cp-msg">« {g.message} »</p>}
              </li>
            ))}
          </ul>
        )}

        <footer className="cp-footer">
          <a href={`/i/${ev.slug}`} target="_blank" rel="noreferrer">
            <ExternalLink size={14} /> Voir l’invitation
          </a>
          <span>Page privée · ne la partagez qu’avec vos proches de confiance.</span>
        </footer>
      </main>
    </div>
  )
}
