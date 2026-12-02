import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import { Link, Navigate, Outlet, Route, Routes, useNavigate, useParams, useLocation } from 'react-router-dom'
import { ArrowUpRight, ArrowLeft, CalendarDays, Check, Copy, Eye, Gift, LayoutDashboard, LogOut, MapPin, Plus, Users, X, Pencil, Send, Search } from 'lucide-react'
import type { Session } from '@supabase/supabase-js'
import { isSupabaseConfigured, supabase } from './lib/supabase'
import ClientsPage from './ClientsPage'
import TraditionalDemo from './TraditionalDemo'
const Landing = lazy(() => import('./landing/Landing'))
const CouplePage = lazy(() => import('./couple/CouplePage'))
import { GiftSection } from './gifts/GiftSection'
import { GiftSettingsCard } from './gifts/GiftSettingsCard'
import { CoupleShareCard } from './couple/CoupleShareCard'
import { fetchPublicGiftConfig } from './gifts/api'
import type { GiftConfig } from './gifts/gifts'

type EventRow = {
  id: string; title: string; event_type: string; hosts: string | null; event_date: string | null
  venue_name: string | null; venue_address: string | null; slug: string
  status: 'draft' | 'published' | 'archived'; cover_image_url: string | null; order_id?: string | null
}
type ClientOption = { id: string; full_name: string }
type OrderOption = { id: string; title: string; client_id: string }
type GuestRow = { id: string; event_id: string; full_name: string; attendance: 'yes' | 'no' | 'maybe'; created_at: string }

export type InvitationAttendance = 'yes' | 'no' | 'maybe'
export type InvitationEvent = { id: string; title: string; event_type?: string | null; hosts: string | null; event_date: string | null; venue_name: string | null; venue_address: string | null; maps_url: string | null; cover_image_url: string | null; gallery: unknown; schedule: unknown; design: Record<string, unknown> | null; settings: Record<string, unknown> | null }
export type InvitationRSVPDetails = { partySize?: number; message?: string }
export type ClientInvitationProps = { event: InvitationEvent; onRSVP: (fullName: string, attendance: InvitationAttendance, details?: InvitationRSVPDetails) => Promise<boolean>; sent: boolean; error: string; gifts?: GiftConfig | null }
// Each folder in src/clients/<event-slug>/ can provide a fully bespoke public invitation page.
const clientInvitationModules = import.meta.glob<{ default: React.ComponentType<ClientInvitationProps> }>('./clients/*/Invitation.tsx')

/** Where to go after signing in: the private page the visitor asked for, else the dashboard. */
function afterLogin(location: ReturnType<typeof useLocation>) {
  const from = (location.state as { from?: string } | null)?.from
  return from && from.startsWith('/dashboard') ? from : '/dashboard'
}

/** Guards every dashboard page: without a session, go to /login and come back afterwards. */
function RequireAuth({ session }: { session: Session | null }) {
  const location = useLocation()
  if (!session) return <Navigate to="/login" replace state={{ from: location.pathname + location.search + location.hash }} />
  return <Outlet />
}

/** /events/…, /guests, /clients/… → /dashboard/… (bookmarks made before the move). */
function LegacyRedirect() {
  const location = useLocation()
  return <Navigate to={'/dashboard' + location.pathname + location.search + location.hash} replace />
}

/**
 * <input type="datetime-local"> works in the user's local time, the database stores an instant.
 * Convert both ways so « 11:00 » typed in Cotonou is saved, and shown back, as 11:00 in Cotonou.
 */
