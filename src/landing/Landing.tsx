import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  ArrowUpRight,
  CalendarCheck,
  Gift,
  Link2,
  MapPin,
  MessageCircle,
  Music2,
  Plus,
  Sparkles,
  Users,
  Video,
} from 'lucide-react'
import './landing.css'

/** Invitia's own WhatsApp line for orders (international format, digits only). */
const INVITIA_WHATSAPP = '2290197178105'
const ORDER_MESSAGE = 'Bonjour Invitia ✨ Je souhaite commander une invitation digitale pour mon événement.'
const orderLink = (message = ORDER_MESSAGE) =>
  `https://wa.me/${INVITIA_WHATSAPP}?text=${encodeURIComponent(message)}`

const FEATURES = [
  { icon: CalendarCheck, title: 'Confirmations en direct', text: 'Vos invités répondent en un geste. Vous voyez qui vient, combien ils sont et leurs mots doux.' },
  { icon: MapPin, title: 'Lieu & itinéraire', text: 'Carte intégrée, lien Google Maps et ajout au calendrier : plus personne ne se perd.' },
  { icon: Music2, title: 'Votre musique', text: 'La chanson de votre histoire se lance à l’ouverture de l’invitation.' },
  { icon: Video, title: 'Photos & film', text: 'Votre portrait animé, votre film ou votre danse, mis en scène comme au cinéma.' },
  { icon: Gift, title: 'Cadeaux Mobile Money', text: 'MTN, Moov ou Celtiis : vos proches vous gâtent en toute simplicité, même à distance.' },
  { icon: Users, title: 'Dress code illustré', text: 'Tenues, couleurs et pagnes expliqués avec de vraies photos pour chaque invité.' },
]

const STEPS = [
  { n: '01', title: 'Vous nous écrivez', text: 'Sur WhatsApp, partagez la date, le lieu, vos photos et l’ambiance que vous imaginez.' },
  { n: '02', title: 'Nous créons votre invitation', text: 'Une page unique à votre image, que vous validez avant l’envoi. Retouches incluses.' },
  { n: '03', title: 'Vous partagez un seul lien', text: 'Envoyez-le sur WhatsApp et suivez les réponses de vos invités depuis votre espace.' },
]

const OFFERS = [
  {
    name: 'Essentielle',
    lead: 'L’élégance en un lien',
    items: ['Page d’invitation personnalisée', 'Date, lieu et carte', 'Confirmations de présence', 'Lien prêt à partager'],
  },
  {
    name: 'Signature',
    lead: 'L’expérience complète',
    featured: true,
    items: ['Tout l’Essentielle', 'Ouverture animée & musique', 'Photos, portrait vidéo, film', 'Cadeaux Mobile Money', 'Dress code illustré'],
  },
  {
    name: 'Sur mesure',
    lead: 'Une création unique',
    items: ['Direction artistique dédiée', 'Animations et 3D exclusives', 'Plusieurs cérémonies', 'Accompagnement jusqu’au jour J'],
  },
]

const FAQ = [
  { q: 'Mes invités doivent-ils installer une application ?', a: 'Non. L’invitation s’ouvre comme une page web, sur n’importe quel téléphone, directement depuis WhatsApp.' },
  { q: 'Pour quels événements ?', a: 'Mariages civils, religieux et traditionnels (dot), fiançailles, baptêmes, anniversaires, événements d’entreprise…' },
  { q: 'En combien de temps est-elle prête ?', a: 'Comptez quelques jours selon l’offre choisie. Dites-nous votre date : nous nous organisons pour la respecter.' },
  { q: 'Comment reçois-je les réponses ?', a: 'Chaque confirmation arrive dans votre espace Invitia, avec le nombre de personnes et les messages de vos invités.' },
  { q: 'Les cadeaux passent-ils par Invitia ?', a: 'Jamais. Vos invités envoient directement sur votre numéro Mobile Money ; Invitia n’encaisse rien.' },
]

