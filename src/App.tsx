import { useMemo, useState } from 'react'
import { Link, Route, Routes, useNavigate, useParams } from 'react-router-dom'
import { ArrowUpRight, CalendarDays, Check, ChevronDown, Copy, ExternalLink, Eye, Gift, ImagePlus, LayoutDashboard, Link2, MapPin, Menu, MessageCircle, Plus, Settings2, Sparkles, Users, X } from 'lucide-react'
import { isSupabaseConfigured, supabase } from './lib/supabase'

type EventItem = { id: string; title: string; type: string; date: string; place: string; slug: string; status: 'Publié' | 'Brouillon'; guests: number; image: string }
const initialEvents: EventItem[] = [
  { id: '1', title: 'Mariage de Sarah & Paul', type: 'Mariage', date: '20 décembre 2026', place: 'Cotonou, Bénin', slug: 'sarah-paul', status: 'Publié', guests: 86, image: 'https://images.unsplash.com/photo-1519741497674-611481863552?w=900&q=85' },
  { id: '2', title: 'Anniversaire de Grâce', type: 'Anniversaire', date: '08 janvier 2027', place: 'Porto-Novo, Bénin', slug: 'grace-anniversaire', status: 'Brouillon', guests: 0, image: 'https://images.unsplash.com/photo-1530103862676-de8c9debadge?w=900&q=85' },
]
const sample = { title: 'Sarah & Paul', subtitle: 'ont la joie de vous inviter à célébrer leur union', date: '20 décembre 2026', time: '15h00', place: 'Le Jardin d’Éden, Cotonou', address: 'Route des pêches, Cotonou — Bénin', image: 'https://images.unsplash.com/photo-1519741497674-611481863552?w=1800&q=90' }

function App() {
  return <Routes><Route path="/i/:slug" element={<InvitationPage />} /><Route path="*" element={<Dashboard />} /></Routes>
}

