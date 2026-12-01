import { useEffect, useState } from 'react'
import { ArrowDown, ArrowUpRight, CalendarDays, Check, ChevronDown, Gift, Heart, MapPin, Sparkles, Users, X } from 'lucide-react'
import './traditional-demo.css'

const photos = [
  '/couple/téléchargement (23).jpeg',
  '/couple/priscy and jux wedding.jpeg',
  '/couple/priscyyyy and juma jux.jpeg',
  '/couple/téléchargement (25).jpeg',
  '/couple/téléchargement (24).jpeg',
]

const schedule = [
  { time: 'À confirmer', title: 'Accueil des familles', note: 'Les deux familles se retrouvent pour ouvrir cette belle journée.' },
  { time: 'À confirmer', title: 'Présentation des familles', note: 'Un moment de partage, de respect et de tradition.' },
  { time: 'À confirmer', title: 'Cérémonie de dot', note: 'Le cœur de cette célébration, entouré de vos proches.' },
  { time: 'À confirmer', title: 'Festivités & réception', note: 'Place à la joie, aux photos et aux souvenirs.' },
]

export default function TraditionalDemo() {
  const [opened, setOpened] = useState(false)
  const [lightbox, setLightbox] = useState<number | null>(null)
  const [giftOpen, setGiftOpen] = useState(false)
  const [rsvp, setRsvp] = useState<'yes' | 'no' | null>(null)
  const [guestName, setGuestName] = useState('')
  const [guestMessage, setGuestMessage] = useState('')
  const [sent, setSent] = useState(false)

  useEffect(() => {
    const nodes = document.querySelectorAll<HTMLElement>('.trad-reveal')
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible')
          observer.unobserve(entry.target)
        }
      })
    }, { threshold: 0.14, rootMargin: '0px 0px -45px 0px' })
    nodes.forEach((node) => observer.observe(node))
    return () => observer.disconnect()
  }, [])

  const submitRsvp = (e: React.FormEvent) => {
    e.preventDefault()
    if (!guestName.trim() || !rsvp) return
    setSent(true)
  }

  return <div className="trad-demo">
    <div className="trad-grain" aria-hidden="true" />
    <header className="trad-nav">
      <a className="trad-wordmark" href="#top">invitia<span>.</span></a>
      <span className="trad-nav-label">UNE CÉLÉBRATION À DEUX FAMILLES</span>
      <span className="trad-nav-label">INVITATION PRIVÉE</span>
    </header>

    <main id="top">
      <section className={'trad-hero ' + (opened ? 'is-opened' : '')}>
        <div className="trad-hero-image" />
        {!opened && <div className="trad-envelope-gate">
          <div className="trad-envelope-glow" />
          <div className="trad-envelope-copy"><span>UNE INVITATION POUR VOUS</span><strong>Priscy <i>&</i> Jux</strong><small>Vous êtes chaleureusement convié(e)</small></div>
          <button className="trad-envelope" onClick={() => setOpened(true)} aria-label="Ouvrir l'invitation">
            <span className="trad-envelope-back" />
            <span className="trad-envelope-letter"><b>P <i>&</i> J</b><small>AVEC AMOUR</small></span>
            <span className="trad-envelope-left" /><span className="trad-envelope-right" /><span className="trad-envelope-bottom" />
            <span className="trad-envelope-flap" /><span className="trad-envelope-seal"><Heart size={20} fill="currentColor"/></span>
          </button>
          <p className="trad-envelope-hint">TOUCHEZ LE SCEAU POUR DÉCOUVRIR</p>
        </div>}
        <div className="trad-hero-shade" />
        <div className="trad-hero-content">
          <span className="trad-overline"><Sparkles size={13}/> UNE HISTOIRE, DEUX FAMILLES <Sparkles size={13}/></span>
          <p className="trad-intro">Avec la bénédiction de leurs familles</p>
          <h1><span>Priscy</span><em>&</em><span>Jux</span></h1>
          <div className="trad-hero-rule"><i/><Heart size={14} fill="currentColor"/><i/></div>
          <p className="trad-hero-subtitle">ont la joie de vous convier à la célébration de leur union traditionnelle.</p>
          <div className="trad-hero-meta"><span>UNE CÉRÉMONIE DE DOT</span><b>·</b><span>UN JOUR INOUBLIABLE</span></div>
          {!opened ? <button className="trad-open-btn" onClick={() => setOpened(true)}>Ouvrir votre invitation <ArrowUpRight size={16}/></button> : <a className="trad-open-btn" href="#celebration">Découvrir la célébration <ArrowDown size={16}/></a>}
        </div>
        <div className="trad-hero-bottom"><span>INVITATION PRIVÉE</span><span>FAITE AVEC AMOUR · INVITIA</span></div>
        <div className="trad-side-note">P & J · POUR TOUJOURS</div>
      </section>

      <section className="trad-welcome trad-reveal" id="celebration">
        <div className="trad-section-kicker">01 — LE BONHEUR SE PARTAGE</div>
        <div className="trad-welcome-grid">
          <div><span className="trad-script">Chers parents, familles & amis</span><h2>Deux chemins.<br/><i>Une même</i> destinée.</h2></div>
          <div className="trad-welcome-copy"><p>Il y a des instants que l'on souhaite vivre entouré de ceux qui comptent. Aujourd'hui, nos deux familles se réunissent pour célébrer une histoire d'amour, de respect et de promesses.</p><p>Votre présence à nos côtés donnera à cette journée toute sa beauté.</p><span className="trad-signature">Priscy & Jux</span></div>
        </div>
      </section>

      <section className="trad-feature-photo trad-reveal">
        <img src={photos[1]} alt="Priscy et Jux dans leurs tenues de cérémonie" />
        <div className="trad-feature-caption"><span>ENSEMBLE, AUJOURD'HUI ET DEMAIN</span><b>Une union, mille émotions.</b></div>
      </section>

      <section className="trad-gallery-section trad-reveal">
        <div className="trad-section-kicker">02 — INSTANTS PRÉCIEUX</div>
        <div className="trad-heading-row"><div><span className="trad-script">Un aperçu de notre bonheur</span><h2>La beauté des <i>souvenirs.</i></h2></div><p>Quelques images pour partager avec vous l'univers de cette célébration.</p></div>
        <div className="trad-gallery">
          {photos.map((photo, index) => <button className={'trad-gallery-item item-' + index} key={photo} onClick={() => setLightbox(index)} aria-label={'Voir la photo ' + (index + 1)}><img src={photo} alt={'Portrait de Priscy et Jux ' + (index + 1)}/><span>0{index + 1}</span></button>)}
        </div>
      </section>

      <section className="trad-event-section trad-reveal">
        <div className="trad-section-kicker">03 — LE RENDEZ-VOUS</div>
        <div className="trad-event-heading"><span className="trad-script">Un jour placé sous le signe de l'amour</span><h2>Le programme de <i>la journée.</i></h2><p>Les informations pratiques seront communiquées aux invités.</p></div>
        <div className="trad-event-cards">
          <article className="trad-glass-card"><div className="trad-card-icon"><CalendarDays/></div><span>LA DATE</span><strong>À découvrir prochainement</strong><small>Gardez cette invitation précieusement.</small></article>
          <article className="trad-glass-card"><div className="trad-card-icon"><MapPin/></div><span>LE LIEU</span><strong>Lieu de célébration</strong><small>Adresse communiquée aux invités.</small></article>
          <article className="trad-glass-card"><div className="trad-card-icon"><Users/></div><span>LES FAMILLES</span><strong>Unies pour célébrer</strong><small>Une journée de partage et de tradition.</small></article>
        </div>
        <div className="trad-timeline">{schedule.map((item, i) => <article className="trad-timeline-item" key={item.title}><div className="trad-timeline-number">0{i + 1}</div><div className="trad-timeline-time">{item.time}</div><div className="trad-timeline-copy"><h3>{item.title}</h3><p>{item.note}</p></div><ChevronDown size={16}/></article>)}</div>
      </section>

      <section className="trad-dress-section trad-reveal">
        <div className="trad-dress-image"><img src={photos[2]} alt="Tenues ivoire et broderies chocolat portées par les mariés"/></div>
        <div className="trad-dress-copy"><div className="trad-section-kicker">04 — L'ÉLÉGANCE DU JOUR</div><span className="trad-script">Votre plus belle tenue</span><h2>Dress code<br/><i>Champagne & chocolat.</i></h2><p>Pour harmoniser les souvenirs de cette journée, nous vous invitons à vous inspirer de l'univers de la cérémonie : des tons doux, chaleureux et raffinés.</p><div className="trad-swatches"><span style={{background:'#E9D9C5'}}/><span style={{background:'#C9A47F'}}/><span style={{background:'#A8754F'}}/><span style={{background:'#70452F'}}/><span style={{background:'#321E19'}}/></div><div className="trad-dress-labels"><span>Ivoire</span><span>Champagne</span><span>Caramel</span><span>Bronze</span><span>Chocolat</span></div><small>Tenue de fête élégante · Détails traditionnels bienvenus</small></div>
      </section>

      <section className="trad-gift-section trad-reveal">
        <div className="trad-section-kicker">05 — UNE ATTENTION QUI NOUS TOUCHE</div>
        <div className="trad-gift-card"><div className="trad-gift-orbit"><Gift size={28}/></div><span className="trad-script">Votre affection est déjà un cadeau</span><h2>Un geste, <i>un souvenir.</i></h2><p>Si vous souhaitez accompagner les mariés d'une attention, un espace cadeau sera mis à votre disposition.</p><button className="trad-outline-btn" onClick={() => setGiftOpen(true)}>Découvrir les cadeaux <ArrowUpRight size={16}/></button></div>
      </section>

      <section className="trad-rsvp-section trad-reveal">
        <div className="trad-section-kicker">06 — NOUS AVONS HÂTE DE VOUS VOIR</div>
        <div className="trad-rsvp-layout"><div><span className="trad-script">Votre présence compte</span><h2>Ferez-vous partie<br/>de <i>ce moment ?</i></h2><p>Merci de nous indiquer si vous pourrez être à nos côtés. Votre réponse nous aidera à préparer votre accueil.</p><div className="trad-rsvp-flourish">P <Heart size={16}/> J</div></div>
          <div className="trad-rsvp-form">{sent ? <div className="trad-rsvp-success"><span><Check/></span><h3>Merci, {guestName} !</h3><p>Votre réponse a bien été prise en compte dans cette démonstration.</p></div> : <form onSubmit={submitRsvp}><label>Votre nom complet<input value={guestName} onChange={e=>setGuestName(e.target.value)} placeholder="Prénom et nom" required/></label><div className="trad-choice-label">Votre réponse</div><div className="trad-rsvp-choices"><button type="button" className={rsvp==='yes'?'selected':''} onClick={()=>setRsvp('yes')}>Je serai présent(e)</button><button type="button" className={rsvp==='no'?'selected':''} onClick={()=>setRsvp('no')}>Je ne pourrai pas venir</button></div><label>Un petit mot (facultatif)<textarea value={guestMessage} onChange={e=>setGuestMessage(e.target.value)} placeholder="Un mot doux pour les mariés…" rows={3}/></label><button className="trad-submit" type="submit" disabled={!rsvp}>Confirmer ma réponse <ArrowUpRight size={16}/></button><small>Version démonstration : aucune réponse n'est enregistrée dans une base de données.</small></form>}</div>
        </div>
      </section>
    </main>
    <footer className="trad-footer"><a className="trad-wordmark" href="#top">invitia<span>.</span></a><p>Les beaux moments méritent une belle invitation.</p><span>AVEC AMOUR · PRISCY & JUX</span></footer>

    {lightbox !== null && <div className="trad-lightbox" role="dialog" aria-modal="true" onClick={() => setLightbox(null)}><button aria-label="Fermer" onClick={() => setLightbox(null)}><X/></button><img src={photos[lightbox]} alt="Photo agrandie des mariés" onClick={e=>e.stopPropagation()}/></div>}
    {giftOpen && <div className="trad-modal-backdrop" role="presentation" onClick={() => setGiftOpen(false)}><div className="trad-gift-modal" role="dialog" aria-modal="true" onClick={e=>e.stopPropagation()}><button className="trad-modal-close" onClick={() => setGiftOpen(false)} aria-label="Fermer"><X/></button><Gift size={26}/><span className="trad-script">Une délicate attention</span><h3>Votre cadeau pour les mariés</h3><p>Les options de cadeau et de contribution seront ajoutées ici selon les souhaits de Priscy & Jux.</p><button className="trad-submit" onClick={() => setGiftOpen(false)}>J'ai compris</button></div></div>}
  </div>
}
