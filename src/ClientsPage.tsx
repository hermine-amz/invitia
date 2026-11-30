import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft, ArrowUpRight, MessageCircle, Plus, Search, Save, Trash2, Users } from 'lucide-react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from './lib/supabase'

type ClientRow = {
  id: string
  full_name: string
  phone: string | null
  email: string | null
  private_notes: string
  budget: number | null
  amount_paid: number
  created_at: string
}

const money = (value: number | null) => value == null ? '—' : new Intl.NumberFormat('fr-FR').format(value) + ' FCFA'
const whatsappUrl = (phone: string) => {
  const digits = phone.replace(/\D/g, '')
  return digits ? 'https://wa.me/' + digits : ''
}

export default function ClientsPage({ session }: { session: Session }) {
  const [clients, setClients] = useState<ClientRow[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState<ClientRow | null>(null)
  const [creating, setCreating] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const navigate = useNavigate()

  const refresh = async () => {
    if (!supabase) return
    setLoading(true)
    const { data, error } = await supabase.from('invitation_clients')
      .select('id,full_name,phone,email,private_notes,budget,amount_paid,created_at')
      .order('created_at', { ascending: false })
    if (error) setError(error.message)
    else setClients((data || []) as ClientRow[])
    setLoading(false)
  }
  useEffect(() => { refresh() }, [])

  const filtered = useMemo(() => clients.filter(client =>
    [client.full_name, client.phone || '', client.email || ''].join(' ').toLowerCase().includes(search.toLowerCase())
  ), [clients, search])

  const saveClient = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!supabase) return
    const form = new FormData(e.currentTarget)
    const payload = {
      full_name: String(form.get('full_name') || '').trim(),
      phone: String(form.get('phone') || '').trim() || null,
      email: String(form.get('email') || '').trim() || null,
      private_notes: String(form.get('private_notes') || ''),
      budget: form.get('budget') ? Number(form.get('budget')) : null,
      amount_paid: Number(form.get('amount_paid') || 0),
    }
    setSaving(true); setError('')
    const result = selected
      ? await supabase.from('invitation_clients').update(payload).eq('id', selected.id)
      : await supabase.from('invitation_clients').insert({ ...payload, owner_id: session.user.id })
    setSaving(false)
    if (result.error) { setError(result.error.message); return }
    setSelected(null); setCreating(false); await refresh()
  }

  const deleteClient = async () => {
    if (!supabase || !selected || !window.confirm('Supprimer cette fiche client ? Les événements associés resteront dans Invitia.')) return
    const { error } = await supabase.from('invitation_clients').delete().eq('id', selected.id)
    if (error) setError(error.message)
    else { setSelected(null); await refresh() }
  }

  return <div className="app-shell">
    <aside className="sidebar">
      <Link to="/" className="brand"><span className="brand-mark">i.</span><span>invitia</span></Link>
      <div className="workspace-label">ESPACE DE TRAVAIL</div>
      <nav>
        <Link className="nav-link" to="/"><ArrowLeft size={18}/> Vue d’ensemble</Link>
        <Link className="nav-link active" to="/clients"><Users size={18}/> Mes clients</Link>
      </nav>
      <div className="sidebar-bottom"><div className="profile"><div className="avatar">{(session.user.email || 'A').slice(0,1).toUpperCase()}</div><div className="profile-copy"><strong>Administratrice</strong><small>{session.user.email}</small></div></div></div>
    </aside>
    <main className="main-area">
      <header className="topbar"><div className="breadcrumb">Espace de travail <span>/</span> <strong>Mes clients</strong></div><div className="topbar-right"><span className="status-dot"/> Espace privé</div></header>
      <div className="content">
        <section className="welcome-row"><div><div className="eyebrow">CARNET CLIENT INVITIA</div><h1>Vos clients, au même endroit.</h1><p className="muted">Contacts, échanges, notes et suivi financier en toute confidentialité.</p></div><button className="primary-button" onClick={() => {setSelected(null);setCreating(true)}}><Plus size={17}/> Ajouter un client</button></section>
        <div className="client-toolbar"><div className="client-search"><Search size={17}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Rechercher un nom, téléphone ou e-mail…"/></div><span className="client-count">{clients.length} client{clients.length > 1 ? 's' : ''}</span></div>
        {error && <p className="auth-error">{error}</p>}
        {loading ? <p className="muted">Chargement de vos clients…</p> : filtered.length === 0 ? <div className="empty-state"><Users size={30}/><h3>{search ? 'Aucun résultat.' : 'Votre carnet client est vide.'}</h3><p>{search ? 'Essayez un autre nom ou numéro.' : 'Ajoutez votre premier client pour commencer à organiser vos commandes.'}</p>{!search && <button className="primary-button" onClick={() => setCreating(true)}><Plus size={16}/> Ajouter un client</button>}</div> : <div className="client-grid">{filtered.map(client => <article className="client-card" key={client.id}><div className="client-card-top"><div className="client-avatar">{client.full_name.trim().slice(0,1).toUpperCase()}</div><div className="client-main"><h3>{client.full_name}</h3><p>{client.phone || 'Aucun numéro renseigné'}</p></div><button className="secondary-button client-edit" onClick={() => setSelected(client)}>Ouvrir la fiche</button></div><div className="client-finance"><div><small>Budget</small><strong>{money(client.budget)}</strong></div><div><small>Déjà payé</small><strong>{money(client.amount_paid)}</strong></div><div><small>Reste</small><strong>{money(client.budget == null ? null : Math.max(0, client.budget - client.amount_paid))}</strong></div></div><div className="client-card-actions">{client.phone && <a href={whatsappUrl(client.phone)} target="_blank" rel="noreferrer"><MessageCircle size={15}/> WhatsApp</a>}{client.email && <a href={'mailto:' + client.email}>E-mail</a>}</div></article>)}</div>}
      </div>
    </main>
    {(creating || selected) && <div className="modal-backdrop" onMouseDown={e => {if(e.target === e.currentTarget){setCreating(false);setSelected(null)}}}><form className="modal client-editor" onSubmit={saveClient}><div className="modal-head"><div><span className="eyebrow">{selected ? 'DOSSIER CLIENT' : 'NOUVEAU CLIENT'}</span><h2>{selected ? selected.full_name : 'Ajouter un client.'}</h2></div><button type="button" className="icon-button" onClick={() => {setCreating(false);setSelected(null)}}>×</button></div>
      <label>Nom et prénom<input name="full_name" defaultValue={selected?.full_name || ''} placeholder="Ex. Sarah Amoussou" required maxLength={160}/></label>
      <label>Numéro WhatsApp<input name="phone" type="tel" defaultValue={selected?.phone || ''} placeholder="Ex. +229 01 90 00 00 00"/></label>
      <label>Adresse e-mail<input name="email" type="email" defaultValue={selected?.email || ''} placeholder="client@exemple.com"/></label>
      <div className="client-finance-fields"><label>Budget convenu (FCFA)<input name="budget" type="number" min="0" step="1" defaultValue={selected?.budget ?? ''} placeholder="Ex. 25000"/></label><label>Montant déjà payé (FCFA)<input name="amount_paid" type="number" min="0" step="1" defaultValue={selected?.amount_paid ?? 0}/></label></div>
      <label>Notes privées<textarea name="private_notes" defaultValue={selected?.private_notes || ''} rows={5} placeholder="Préférences, demandes, échéances, idées, détails importants…"/></label>
      <p className="client-private-note">Ces notes et coordonnées restent dans votre espace administrateur et ne sont jamais affichées sur l’invitation publique.</p>
      <div className="modal-actions client-modal-actions">{selected && <button type="button" className="danger-button" onClick={deleteClient}><Trash2 size={15}/> Supprimer</button>}<button type="button" className="secondary-button" onClick={() => {setCreating(false);setSelected(null)}}>Annuler</button><button className="primary-button" type="submit" disabled={saving}><Save size={15}/>{saving ? 'Enregistrement…' : 'Enregistrer'}</button></div>
    </form></div>}
  </div>
}