function isoToLocalInput(iso: string | null) {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`
}
function localInputToIso(value: string) {
  if (!value) return null
  const d = new Date(value) // parsed as local time
  return Number.isNaN(d.getTime()) ? null : d.toISOString()
}

function App() {
  const location = useLocation()
  const [session, setSession] = useState<Session | null>(null)
  const [checking, setChecking] = useState(true)
  useEffect(() => {
    if (!supabase) { setChecking(false); return }
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setChecking(false) })
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, next) => setSession(next))
    return () => subscription.unsubscribe()
  }, [])
  if (checking) return <div className="auth-loading">Chargement de votre espace sécurisé…</div>
  return <Routes>
    <Route path="/demo/priscy-jux" element={<TraditionalDemo />} />
    <Route path="/i/:slug" element={<InvitationPage />} />
    {/* Couple's private, read-only RSVP follow-up (secret link created in the dashboard) */}
    <Route path="/suivi/:token" element={<Suspense fallback={null}><CouplePage /></Suspense>} />
    {/* Public site */}
    <Route path="/" element={<Suspense fallback={null}><Landing signedIn={Boolean(session)} /></Suspense>} />
    {/* Authentication: a signed-in user goes straight back to where they were heading */}
    <Route path="/login" element={session ? <Navigate to={afterLogin(location)} replace /> : <LoginPage />} />
    <Route path="/reset-password" element={session ? <PasswordResetPage /> : <Navigate to="/login" replace />} />
    {/* Private dashboard: every page requires a session */}
    <Route path="/dashboard" element={<RequireAuth session={session} />}>
      <Route index element={<Dashboard session={session!} />} />
      <Route path="events" element={<Dashboard session={session!} />} />
      <Route path="events/:eventId" element={<EventDetailPage session={session!} />} />
      <Route path="guests" element={<GuestsPage session={session!} />} />
      <Route path="clients" element={<ClientsPage session={session!} />} />
      <Route path="clients/:clientId" element={<ClientsPage session={session!} />} />
    </Route>
    {/* Old dashboard links keep working */}
    <Route path="/events/*" element={<LegacyRedirect />} />
    <Route path="/guests" element={<LegacyRedirect />} />
    <Route path="/clients/*" element={<LegacyRedirect />} />
    <Route path="*" element={<Navigate to="/" replace />} />
  </Routes>
}

function LoginPage() {
  const redirectTo = afterLogin(useLocation())
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [resetMode, setResetMode] = useState(false)
  const navigate = useNavigate()
  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!supabase) return
    setBusy(true); setError(''); setNotice('')
    if (resetMode) {
      const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: location.origin + '/reset-password' })
      if (error) setError(error.message); else setNotice('Si cette adresse possède un compte, un lien de réinitialisation lui sera envoyé.')
    } else {
      const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
      if (error) setError('Adresse e-mail ou mot de passe incorrect.'); else navigate(redirectTo, { replace: true })
    }
    setBusy(false)
  }
  return <div className="auth-screen"><div className="auth-card">
    <Link to="/" className="brand auth-brand"><img className="brand-logo" src="/brand/invitia-bordeaux.svg" alt="invitia" /></Link>
    <span className="eyebrow">ESPACE ADMINISTRATEUR</span>
    <h1>{resetMode ? 'Réinitialiser le mot de passe' : 'Ravie de vous revoir.'}</h1>
    <p className="muted">{resetMode ? 'Recevez un lien sécurisé par e-mail.' : 'Connectez-vous pour gérer vos événements et vos invités.'}</p>
    {!isSupabaseConfigured ? <div className="auth-alert">La connexion à Supabase n’est pas encore configurée. Ajoutez les variables d’environnement pour activer votre espace privé.</div> : <form onSubmit={submit}>
      <label>Adresse e-mail<input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="vous@exemple.com" autoComplete="username" required /></label>
      {!resetMode && <label>Mot de passe<input type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="Votre mot de passe" autoComplete="current-password" required minLength={8}/></label>}
      {error && <p className="auth-error" role="alert">{error}</p>}{notice && <p className="auth-notice" role="status">{notice}</p>}
      <button className="primary-button auth-submit" disabled={busy}>{busy ? 'Veuillez patienter…' : resetMode ? 'Envoyer le lien' : 'Se connecter'} <ArrowUpRight size={16}/></button>
      <button type="button" className="auth-link" onClick={() => {setResetMode(!resetMode);setError('');setNotice('')}}>{resetMode ? 'Retour à la connexion' : 'Mot de passe oublié ?'}</button>
    </form>}
    <p className="auth-foot">Accès privé · Les comptes sont créés par l’administratrice.</p>
  </div></div>
}

function PasswordResetPage() {
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)
  const navigate = useNavigate()
  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!supabase) return
    if (password.length < 12) { setError('Choisissez au moins 12 caractères.'); return }
    if (password !== confirm) { setError('Les deux mots de passe ne correspondent pas.'); return }
    setBusy(true); setError('')
    const { error } = await supabase.auth.updateUser({ password })
    setBusy(false)
    if (error) setError('La mise à jour a échoué. Demandez un nouveau lien de réinitialisation.')
    else { setDone(true); window.setTimeout(() => navigate('/dashboard', { replace: true }), 1800) }
  }
  return <div className="auth-screen"><div className="auth-card"><Link to="/" className="brand auth-brand"><img className="brand-logo" src="/brand/invitia-bordeaux.svg" alt="invitia" /></Link><span className="eyebrow">SÉCURITÉ DU COMPTE</span><h1>Nouveau mot de passe.</h1><p className="muted">Choisissez un mot de passe unique d’au moins 12 caractères.</p>{done ? <p className="auth-notice">Mot de passe mis à jour. Redirection vers votre espace…</p> : <form onSubmit={submit}><label>Nouveau mot de passe<input type="password" autoComplete="new-password" minLength={12} value={password} onChange={e=>setPassword(e.target.value)} required/></label><label>Confirmer le mot de passe<input type="password" autoComplete="new-password" minLength={12} value={confirm} onChange={e=>setConfirm(e.target.value)} required/></label>{error && <p className="auth-error" role="alert">{error}</p>}<button className="primary-button auth-submit" disabled={busy}>{busy ? 'Mise à jour…' : 'Enregistrer le mot de passe'}</button></form>}</div></div>
}

function Dashboard({ session }: { session: Session }) {
  const [events, setEvents] = useState<EventRow[]>([])
  const [clients, setClients] = useState<ClientOption[]>([])
  const [orders, setOrders] = useState<OrderOption[]>([])
  const [guests, setGuests] = useState<GuestRow[]>([])
  const [loading, setLoading] = useState(true)
  const [showCreate, setShowCreate] = useState(false)
  const [selectedEvent, setSelectedEvent] = useState<EventRow | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<EventRow | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [toast, setToast] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [coverPreview, setCoverPreview] = useState('')
  const navigate = useNavigate()
  const location = useLocation()
  const isEventsPage = location.pathname === '/dashboard/events'
  const refresh = async () => {
    if (!supabase) return
    setLoading(true); setError('')
    const { data, error } = await supabase.from('invitation_events').select('id,title,event_type,hosts,event_date,venue_name,venue_address,slug,status,cover_image_url,client_id,order_id').order('created_at', { ascending: false })
    if (error) {
      console.error('[Invitia] Erreur de chargement Supabase:', error)
      setError(`Chargement Supabase : ${error.message} (code ${error.code || 'inconnu'})`)
    } else setEvents((data || []) as EventRow[])
    setLoading(false)
  }
  useEffect(() => { refresh() }, [])
  useEffect(() => {
    const loadClients = async () => {
      if (!supabase) return
      const { data } = await supabase.from('invitation_clients').select('id,full_name').order('full_name')
      setClients((data || []) as ClientOption[])
    }
    loadClients()
  }, [])
  useEffect(() => {
    if (!supabase || !events.length) { setGuests([]); return }
    const load = async () => {
      const { data } = await supabase!.from('invitation_guests').select('id,full_name,attendance,created_at,event_id').in('event_id', events.map(e => e.id)).order('created_at', { ascending: false }).limit(100)
      setGuests((data || []) as GuestRow[])
    }
    load()
  }, [events])
  const createEvent = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault(); if (!supabase) return
    const data = new FormData(e.currentTarget)
    const title = String(data.get('title') || '').trim()
    const slug = title.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')
    setSaving(true); setError('')
    try {
      const imageFile = data.get('cover_image_file')
      if (imageFile instanceof File && imageFile.size > 10 * 1024 * 1024) { setError('La photo dépasse 10 Mo. Choisissez une image plus légère.'); return }
      const result = await supabase.from('invitation_events').insert({ owner_id: session.user.id, title, event_type: String(data.get('type')), slug, client_id: orders.find(o => o.id === String(data.get('order_id') || ''))?.client_id || null, order_id: String(data.get('order_id') || '') || null, status: 'draft' }).select('id').single()
      if (result.error || !result.data) { setError(result.error?.code === '23505' ? 'Ce lien existe déjà. Modifiez légèrement le nom.' : 'Enregistrement Supabase : ' + (result.error?.message || 'événement non créé')); return }
      if (imageFile instanceof File && imageFile.size > 0) {
        const extension = imageFile.name.split('.').pop()?.toLowerCase() || 'jpg'
        const path = session.user.id + '/' + result.data.id + '/' + Date.now() + '.' + extension
        const upload = await supabase.storage.from('invitation-assets').upload(path, imageFile, { upsert: true, contentType: imageFile.type })
        if (upload.error) { setError('Événement créé, mais import de la photo impossible : ' + upload.error.message); return }
        const url = supabase.storage.from('invitation-assets').getPublicUrl(path).data.publicUrl
        const saved = await supabase.from('invitation_events').update({ cover_image_url: url }).eq('id', result.data.id)
        if (saved.error) { setError('Photo importée, mais lien impossible à enregistrer : ' + saved.error.message); return }
      }
      setShowCreate(false); setCoverPreview(''); setToast('Événement et photo enregistrés'); window.setTimeout(() => setToast(''), 2500); await refresh()
    } catch (err) { console.error('[Invitia] Erreur de création:', err); setError(err instanceof Error ? 'Connexion Supabase : ' + err.message : 'Erreur inattendue.') }
    finally { setSaving(false) }
  }
  const updateEvent = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault(); if (!supabase || !selectedEvent) return
    const data = new FormData(e.currentTarget)
    const title = String(data.get('title') || '').trim()
    const slug = String(data.get('slug') || '').trim().toLowerCase()
    let coverImageUrl = selectedEvent.cover_image_url
    const imageFile = data.get('cover_image_file')
    if (imageFile instanceof File && imageFile.size > 10 * 1024 * 1024) { setError('La photo dépasse 10 Mo. Choisissez une image plus légère.'); return }
    if (imageFile instanceof File && imageFile.size > 0) {
      const extension = imageFile.name.split('.').pop()?.toLowerCase() || 'jpg'
      const path = session.user.id + '/' + selectedEvent.id + '/' + Date.now() + '.' + extension
      const { error: uploadError } = await supabase.storage.from('invitation-assets').upload(path, imageFile, { upsert: true, contentType: imageFile.type })
      if (uploadError) { setError('Import de la photo impossible : ' + uploadError.message); return }
      coverImageUrl = supabase.storage.from('invitation-assets').getPublicUrl(path).data.publicUrl
    }
    const { error } = await supabase.from('invitation_events').update({
      title, slug, order_id: String(data.get('order_id') || '') || null, client_id: orders.find(o => o.id === String(data.get('order_id') || ''))?.client_id || null,
      hosts: String(data.get('hosts') || '').trim() || null,
      event_date: localInputToIso(String(data.get('event_date') || '')),
      venue_name: String(data.get('venue_name') || '').trim() || null,
      venue_address: String(data.get('venue_address') || '').trim() || null,
      cover_image_url: coverImageUrl,
    }).eq('id', selectedEvent.id)
    if (error) { setError(error.code === '23505' ? 'Ce lien est déjà utilisé.' : 'Modification impossible : ' + error.message); return }
    setSelectedEvent(null); setCoverPreview(''); setToast('Modifications enregistrées'); window.setTimeout(() => setToast(''), 2200); refresh()
  }
  const togglePublish = async (event: EventRow) => {
    if (!supabase) return
    if (event.status !== 'published' && (!event.event_date || !event.venue_name)) {
      setSelectedEvent(event); setToast('Complétez la date et le lieu avant publication.'); window.setTimeout(() => setToast(''), 3000); return
    }
    const next = event.status === 'published' ? 'draft' : 'published'
    const { error } = await supabase.from('invitation_events').update({ status: next }).eq('id', event.id)
    if (error) setError('Impossible de modifier le statut de cette invitation.')
    else { setToast(next === 'published' ? 'Invitation publiée' : 'Invitation repassée en brouillon'); window.setTimeout(() => setToast(''), 2500); refresh() }
  }
  const deleteEvent = async () => {
    if (!supabase || !deleteTarget) return
    setDeleting(true); setError('')
    const { error } = await supabase.from('invitation_events').delete().eq('id', deleteTarget.id)
    setDeleting(false)
    if (error) { setError('Suppression impossible : ' + error.message); return }
    setDeleteTarget(null)
    setToast('Projet supprimé'); window.setTimeout(() => setToast(''), 2500)
    await refresh()
  }
  const copyLink = async (slug: string) => { await navigator.clipboard.writeText(window.location.origin + '/i/' + slug); setToast('Lien copié'); window.setTimeout(() => setToast(''), 2200) }
  const signOut = async () => { await supabase?.auth.signOut(); navigate('/login') }
  const published = events.filter(e => e.status === 'published').length
  return <div className="app-shell">
    <aside className="sidebar"><Link to="/dashboard" className="brand"><img className="brand-logo" src="/brand/invitia-creme.svg" alt="invitia" /></Link><div className="workspace-label">ESPACE DE TRAVAIL</div><nav><Link className={"nav-link " + (!isEventsPage ? "active" : "")} to="/dashboard"><LayoutDashboard size={18}/> Vue d’ensemble</Link><Link className={"nav-link " + (isEventsPage ? "active" : "")} to="/dashboard/events"><CalendarDays size={18}/> Mes événements</Link><Link className="nav-link" to="/dashboard/clients"><Users size={18}/> Mes clients</Link><Link className="nav-link" to="/dashboard/guests"><Users size={18}/> Invités & réponses</Link></nav><div className="sidebar-bottom"><div className="profile"><div className="avatar">{(session.user.email || 'A').slice(0,1).toUpperCase()}</div><div className="profile-copy"><strong>Administratrice</strong><small>{session.user.email}</small></div><button className="icon-button" title="Se déconnecter" onClick={signOut}><LogOut size={17}/></button></div></div></aside>
    <main className="main-area"><header className="topbar"><div className="breadcrumb">Espace de travail <span>/</span> <strong>{isEventsPage ? "Mes événements" : "Vue d’ensemble"}</strong></div><div className="topbar-right"><span className="status-dot"/><span className="topbar-status">Espace privé</span></div></header>
    <div className={"content " + (isEventsPage ? "events-page-content" : "")}>{!isEventsPage && <><section className="welcome-row"><div><div className="eyebrow">VOTRE ESPACE INVITIA</div><h1>Bonjour, bienvenue sur Invitia.</h1><p className="muted">Un aperçu clair de votre activité et de vos invitations.</p></div><button className="primary-button" onClick={() => setShowCreate(true)}><Plus size={17}/> Créer une invitation</button></section>
    <section className="stats-grid"><Stat icon={<CalendarDays/>} label="Événements" value={String(events.length).padStart(2,'0')} note="Enregistrés dans votre espace"/><Stat icon={<Eye/>} label="Invitations publiées" value={String(published).padStart(2,'0')} note="Visibles par vos invités"/><Stat icon={<Users/>} label="Invités enregistrés" value={String(guests.length).padStart(2,'0')} note="Réponses reçues"/></section></>}
    <section className="events-section" id="events"><div className="section-heading"><div><h2>Vos événements</h2><p>Retrouvez et gérez toutes vos invitations.</p></div><button className="secondary-button" onClick={() => setShowCreate(true)}><Plus size={16}/> Nouvel événement</button></div>
    {error && <p className="auth-error" role="alert">{error}</p>}{loading ? <p className="muted">Chargement de vos événements…</p> : events.length === 0 ? <div className="empty-state"><CalendarDays size={28}/><h3>Votre espace est prêt.</h3><p>Créez votre premier événement pour commencer.</p><button className="primary-button" onClick={() => setShowCreate(true)}><Plus size={16}/> Créer un événement</button></div> : <div className="event-list">{events.map(e => <article className="event-card" key={e.id} onClick={() => navigate("/dashboard/events/" + e.id)} role="link" tabIndex={0} onKeyDown={ev => {if(ev.key === "Enter") navigate("/dashboard/events/" + e.id)}}><div className="event-thumb event-placeholder">{e.cover_image_url ? <img src={e.cover_image_url} alt={e.title}/> : <CalendarDays size={24}/>}</div><div className="event-info"><div className="event-title-line"><h3>{e.title}</h3><span className={'pill ' + (e.status === 'published' ? 'pill-live' : 'pill-draft')}><i/>{e.status === 'published' ? 'Publié' : e.status === 'draft' ? 'Brouillon' : 'Archivé'}</span></div><div className="event-meta"><span><CalendarDays size={14}/>{e.event_date ? new Date(e.event_date).toLocaleDateString('fr-FR') : 'Date à définir'}</span><span><MapPin size={14}/>{e.venue_name || 'Lieu à définir'}</span></div><div className="event-actions" onClick={ev => ev.stopPropagation()}><button onClick={() => copyLink(e.slug)}><Copy size={14}/> Copier le lien</button><Link to={'/i/' + e.slug}><Eye size={14}/> Aperçu</Link><button onClick={() => setSelectedEvent(e)}><Pencil size={14}/> Modifier</button><button onClick={() => togglePublish(e)}><Send size={14}/>{e.status === 'published' ? 'Dépublier' : 'Publier'}</button><button className="danger-action" onClick={() => setDeleteTarget(e)}><X size={14}/> Supprimer</button></div></div></article>)}</div>}</section>
    {!isEventsPage && <section className="overview-lower"><div className="overview-note"><span className="overview-note-icon"><CalendarDays size={20}/></span><div><strong>Gardez une longueur d’avance.</strong><p>Retrouvez vos événements, suivez leur préparation et ouvrez chaque projet pour consulter ses informations détaillées.</p></div><Link to="/dashboard/guests" className="secondary-button">Consulter les invités <ArrowUpRight size={15}/></Link></div><div className="overview-account"><span className="eyebrow">VOTRE ESPACE PRIVÉ</span><strong>Compte administrateur</strong><span>{session.user.email}</span><button className="auth-link" onClick={signOut}>Se déconnecter</button></div></section>}
    <footer className="footer">© 2026 Invitia <span>Fait pour célébrer les beaux moments.</span></footer></div></main>
    {selectedEvent && <div className="modal-backdrop" onMouseDown={e => {if(e.target === e.currentTarget) setSelectedEvent(null)}}><form className="modal event-editor" onSubmit={updateEvent}><div className="modal-head"><div><span className="eyebrow">MODIFIER L’ÉVÉNEMENT</span><h2>Les détails de votre invitation.</h2></div><button type="button" className="icon-button" onClick={() => setSelectedEvent(null)}><X/></button></div><label>Commande associée<select name="order_id" defaultValue={selectedEvent.order_id || ''}><option value="">Aucune commande associée</option>{orders.map(order => <option key={order.id} value={order.id}>{order.title} — {clients.find(c => c.id === order.client_id)?.full_name || 'Client'}</option>)}</select></label><label>Nom de l’événement<input name="title" defaultValue={selectedEvent.title} required maxLength={120}/></label><label>Lien personnalisé<input name="slug" defaultValue={selectedEvent.slug} pattern="[a-z0-9]+(-[a-z0-9]+)*" required maxLength={100}/></label><label>Noms des hôtes<input name="hosts" defaultValue={selectedEvent.hosts || ''} placeholder="Ex. Sarah & Paul" maxLength={180}/></label><label>Date et heure<input name="event_date" type="datetime-local" defaultValue={isoToLocalInput(selectedEvent.event_date)}/></label><label>Nom du lieu<input name="venue_name" defaultValue={selectedEvent.venue_name || ''} placeholder="Ex. Le Jardin d’Éden" maxLength={160}/></label><label>Adresse du lieu<input name="venue_address" defaultValue={selectedEvent.venue_address || ''} placeholder="Ville, quartier, indications" maxLength={500}/></label><label>Photo de couverture<input name="cover_image_file" type="file" accept="image/jpeg,image/png,image/webp,image/avif" onChange={e => {const f=e.target.files?.[0];if(f){const r=new FileReader();r.onload=()=>setCoverPreview(String(r.result||""));r.readAsDataURL(f)}}}/></label>{(coverPreview || selectedEvent.cover_image_url) && <div className="cover-preview-wrap"><img className="cover-preview" src={coverPreview || selectedEvent.cover_image_url || ""} alt="Aperçu de la couverture"/><span>Aperçu de la photo</span></div>}<p className="client-private-note">JPG, PNG, WEBP ou AVIF · 10 Mo maximum. Import dans Supabase à l’enregistrement.</p><div className="modal-actions"><button type="button" className="secondary-button" onClick={() => setSelectedEvent(null)}>Fermer</button><button className="primary-button" type="submit">Enregistrer <Check size={16}/></button></div></form></div>}
    {deleteTarget && <div className="modal-backdrop" role="presentation" onMouseDown={e => {if(e.target === e.currentTarget && !deleting) setDeleteTarget(null)}}><div className="modal confirm-modal" role="alertdialog" aria-modal="true" aria-labelledby="delete-event-title"><div className="modal-head"><div><span className="eyebrow">SUPPRESSION DÉFINITIVE</span><h2 id="delete-event-title">Supprimer ce projet ?</h2></div><button type="button" className="icon-button" disabled={deleting} onClick={() => setDeleteTarget(null)}><X/></button></div><p>Vous êtes sur le point de supprimer <strong>{deleteTarget.title}</strong>. Cette action supprimera également les réponses RSVP associées. Elle ne peut pas être annulée.</p><div className="modal-actions"><button type="button" className="secondary-button" disabled={deleting} onClick={() => setDeleteTarget(null)}>Annuler</button><button type="button" className="primary-button danger-button" disabled={deleting} onClick={deleteEvent}>{deleting ? 'Suppression…' : 'Oui, supprimer'}</button></div></div></div>}
    {showCreate && <div className="modal-backdrop" onMouseDown={e => {if(e.target === e.currentTarget) setShowCreate(false)}}><form className="modal" onSubmit={createEvent}><div className="modal-head"><div><span className="eyebrow">NOUVEL ÉVÉNEMENT</span><h2>Commençons par l’essentiel.</h2></div><button type="button" className="icon-button" onClick={() => setShowCreate(false)}><X/></button></div><label>Nom de l’événement<input name="title" placeholder="Ex. Mariage de Sarah & Paul" required autoFocus maxLength={120}/></label><label>Commande associée<select name="order_id" defaultValue=""><option value="">Créer sans commande associée</option>{orders.map(order => <option key={order.id} value={order.id}>{order.title} — {clients.find(c => c.id === order.client_id)?.full_name || 'Client'}</option>)}</select></label><label>Photo de couverture<input name="cover_image_file" type="file" accept="image/jpeg,image/png,image/webp,image/avif" onChange={e => {const f=e.target.files?.[0];if(f){const r=new FileReader();r.onload=()=>setCoverPreview(String(r.result||""));r.readAsDataURL(f)}}}/></label>{coverPreview && <div className="cover-preview-wrap"><img className="cover-preview" src={coverPreview} alt="Aperçu de la couverture"/><span>Aperçu de la photo</span></div>}<p className="client-private-note">JPG, PNG, WEBP ou AVIF · 10 Mo maximum.</p><label>Type d’événement<select name="type"><option>Mariage</option><option>Anniversaire</option><option>Baptême</option><option>Fiançailles</option><option>Événement professionnel</option><option>Autre</option></select></label><div className="modal-actions"><button type="button" className="secondary-button" onClick={() => setShowCreate(false)}>Annuler</button><button className="primary-button" type="submit" disabled={saving}>{saving ? 'Enregistrement…' : 'Créer l’événement'} <ArrowUpRight size={16}/></button></div></form></div>}
    {toast && <div className="toast"><Check size={16}/>{toast}</div>}
  </div>
}
function Stat({icon,label,value,note}:{icon:React.ReactNode;label:string;value:string;note:string}) { return <div className="stat-card"><div className="stat-top"><span className="stat-icon">{icon}</span><span>{label}</span></div><div className="stat-value">{value}</div><div className="stat-note">{note}</div></div> }



function GuestsPage({ session }: { session: Session }) {
  const [guests, setGuests] = useState<any[]>([])
  const [events, setEvents] = useState<EventRow[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('all')
  const [eventFilter, setEventFilter] = useState('all')
  const [error, setError] = useState('')
  useEffect(() => {
    const load = async () => {
      if (!supabase) { setLoading(false); return }
      const [g, e] = await Promise.all([
        supabase.from('invitation_guests').select('id,event_id,full_name,email,phone,attendance,party_size,message,created_at').order('created_at', { ascending: false }),
        supabase.from('invitation_events').select('id,title,event_date').order('event_date', { ascending: true })
      ])
      if (g.error) setError('Chargement des invités : ' + g.error.message)
      else setGuests(g.data || [])
      if (e.error) setError('Chargement des événements : ' + e.error.message)
      else setEvents((e.data || []) as EventRow[])
      setLoading(false)
    }
    load()
  }, [])
  const filtered = guests.filter(g => {
    const term = search.trim().toLowerCase()
    const matchesSearch = !term || [g.full_name, g.email || '', g.phone || '', g.message || ''].join(' ').toLowerCase().includes(term)
    return matchesSearch && (status === 'all' || g.attendance === status) && (eventFilter === 'all' || g.event_id === eventFilter)
  })
  const count = (value: string) => guests.filter(g => g.attendance === value).length
  const eventTitle = (id: string) => events.find(e => e.id === id)?.title || 'Événement'
  const attendanceLabel = (value: string) => value === 'yes' ? 'Présence confirmée' : value === 'no' ? 'Absent(e)' : 'En attente'
  return <div className="app-shell">
    <aside className="sidebar"><Link to="/dashboard" className="brand"><img className="brand-logo" src="/brand/invitia-creme.svg" alt="invitia" /></Link><div className="workspace-label">ESPACE DE TRAVAIL</div><nav><Link className="nav-link" to="/dashboard"><LayoutDashboard size={18}/> Vue d’ensemble</Link><Link className="nav-link" to="/dashboard/events"><CalendarDays size={18}/> Mes événements</Link><Link className="nav-link" to="/dashboard/clients"><Users size={18}/> Mes clients</Link><Link className="nav-link active" to="/dashboard/guests"><Users size={18}/> Invités & réponses</Link></nav><div className="sidebar-bottom"><div className="profile"><div className="avatar">{(session.user.email || 'A')[0].toUpperCase()}</div><div className="profile-copy"><strong>Administratrice</strong><small>{session.user.email}</small></div></div></div></aside>
    <main className="main-area"><header className="topbar"><div className="breadcrumb">Espace de travail <span>/</span><strong>Invités & réponses</strong></div><div className="topbar-right"><span className="status-dot"/> Espace privé</div></header>
      <div className="content guests-page"><section className="welcome-row"><div><div className="eyebrow">GESTION DES PARTICIPANTS</div><h1>Invités & réponses</h1><p className="muted">Retrouvez toutes les confirmations reçues pour vos événements.</p></div></section>
        <section className="guest-summary"><div><span>Total des réponses</span><strong>{guests.length}</strong><small>Tous événements confondus</small></div><div><span>Présences confirmées</span><strong>{count('yes')}</strong><small>Invités qui seront présents</small></div><div><span>Absences</span><strong>{count('no')}</strong><small>Invités indisponibles</small></div><div><span>En attente</span><strong>{count('maybe')}</strong><small>Réponses à clarifier</small></div></section>
        <section className="guest-management"><div className="section-heading"><div><h2>Liste des réponses</h2><p>Filtrez les invités par événement ou par statut.</p></div><span className="client-count">{filtered.length} résultat(s)</span></div>
          <div className="guest-toolbar"><label className="guest-search"><Search size={17}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Rechercher un invité, e-mail, téléphone…"/></label><select aria-label="Filtrer par événement" value={eventFilter} onChange={e=>setEventFilter(e.target.value)}><option value="all">Tous les événements</option>{events.map(e=><option key={e.id} value={e.id}>{e.title}</option>)}</select><select aria-label="Filtrer par statut" value={status} onChange={e=>setStatus(e.target.value)}><option value="all">Tous les statuts</option><option value="yes">Présence confirmée</option><option value="no">Absent(e)</option><option value="maybe">En attente</option></select></div>
          {error&&<p className="auth-error">{error}</p>}{loading?<p className="muted">Chargement des réponses…</p>:filtered.length===0?<div className="empty-state"><Users size={28}/><h3>{guests.length===0?'Aucune réponse pour le moment.':'Aucun invité ne correspond.'}</h3><p>Les réponses envoyées depuis vos invitations apparaîtront ici.</p></div>:<div className="guest-table-wrap"><table className="guest-table"><thead><tr><th>Invité</th><th>Événement</th><th>Réponse</th><th>Personnes</th><th>Reçu le</th></tr></thead><tbody>{filtered.map(g=><tr key={g.id}><td><strong>{g.full_name}</strong><small>{g.email || g.phone || 'Coordonnées non communiquées'}</small>{g.message&&<small className="guest-message">« {g.message} »</small>}</td><td>{eventTitle(g.event_id)}</td><td><span className={'pill '+(g.attendance==='yes'?'pill-live':'pill-draft')}>{attendanceLabel(g.attendance)}</span></td><td>{g.party_size || 1}</td><td>{new Date(g.created_at).toLocaleDateString('fr-FR')}</td></tr>)}</tbody></table></div>}
        </section>
      </div>
    </main>
  </div>
}

function EventDetailPage({ session }: { session: Session }) {
  const { eventId } = useParams()
  const navigate = useNavigate()
  const [event, setEvent] = useState<any>(null)
  const [order, setOrder] = useState<any>(null)
  const [guests, setGuests] = useState<any[]>([])
  const [client, setClient] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  useEffect(() => {
    const load = async () => {
      if (!supabase || !eventId) { setLoading(false); return }
      const { data, error } = await supabase.from('invitation_events').select('*').eq('id', eventId).single()
      if (error || !data) { setLoading(false); return }
      setEvent(data)
      const [g, o] = await Promise.all([
        supabase.from('invitation_guests').select('id,full_name,email,phone,attendance,party_size,message,created_at').eq('event_id', eventId).order('created_at', { ascending: false }),
        data.order_id ? supabase.from('invitation_orders').select('*').eq('id', data.order_id).maybeSingle() : Promise.resolve({data:null})
      ])
      setGuests(g.data || []); setOrder(o.data || null)
      if (data.client_id) {
        const { data: c } = await supabase.from('invitation_clients').select('id,full_name,phone,email').eq('id', data.client_id).maybeSingle()
        setClient(c)
      }
      setLoading(false)
    }
    load()
  }, [eventId])
  const date = event?.event_date ? new Date(event.event_date) : null
  if (loading) return <div className="auth-loading">Chargement du projet…</div>
  if (!event) return <div className="auth-loading"><h2>Projet introuvable</h2><button className="secondary-button" onClick={() => navigate('/dashboard/events')}>Retour aux événements</button></div>
  const attendanceCount = (value:string) => guests.filter(g => g.attendance === value).length
  return <div className="app-shell">
    <aside className="sidebar"><Link to="/dashboard" className="brand"><img className="brand-logo" src="/brand/invitia-creme.svg" alt="invitia" /></Link><div className="workspace-label">ESPACE DE TRAVAIL</div><nav><Link className="nav-link" to="/dashboard"><LayoutDashboard size={18}/> Vue d’ensemble</Link><Link className="nav-link active" to="/dashboard/events"><CalendarDays size={18}/> Mes événements</Link><Link className="nav-link" to="/dashboard/clients"><Users size={18}/> Mes clients</Link><Link className="nav-link" to="/dashboard/guests"><Users size={18}/> Invités & réponses</Link></nav><div className="sidebar-bottom"><div className="profile"><div className="avatar">{(session.user.email||'A')[0].toUpperCase()}</div><div className="profile-copy"><strong>Administratrice</strong><small>{session.user.email}</small></div></div></div></aside>
    <main className="main-area"><header className="topbar"><div className="breadcrumb"><Link to="/dashboard">Espace de travail</Link><span>/</span><Link to="/dashboard/events">Mes événements</Link><span>/</span><strong>{event.title}</strong></div><div className="topbar-right"><span className="status-dot"/> Espace privé</div></header><div className="content event-detail-page">
      <button className="back-link" onClick={() => navigate('/dashboard/events')}><ArrowLeft size={16}/> <span>Retour aux événements</span></button>
      <section className="event-detail-hero">
        <div className="event-detail-cover">{event.cover_image_url ? <img src={event.cover_image_url} alt={event.title}/> : <div className="event-detail-no-cover"><CalendarDays size={36}/><span>Aucune image de couverture</span></div>}</div>
        <div className="event-detail-heading"><div className="eyebrow">{event.event_type || 'ÉVÉNEMENT'} · {event.status === 'published' ? 'PUBLIÉ' : event.status === 'archived' ? 'ARCHIVÉ' : 'BROUILLON'}</div><h1>{event.title}</h1><p className="muted">{event.hosts || 'Hôtes non renseignés'}</p><div className="event-detail-actions"><a className="secondary-button" href={'/i/'+event.slug} target="_blank" rel="noreferrer"><Eye size={15}/> Aperçu public</a><button className="secondary-button" onClick={() => navigator.clipboard.writeText(location.origin+'/i/'+event.slug)}><Copy size={15}/> Copier le lien</button></div></div>
      </section>
      <div className="event-detail-stats"><div><strong>{date ? date.toLocaleDateString('fr-FR',{dateStyle:'long'}) : 'À définir'}</strong><span>Date de l’événement</span></div><div><strong>{event.venue_name || 'À définir'}</strong><span>Lieu</span></div><div><strong>{guests.length}</strong><span>Réponses RSVP</span></div><div><strong>{attendanceCount('yes')}</strong><span>Présences confirmées</span></div></div>
      <div className="event-detail-columns"><section className="client-detail-card"><div className="section-heading"><div><h2>Informations de l’événement</h2><p>Détails enregistrés pour cette invitation</p></div></div><dl className="event-facts"><div><dt>Date et heure</dt><dd>{date ? date.toLocaleString('fr-FR',{dateStyle:'long',timeStyle:'short'}) : 'Non renseignée'}</dd></div><div><dt>Lieu</dt><dd>{event.venue_name || 'Non renseigné'}</dd></div><div><dt>Adresse</dt><dd>{event.venue_address || 'Non renseignée'}</dd></div><div><dt>Hôtes</dt><dd>{event.hosts || 'Non renseignés'}</dd></div><div><dt>Lien public</dt><dd>/i/{event.slug}</dd></div></dl></section>
      <section className="client-detail-card"><div className="section-heading"><div><h2>Commande et client</h2><p>Suivi commercial associé</p></div></div>{client ? <div className="event-related-client"><strong>{client.full_name}</strong><span>{client.phone || client.email || 'Coordonnées non renseignées'}</span><button className="secondary-button" onClick={() => navigate('/dashboard/clients/'+client.id)}>Ouvrir le dossier client</button></div> : <p className="muted">Aucun client associé.</p>}{order && <div className="event-related-order"><strong>{order.title}</strong><span>Statut : {order.status} · Budget : {order.budget ?? '—'} FCFA · Payé : {order.amount_paid ?? 0} FCFA</span><p>{order.description || ''}</p></div>}</section></div>
      <CoupleShareCard eventId={event.id} couple={event.hosts || event.title} />
      <GiftSettingsCard eventId={event.id} published={event.status === 'published'} />
      <section className="client-detail-card event-rsvp-section"><div className="section-heading"><div><h2>Invités et réponses RSVP</h2><p>Liste des réponses reçues pour cet événement</p></div><span className="client-count">{guests.length} réponse(s)</span></div>{guests.length===0?<p className="muted">Aucune réponse pour le moment.</p>:<div className="event-rsvp-list">{guests.map(g=><article key={g.id}><div><strong>{g.full_name}</strong><small>{g.email || g.phone || 'Coordonnées non communiquées'} · {g.party_size || 1} personne(s)</small>{g.message&&<p>{g.message}</p>}</div><span className={'pill '+(g.attendance==='yes'?'pill-live':'pill-draft')}>{g.attendance==='yes'?'Présent(e)':g.attendance==='no'?'Absent(e)':'À confirmer'}</span></article>)}</div>}</section>
    </div></main>
  </div>
}

function InvitationPage() {
  const { slug } = useParams()
  const [event, setEvent] = useState<InvitationEvent | null>(null)
  const [loading, setLoading] = useState(true)
  const [sent, setSent] = useState(false)
  const [name, setName] = useState('')
  const [attendance, setAttendance] = useState<'yes'|'no'|'maybe'>('yes')
  const [error, setError] = useState('')
  const [gifts, setGifts] = useState<GiftConfig | null>(null)
  const pageModule = slug ? clientInvitationModules[`./clients/${slug}/Invitation.tsx`] : undefined
  const CustomInvitation = useMemo(() => pageModule ? lazy(pageModule) : null, [pageModule])
  useEffect(() => {
    const load = async () => {
      if (!supabase || !slug) { setLoading(false); return }
      const { data } = await supabase.from('invitation_events').select('id,title,event_type,hosts,event_date,venue_name,venue_address,maps_url,cover_image_url,gallery,schedule,design,settings').eq('slug', slug).eq('status','published').maybeSingle()
      // Only enabled operators of a published event ever reach the browser (see migration 004).
      if (data) setGifts(await fetchPublicGiftConfig(data.id))
      setEvent(data); setLoading(false)
    }
    load()
  }, [slug])
  const submitRSVP = async (fullName: string, response: InvitationAttendance, details?: InvitationRSVPDetails) => {
    if (!supabase || !event) return false
    setError('')
    const partySize = Math.min(20, Math.max(1, Math.round(details?.partySize ?? 1)))
    const message = details?.message?.trim().slice(0, 1000) || null
    const { error } = await supabase.from('invitation_guests').insert({ event_id: event.id, full_name: fullName.trim().slice(0, 120), attendance: response, party_size: partySize, message })
    if (error) { setError('Votre réponse n’a pas pu être envoyée. Veuillez réessayer dans quelques instants.'); return false }
    setSent(true)
    return true
  }
  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    await submitRSVP(name, attendance)
  }
  if (loading) return <div className="auth-loading">Chargement de l’invitation…</div>
  if (!event) return <div className="auth-loading"><h2>Invitation introuvable</h2><p>Ce lien est incorrect ou l’invitation n’est pas encore publiée.</p></div>
  if (CustomInvitation) return <Suspense fallback={<div className="auth-loading">Chargement de votre invitation…</div>}><CustomInvitation event={event} onRSVP={submitRSVP} sent={sent} error={error} gifts={gifts} /></Suspense>
  const date = event.event_date ? new Date(event.event_date) : null
  const occasion = event.event_type && event.event_type !== 'Autre' && event.event_type !== 'Événement professionnel' ? event.event_type.toLowerCase() : 'événement'
  const scrollToGifts = () => document.getElementById('cadeaux')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  return <div className="invite-page">{gifts && <button type="button" className="gift-fab" onClick={scrollToGifts}><Gift size={15}/> Offrir un cadeau</button>}<div className="invite-cover" style={{backgroundImage:'linear-gradient(180deg, rgba(22,20,18,.05), rgba(22,20,18,.66)), url(' + (event.cover_image_url || '') + ')'}}><Link to="/" className="invite-brand">invitia<span>.</span></Link><div className="invite-hero"><span className="invite-kicker">UNE CÉLÉBRATION • UN MOMENT UNIQUE</span><h1>{event.title}</h1><p>{event.hosts || 'ont la joie de vous inviter à partager ce moment'}</p><div className="invite-date">{date ? date.toLocaleString('fr-FR', {dateStyle:'long', timeStyle:'short'}) : 'Date communiquée prochainement'}</div></div><a className="scroll-cue" href="#details">DÉCOUVRIR <span>↓</span></a></div><main className="invite-content" id="details"><div className="invite-intro"><span className="eyebrow">LE GRAND JOUR APPROCHE</span><h2>Votre présence rendra ce jour encore plus beau.</h2><p>Retrouvez ici les informations utiles et confirmez votre présence.</p></div><div className="details-grid"><div className="detail-card"><CalendarDays/><span>DATE & HEURE</span><strong>{date ? date.toLocaleDateString('fr-FR',{dateStyle:'long'}) : 'À préciser'}</strong><p>{date ? date.toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'}) : ''}</p></div><div className="detail-card"><MapPin/><span>LIEU DE LA CÉRÉMONIE</span><strong>{event.venue_name || 'Lieu à préciser'}</strong><p>{event.venue_address || ''}</p></div></div>{gifts && <section id="cadeaux" className="invite-gifts"><GiftSection config={gifts} couple={event.hosts || event.title} occasion={occasion} variant="classic" /></section>}<section className="rsvp-card"><div><span className="eyebrow">RSVP • RÉPONSE SOUHAITÉE</span><h2>Pourrons-nous compter sur vous ?</h2><p>Merci de confirmer votre présence.</p></div>{sent ? <div className="success-message"><span><Check/></span><h3>Merci pour votre réponse !</h3><p>Votre confirmation a bien été prise en compte.</p></div> : <form onSubmit={submit}><label>Votre nom complet<input value={name} onChange={e=>setName(e.target.value)} placeholder="Prénom et nom" required maxLength={120}/></label><label>Votre réponse<select value={attendance} onChange={e=>setAttendance(e.target.value as typeof attendance)}><option value="yes">Oui, je serai présent(e)</option><option value="no">Désolé(e), je ne pourrai pas venir</option><option value="maybe">Je ne suis pas encore sûr(e)</option></select></label>{error && <p className="auth-error">{error}</p>}<button className="primary-button" type="submit">Envoyer ma réponse <ArrowUpRight size={16}/></button></form>}</section><footer className="invite-footer">Créé avec <Link to="/"><strong>invitia.</strong></Link> <span>Les beaux moments méritent une belle invitation.</span></footer></main></div>
}
export default App