export default function Landing({ signedIn = false }: { signedIn?: boolean }) {
  const space = signedIn ? { to: '/dashboard', label: 'Mon espace' } : { to: '/login', label: 'Espace client' }
  const [scrolled, setScrolled] = useState(false)
  const [openFaq, setOpenFaq] = useState<number | null>(0)

  useEffect(() => {
    const prev = document.title
    document.title = 'Invitia — Invitations digitales pour vos plus beaux événements'
    const onScroll = () => setScrolled(window.scrollY > 24)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      document.title = prev
      window.removeEventListener('scroll', onScroll)
    }
  }, [])

  return (
    <div className="lp">
      <header className={`lp-nav ${scrolled ? 'is-scrolled' : ''}`}>
        <a href="#top" className="lp-logo" aria-label="Invitia, accueil">
          <img src={scrolled ? '/brand/invitia-bordeaux.svg' : '/brand/invitia-creme.svg'} alt="invitia" />
        </a>
        <nav className="lp-nav-links" aria-label="Sections">
          <a href="#experience">L’expérience</a>
          <a href="#exemple">Exemple</a>
          <a href="#offres">Offres</a>
          <a href="#faq">Questions</a>
        </nav>
        <div className="lp-nav-actions">
          <Link to={space.to} className="lp-nav-login">{space.label}</Link>
          <a href={orderLink()} target="_blank" rel="noreferrer" className="lp-btn lp-btn-small">
            Commander
          </a>
        </div>
      </header>

      {/* HERO */}
      <section className="lp-hero" id="top">
        <div className="lp-hero-grain" aria-hidden="true" />
        <div className="lp-hero-inner">
          <div className="lp-hero-copy">
            <p className="lp-eyebrow lp-rise">
              <Sparkles size={13} /> Invitations digitales · Bénin & diaspora
            </p>
            <h1 className="lp-rise lp-d1">
              Votre plus beau jour,
              <br />
              <em>en un seul lien.</em>
            </h1>
            <p className="lp-hero-lead lp-rise lp-d2">
              Mariages, dots, fiançailles, baptêmes : Invitia crée des invitations élégantes que vos proches
              ouvrent sur WhatsApp, avec musique, carte, confirmations et cadeaux Mobile Money.
            </p>
            <div className="lp-hero-ctas lp-rise lp-d3">
              <a href={orderLink()} target="_blank" rel="noreferrer" className="lp-btn lp-btn-light">
                <MessageCircle size={17} /> Commander sur WhatsApp
              </a>
              <Link to="/demo/priscy-jux" className="lp-btn lp-btn-ghost">
                Voir un exemple <ArrowUpRight size={16} />
              </Link>
            </div>
            <ul className="lp-hero-proof lp-rise lp-d4">
              <li>Aucune application à installer</li>
              <li>Réponses suivies en direct</li>
            </ul>
          </div>

          <div className="lp-hero-visual lp-rise lp-d2" aria-hidden="true">
            <div className="lp-phone">
              <div className="lp-phone-screen">
                <img src="/couple/hero-poster.webp" alt="" />
                <div className="lp-phone-shade" />
                <div className="lp-phone-text">
                  <span>Union traditionnelle</span>
                  <strong>
                    Priscy <em>&amp;</em> Jux
                  </strong>
                  <small>17 avril 2027 · Cotonou</small>
                </div>
              </div>
            </div>
            <div className="lp-float lp-float-rsvp">
              <CalendarCheck size={16} />
              <div>
                <strong>Awa confirme</strong>
                <span>2 personnes · « Félicitations ! »</span>
              </div>
            </div>
            <div className="lp-float lp-float-link">
              <Link2 size={15} />
              <span>invitia/i/priscy-jux</span>
            </div>
          </div>
        </div>
      </section>

      {/* EXPÉRIENCE */}
      <section className="lp-section" id="experience">
        <div className="lp-head">
          <p className="lp-kicker">L’expérience Invitia</p>
          <h2>Tout ce que vos invités doivent savoir, dans une invitation qu’ils auront envie d’ouvrir.</h2>
        </div>
        <div className="lp-features">
          {FEATURES.map(({ icon: Icon, title, text }) => (
            <article key={title} className="lp-feature">
              <span className="lp-feature-icon">
                <Icon size={19} />
              </span>
              <h3>{title}</h3>
              <p>{text}</p>
            </article>
          ))}
        </div>
      </section>

      {/* EXEMPLE */}
      <section className="lp-showcase" id="exemple">
        <div className="lp-showcase-inner">
          <figure className="lp-showcase-media">
            <img src="/couple/film-poster.webp" alt="Aperçu de l’invitation de Priscy et Jux" loading="lazy" />
          </figure>
          <div className="lp-showcase-copy">
            <p className="lp-kicker lp-kicker-light">Création signature</p>
            <h2>
              Priscy &amp; Jux,
              <br />
              <em>Le Sceau et la Vigne</em>
            </h2>
            <p>
              Une enveloppe scellée qu’on ouvre du bout du doigt, leur chanson qui s’élève, un film de leur danse,
              le dress code en images et les cadeaux Mobile Money : une dot racontée comme un film.
            </p>
            <Link to="/demo/priscy-jux" className="lp-btn lp-btn-light">
              Ouvrir l’invitation <ArrowRight size={16} />
            </Link>
          </div>
        </div>
      </section>

      {/* ÉTAPES */}
      <section className="lp-section" id="etapes">
        <div className="lp-head">
          <p className="lp-kicker">Comment ça marche</p>
          <h2>Trois étapes, et vos invités ont tout en main.</h2>
        </div>
        <ol className="lp-steps">
          {STEPS.map((s) => (
            <li key={s.n} className="lp-step">
              <span className="lp-step-n">{s.n}</span>
              <h3>{s.title}</h3>
              <p>{s.text}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* OFFRES */}
      <section className="lp-section lp-section-tint" id="offres">
        <div className="lp-head">
          <p className="lp-kicker">Nos offres</p>
          <h2>Une formule pour chaque célébration.</h2>
          <p className="lp-head-note">Tarif communiqué sur WhatsApp selon votre événement.</p>
        </div>
        <div className="lp-offers">
          {OFFERS.map((o) => (
            <article key={o.name} className={`lp-offer ${o.featured ? 'is-featured' : ''}`}>
              {o.featured && <span className="lp-offer-badge">La plus choisie</span>}
              <h3>{o.name}</h3>
              <p className="lp-offer-lead">{o.lead}</p>
              <ul>
                {o.items.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
              <a
                href={orderLink(`Bonjour Invitia ✨ Je suis intéressé(e) par l’offre ${o.name} pour mon événement.`)}
                target="_blank"
                rel="noreferrer"
                className={`lp-btn ${o.featured ? 'lp-btn-light' : 'lp-btn-dark'}`}
              >
                Demander le tarif
              </a>
            </article>
          ))}
        </div>
      </section>

      {/* FAQ */}
      <section className="lp-section lp-faq-section" id="faq">
        <div className="lp-head">
          <p className="lp-kicker">Questions fréquentes</p>
          <h2>Bon à savoir</h2>
        </div>
        <div className="lp-faq">
          {FAQ.map((f, i) => {
            const open = openFaq === i
            return (
              <div key={f.q} className={`lp-faq-item ${open ? 'is-open' : ''}`}>
                <button type="button" aria-expanded={open} onClick={() => setOpenFaq(open ? null : i)}>
                  <span>{f.q}</span>
                  <Plus size={18} />
                </button>
                <div className="lp-faq-panel">
                  <p>{f.a}</p>
                </div>
              </div>
            )
          })}
        </div>
      </section>

      {/* CTA FINAL */}
      <section className="lp-final">
        <img className="lp-final-logo" src="/brand/invitia-creme.svg" alt="" aria-hidden="true" />
        <h2>
          Parlons de votre <em>événement.</em>
        </h2>
        <p>Envoyez-nous votre date : nous vous répondons sur WhatsApp avec une proposition.</p>
        <a href={orderLink()} target="_blank" rel="noreferrer" className="lp-btn lp-btn-light">
          <MessageCircle size={17} /> Écrire à Invitia
        </a>
      </section>

      <footer className="lp-footer">
        <img src="/brand/invitia-bordeaux.svg" alt="invitia" />
        <p>Invitations digitales pour mariages, dots et célébrations · Cotonou, Bénin</p>
        <div>
          <Link to={space.to}>{space.label}</Link>
          <span>© {new Date().getFullYear()} Invitia</span>
        </div>
      </footer>
    </div>
  )
}