function Dashboard() {
  const [events, setEvents] = useState(initialEvents)
  const [showCreate, setShowCreate] = useState(false)
  const [mobileNav, setMobileNav] = useState(false)
  const [toast, setToast] = useState('')
  const navigate = useNavigate()
  const published = events.filter(e => e.status === 'Publié').length
  const totalGuests = events.reduce((n, e) => n + e.guests, 0)
  const copyLink = (slug: string) => { navigator.clipboard?.writeText(location.origin + '/i/' + slug); setToast('Lien copié !'); setTimeout(() => setToast(''), 2200) }
  const createEvent = (form: HTMLFormElement) => {
    const data = new FormData(form)
    const title = String(data.get('title') || '').trim()
    if (!title) return
    const slug = title.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')
    const item: EventItem = { id: crypto.randomUUID(), title, type: String(data.get('type')), date: 'Date à définir', place: 'Lieu à définir', slug, status: 'Brouillon', guests: 0, image: 'https://images.unsplash.com/photo-1519741497674-611481863552?w=900&q=85' }
    setEvents(prev => [item, ...prev]); setShowCreate(false); setToast('Événement créé en mode aperçu'); setTimeout(() => setToast(''), 2600)
  }
  return <div className="app-shell">
    <aside className={'sidebar ' + (mobileNav ? 'sidebar-open' : '')}>
      <Link to="/" className="brand"><span className="brand-mark">i.</span><span>invitia</span></Link>
      <div className="workspace-label">ESPACE DE TRAVAIL</div>
      <nav><a className="nav-link active" href="#events" onClick={() => setMobileNav(false)}><LayoutDashboard size={18}/> Vue d’ensemble</a><a className="nav-link" href="#events"><CalendarDays size={18}/> Mes événements</a><a className="nav-link" href="#guests"><Users size={18}/> Invités & réponses</a></nav>
      <div className="sidebar-bottom"><div className="help-card"><span className="help-icon"><Sparkles size={17}/></span><strong>Un événement à préparer ?</strong><p>Créez une invitation qui donne envie de venir.</p><button onClick={() => setShowCreate(true)}>Créer une invitation <ArrowUpRight size={15}/></button></div><div className="profile"><div className="avatar">H</div><div><strong>Mon espace</strong><small>Administrateur</small></div><ChevronDown size={16}/></div></div>
    </aside>
    {mobileNav && <button className="mobile-scrim" aria-label="Fermer le menu" onClick={() => setMobileNav(false)} />}
    <main className="main-area">
      <header className="topbar"><button className="icon-button mobile-menu" onClick={() => setMobileNav(!mobileNav)}><Menu/></button><div className="breadcrumb">Espace de travail <span>/</span> <strong>Vue d’ensemble</strong></div><div className="topbar-right"><span className="status-dot"/> <span className="topbar-status">Votre espace est prêt</span><div className="avatar small">H</div></div></header>
      <div className="content">
        <section className="welcome-row"><div><div className="eyebrow">DIMANCHE 30 NOVEMBRE 2026</div><h1>Bonjour, bienvenue sur Invitia.</h1><p className="muted">Tous vos événements et vos invités, au même endroit.</p></div><button className="primary-button" onClick={() => setShowCreate(true)}><Plus size={17}/> Créer une invitation</button></section>
        <section className="stats-grid"><Stat icon={<CalendarDays/>} label="Événements" value={String(events.length).padStart(2,'0')} note="Au total"/><Stat icon={<Eye/>} label="Invitations publiées" value={String(published).padStart(2,'0')} note="Visibles par vos invités"/><Stat icon={<Users/>} label="Invités enregistrés" value={String(totalGuests).padStart(2,'0')} note="Réponses reçues"/></section>
        <section className="events-section" id="events"><div className="section-heading"><div><h2>Vos événements</h2><p>Retrouvez et gérez toutes vos invitations.</p></div><button className="secondary-button" onClick={() => setShowCreate(true)}><Plus size={16}/> Nouvel événement</button></div>
          <div className="event-list">{events.map(e => <article className="event-card" key={e.id}><img src={e.image} alt="" className="event-thumb"/><div className="event-info"><div className="event-title-line"><h3>{e.title}</h3><span className={'pill ' + (e.status === 'Publié' ? 'pill-live' : 'pill-draft')}><i/>{e.status}</span></div><div className="event-meta"><span><CalendarDays size={14}/>{e.date}</span><span><MapPin size={14}/>{e.place}</span><span><Users size={14}/>{e.guests} invités</span></div><div className="event-actions"><button onClick={() => copyLink(e.slug)}><Copy size={14}/> Copier le lien</button><Link to={'/i/' + e.slug}><Eye size={14}/> Aperçu <ExternalLink size={13}/></Link></div></div><button className="more-button" title="Options"><Settings2 size={18}/></button></article>)}</div>
        </section>
        <section className="bottom-grid" id="guests"><div className="tip-panel"><div className="tip-icon"><Gift size={20}/></div><div><strong>Une invitation, bien plus qu’un simple lien.</strong><p>Ajoutez votre programme, vos photos et un formulaire RSVP pour faciliter l’organisation.</p></div><ArrowUpRight size={18}/></div><div className="setup-panel"><div className="setup-title"><span>CONFIGURATION</span><span className="setup-count">{isSupabaseConfigured ? '1/2' : '0/2'}</span></div><div className="setup-track"><i style={{width: isSupabaseConfigured ? '50%' : '0%'}}/></div><p>{isSupabaseConfigured ? 'Connexion Supabase détectée.' : 'Connectez votre base de données pour enregistrer les réponses RSVP.'}</p><span className="setup-link">{isSupabaseConfigured ? 'Base configurée' : 'À faire : configurer Supabase'}</span></div></section>
        <footer className="footer">© 2026 Invitia <span>Fait pour célébrer les beaux moments.</span></footer>
      </div>
    </main>
    {showCreate && <div className="modal-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) setShowCreate(false) }}><form className="modal" onSubmit={e => {e.preventDefault(); createEvent(e.currentTarget)}}><div className="modal-head"><div><span className="eyebrow">NOUVEL ÉVÉNEMENT</span><h2>Commençons par l’essentiel.</h2></div><button type="button" className="icon-button" onClick={() => setShowCreate(false)}><X/></button></div><label>Nom de l’événement<input name="title" placeholder="Ex. Mariage de Sarah & Paul" required autoFocus/></label><label>Type d’événement<select name="type"><option>Mariage</option><option>Anniversaire</option><option>Baptême</option><option>Fiançailles</option><option>Événement professionnel</option><option>Autre</option></select></label><div className="modal-actions"><button type="button" className="secondary-button" onClick={() => setShowCreate(false)}>Annuler</button><button className="primary-button" type="submit">Créer l’événement <ArrowUpRight size={16}/></button></div><p className="form-note">Vous pourrez ajouter la date, le lieu et le design ensuite.</p></form></div>}
    {toast && <div className="toast"><Check size={16}/>{toast}</div>}
  </div>
}
function Stat({icon,label,value,note}:{icon:React.ReactNode;label:string;value:string;note:string}) { return <div className="stat-card"><div className="stat-top"><span className="stat-icon">{icon}</span><span>{label}</span></div><div className="stat-value">{value}</div><div className="stat-note">{note}</div></div> }

function InvitationPage() {
  const { slug } = useParams()
  const [sent, setSent] = useState(false)
  const [name, setName] = useState('')
  const [attendance, setAttendance] = useState('yes')
  const event = useMemo(() => slug === 'sarah-paul' ? sample : { ...sample, title: slug?.replace(/-/g, ' ') || 'Votre événement' }, [slug])
  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (supabase) {
      const { error } = await supabase.from('invitation_guests').insert({ event_id: '00000000-0000-0000-0000-000000000001', full_name: name, attendance })
      if (error) { alert('Le formulaire sera disponible après la configuration de votre événement.'); return }
    }
    setSent(true)
  }
  return <div className="invite-page"><div className="invite-cover" style={{backgroundImage: 'linear-gradient(180deg, rgba(22,20,18,.05), rgba(22,20,18,.66)), url(' + event.image + ')'}}><Link to="/" className="invite-brand">invitia<span>.</span></Link><div className="invite-hero"><span className="invite-kicker">UNE CÉLÉBRATION • UN MOMENT UNIQUE</span><h1>{event.title}</h1><p>{event.subtitle}</p><div className="invite-date">{event.date}</div></div><a className="scroll-cue" href="#details">DÉCOUVRIR <span>↓</span></a></div><main className="invite-content" id="details"><div className="invite-intro"><span className="eyebrow">LE GRAND JOUR APPROCHE</span><h2>Votre présence rendra ce jour encore plus beau.</h2><p>Nous serions heureux de partager ce moment avec vous. Retrouvez ici toutes les informations utiles et confirmez votre présence.</p></div><div className="details-grid"><div className="detail-card"><CalendarDays/><span>DATE & HEURE</span><strong>{event.date}</strong><p>{event.time}</p></div><div className="detail-card"><MapPin/><span>LIEU DE LA CÉRÉMONIE</span><strong>{event.place}</strong><p>{event.address}</p></div></div><section className="rsvp-card"><div><span className="eyebrow">RSVP • RÉPONSE SOUHAITÉE</span><h2>Pourrons-nous compter sur vous ?</h2><p>Merci de confirmer votre présence avant le 10 décembre.</p></div>{sent ? <div className="success-message"><span><Check/></span><h3>Merci pour votre réponse !</h3><p>Votre confirmation a bien été prise en compte.</p></div> : <form onSubmit={submit}><label>Votre nom complet<input value={name} onChange={e => setName(e.target.value)} placeholder="Prénom et nom" required/></label><label>Votre réponse<select value={attendance} onChange={e => setAttendance(e.target.value)}><option value="yes">Oui, je serai présent(e)</option><option value="no">Désolé(e), je ne pourrai pas venir</option><option value="maybe">Je ne suis pas encore sûr(e)</option></select></label><button className="primary-button" type="submit">Envoyer ma réponse <ArrowUpRight size={16}/></button></form>}</section><footer className="invite-footer">Créé avec <strong>invitia.</strong> <span>Les beaux moments méritent une belle invitation.</span></footer></main></div>
}

export default App