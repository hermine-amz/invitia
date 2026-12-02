import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  ArrowUpRight,
  CalendarCheck,
  Check,
  Clock,
  Gift,
  Handshake,
  Images,
  Link2,
  MapPin,
  MessageCircle,
  Music2,
  Plus,
  ShieldCheck,
  Sparkles,
  Users,
  Video,
  X,
} from 'lucide-react'
import './landing.css'

/** Invitia's own WhatsApp line for orders (international format, digits only). */
const INVITIA_WHATSAPP = '2290197178105'
const ORDER_MESSAGE = 'Bonjour Invitia ✨ Je souhaite commander une invitation digitale pour mon événement.'
const PARTNER_MESSAGE =
  'Bonjour Invitia ✨ Je travaille avec des familles (salle, traiteur, photo, déco, beauté, couture…) et j’aimerais devenir partenaire.'
const ALBUM_MESSAGE = 'Bonjour Invitia ✨ J’aimerais ajouter l’album souvenir à mon invitation.'
const waLink = (message = ORDER_MESSAGE) => `https://wa.me/${INVITIA_WHATSAPP}?text=${encodeURIComponent(message)}`

const EVENTS = [
  'Mariage civil',
  'Mariage religieux',
  'Dot',
  'Fiançailles',
  'Baptême',
  'Anniversaire',
  'Communion',
  'Événement d’entreprise',
]

const COMPARE = [
  {
    title: 'Cartes imprimées',
    tone: 'is-old',
    points: [
      'Imprimées par centaines : la facture monte vite',
      'À distribuer une à une, en se déplaçant',
      'Aucune idée de qui viendra vraiment',
    ],
  },
  {
    title: 'Une image sur WhatsApp',
    tone: 'is-old',
    points: [
      'On vous appelle : « C’est où ? À quelle heure ? »',
      'Ni itinéraire, ni dress code détaillé',
      'Jusqu’au dernier jour, vous ignorez le nombre d’invités',
    ],
  },
  {
    title: 'Avec Invitia',
    tone: 'is-new',
    points: [
      'Lieu, heure, programme et dress code en un lien',
      'Itinéraire Google Maps en un geste',
      'Vous voyez qui vient, en direct',
      'Les proches éloignés offrent leur cadeau à distance',
    ],
  },
]

const FEATURES = [
  { icon: Gift, title: 'Cadeaux Mobile Money', text: 'MTN, Moov ou Celtiis : vos proches vous gâtent en quelques secondes, même à l’autre bout du monde.' },
  { icon: CalendarCheck, title: 'Confirmations en direct', text: 'Vos invités répondent en un geste. Vous voyez qui vient, combien ils sont et leurs mots doux.' },
  { icon: MapPin, title: 'Lieu & itinéraire', text: 'Carte intégrée, lien Google Maps et ajout au calendrier : plus personne ne se perd.' },
  { icon: Users, title: 'Dress code illustré', text: 'Tenues, couleurs et pagnes expliqués avec de vraies photos pour chaque invité.' },
  { icon: Music2, title: 'Votre musique', text: 'La chanson de votre histoire se lance à l’ouverture de l’invitation.' },
  { icon: Video, title: 'Photos & film', text: 'Votre portrait animé, votre film ou votre danse, mis en scène comme au cinéma.' },
]

const WHY = [
  {
    icon: CalendarCheck,
    title: 'De vraies réponses, suivies en direct',
    text: 'Chaque confirmation est enregistrée. Les mariés reçoivent un lien privé pour suivre la liste, sans mot de passe.',
  },
  {
    icon: Gift,
    title: 'Cadeaux pensés pour le Bénin',
    text: 'Numéros MTN, Moov et Celtiis à copier en un geste, puis un message de confirmation tout prêt sur WhatsApp.',
  },
  {
    icon: Sparkles,
    title: 'Une expérience, pas un modèle',
    text: 'Enveloppe à ouvrir, musique, film, animations : une invitation qu’on a envie de montrer, pas une page générique.',
  },
  {
    icon: Link2,
    title: 'Rien à acheter, rien à gérer',
    text: 'Pas de nom de domaine, pas d’hébergement, pas d’application : un lien prêt à partager, et c’est tout.',
  },
]

/** One all-inclusive offer; the price is given on WhatsApp. */
const OFFER_ITEMS = [
  'Invitation unique, créée à votre image',
  'Ouverture animée et votre musique',
  'Date, lieu, carte et ajout au calendrier',
  'Photos, portrait vidéo et film',
  'Dress code illustré',
  'Cadeaux Mobile Money',
  'Confirmations de présence en direct',
  'Lien privé de suivi des réponses pour les mariés',
  'Retouches incluses jusqu’à validation',
]

const STEPS = [
  { n: '01', title: 'Vous nous écrivez', text: 'Sur WhatsApp : la date, le lieu, vos photos, votre musique et l’ambiance que vous imaginez.' },
  { n: '02', title: 'Votre invitation en 24 h', text: 'Après l’acompte, nous la créons en 24 h. Vous la regardez, on ajuste jusqu’à ce qu’elle vous plaise.' },
  { n: '03', title: 'Vous partagez un seul lien', text: 'Le solde réglé, vous envoyez le lien sur WhatsApp et suivez les réponses en direct.' },
]

const PARTNERS = ['Salles de fête', 'Traiteurs', 'Décorateurs', 'Photographes', 'Maquilleuses', 'Couturiers', 'Wedding planners']

const FAQ = [
  { q: 'Mes invités doivent-ils installer une application ?', a: 'Non. L’invitation s’ouvre comme une page web, sur n’importe quel téléphone, directement depuis WhatsApp.' },
  { q: 'En combien de temps est-elle prête ?', a: 'En 24 h, dès que nous avons vos informations, vos photos et l’acompte. Les retouches sont faites aussi vite.' },
  { q: 'Comment se passe le paiement ?', a: 'Vous réglez la moitié à la commande et le solde à la livraison, ou la totalité dès le départ si vous préférez.' },
  { q: 'Les cadeaux passent-ils par Invitia ?', a: 'Jamais. Vos invités envoient directement sur votre numéro Mobile Money ; Invitia n’encaisse rien et ne voit pas les montants.' },
  { q: 'Comment suis-je les réponses ?', a: 'Vous recevez un lien privé : la liste des invités, le nombre de personnes attendues et leurs messages, mis à jour en direct.' },
  { q: 'Pour quels événements ?', a: 'Mariages civils, religieux et traditionnels (dot), fiançailles, baptêmes, anniversaires, communions, événements d’entreprise…' },
  { q: 'Qu’est-ce que l’album souvenir ?', a: 'Une option : après la fête, vous nous envoyez vos plus belles photos et nous les ajoutons à votre page, pour que tous vos proches les revoient.' },
]

export default function Landing({ signedIn = false }: { signedIn?: boolean }) {
  const space = signedIn ? { to: '/dashboard', label: 'Mon espace' } : { to: '/login', label: 'Espace client' }
  const [scrolled, setScrolled] = useState(false)
  const [openFaq, setOpenFaq] = useState<number | null>(0)
  // Light connections (data saver) get the poster instead of the moving portrait.
  const [liteData] = useState(() => {
    const c = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection
    return Boolean(c?.saveData || /2g/.test(c?.effectiveType ?? ''))
  })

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
          <a href="#pourquoi">Pourquoi Invitia</a>
          <a href="#exemple">Exemple</a>
          <a href="#offre">L’offre</a>
          <a href="#partenaires">Partenaires</a>
        </nav>
        <div className="lp-nav-actions">
          <Link to={space.to} className="lp-nav-login">{space.label}</Link>
          <a href={waLink()} target="_blank" rel="noreferrer" className="lp-btn lp-btn-small">
            Commander
          </a>
        </div>
      </header>

      {/* 1. HERO */}
      <section className="lp-hero" id="top">
        <div className="lp-hero-grain" aria-hidden="true" />
        <div className="lp-hero-inner">
          <div className="lp-hero-copy">
            <p className="lp-eyebrow lp-rise">
              <Sparkles size={13} /> Invitations digitales
            </p>
            <h1 className="lp-rise lp-d1">
              Vos invités savent tout.
              <br />
              <em>Vous savez qui vient.</em>
            </h1>
            <p className="lp-hero-lead lp-rise lp-d2">
              Lieu, heure, dress code, itinéraire, confirmations et cadeaux Mobile Money : tout tient dans un seul lien
              que vous envoyez sur WhatsApp. Même vos proches qui vivent loin peuvent vous offrir un cadeau.
            </p>
            <div className="lp-hero-ctas lp-rise lp-d3">
              <a href={waLink()} target="_blank" rel="noreferrer" className="lp-btn lp-btn-light">
                <MessageCircle size={17} /> Commander sur WhatsApp
              </a>
              <Link to="/demo/priscy-jux" className="lp-btn lp-btn-ghost">
                Voir un exemple <ArrowUpRight size={16} />
              </Link>
            </div>
            <ul className="lp-hero-proof lp-rise lp-d4">
              <li>
                <Clock size={14} /> Livrée en 24 h
              </li>
              <li>
                <Check size={14} /> Aucune application
              </li>
              <li>
                <Check size={14} /> Réponses en direct
              </li>
            </ul>
          </div>

          <div className="lp-hero-visual lp-rise lp-d2" aria-hidden="true">
            <div className="lp-phone">
              <div className="lp-phone-screen">
                {liteData ? (
                  <img src="/couple/hero-poster.webp" alt="" />
                ) : (
                  <video
                    src="/couple/hero-portrait.mp4"
                    poster="/couple/hero-poster.webp"
                    autoPlay
                    muted
                    loop
                    playsInline
                    preload="metadata"
                  />
                )}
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
            <div className="lp-float lp-float-gift">
              <Gift size={15} />
              <div>
                <strong>Cadeau reçu</strong>
                <span>Tonton Paul, depuis Paris</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. ÉVÉNEMENTS */}
      <section className="lp-events" aria-label="Pour tous vos événements">
        <p>Pour tous vos événements</p>
        <ul>
          {EVENTS.map((e) => (
            <li key={e}>{e}</li>
          ))}
        </ul>
      </section>

      {/* 3. AVANT / AVEC */}
      <section className="lp-section" id="comparatif">
        <div className="lp-head">
          <p className="lp-kicker">Fini les cartes et les appels</p>
          <h2>Une invitation qui répond à toutes les questions, à votre place.</h2>
        </div>
        <div className="lp-compare">
          {COMPARE.map((c) => (
            <article key={c.title} className={`lp-compare-card ${c.tone}`}>
              <h3>{c.title}</h3>
              <ul>
                {c.points.map((p) => (
                  <li key={p}>
                    {c.tone === 'is-new' ? <Check size={16} /> : <X size={16} />}
                    <span>{p}</span>
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </section>

      {/* 4. CADEAUX */}
      <section className="lp-gift-band">
        <div className="lp-gift-inner">
          <div>
            <p className="lp-kicker lp-kicker-light">Cadeaux Mobile Money</p>
            <h2>
              Souvent, un seul cadeau <em>rembourse l’invitation.</em>
            </h2>
            <p>
              Ceux qui ne peuvent pas venir, qui ont voyagé ou qui vivent à l’étranger participent quand même : ils
              copient votre numéro, envoient leur cadeau et vous préviennent sur WhatsApp. L’argent arrive directement
              chez vous, Invitia n’encaisse rien.
            </p>
          </div>
          <div className="lp-gift-ops" aria-label="Opérateurs acceptés">
            {[
              ['mtn', 'MTN MoMo'],
              ['moov', 'Moov Money'],
              ['celtiis', 'Celtiis Cash'],
            ].map(([id, label]) => (
              <figure key={id}>
                <img src={`/operators/${id}.webp`} alt="" loading="lazy" />
                <figcaption>{label}</figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>

      {/* 5. CE QUE REÇOIVENT VOS INVITÉS */}
      <section className="lp-section" id="experience">
        <div className="lp-head">
          <p className="lp-kicker">Ce que reçoivent vos invités</p>
          <h2>Tout ce qu’ils doivent savoir, dans une invitation qu’ils auront envie d’ouvrir.</h2>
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

      {/* 6. EXEMPLE */}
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
              Une enveloppe scellée qu’on ouvre du bout du doigt, leur chanson qui s’élève, un film de leur danse, le
              dress code en images et les cadeaux Mobile Money : une dot racontée comme un film.
            </p>
            <Link to="/demo/priscy-jux" className="lp-btn lp-btn-light">
              Ouvrir l’invitation <ArrowRight size={16} />
            </Link>
          </div>
        </div>
      </section>

      {/* 7. POURQUOI INVITIA */}
      <section className="lp-section" id="pourquoi">
        <div className="lp-head">
          <p className="lp-kicker">Pourquoi Invitia</p>
          <h2>Bien plus qu’une jolie page.</h2>
        </div>
        <div className="lp-why">
          {WHY.map(({ icon: Icon, title, text }) => (
            <article key={title}>
              <Icon size={20} />
              <h3>{title}</h3>
              <p>{text}</p>
            </article>
          ))}
        </div>
      </section>

      {/* 8. OFFRE */}
      <section className="lp-section lp-section-tint" id="offre">
        <div className="lp-head">
          <p className="lp-kicker">Notre offre</p>
          <h2>Une seule formule, tout compris.</h2>
        </div>
        <article className="lp-offer is-featured lp-offer-single">
          <div className="lp-offer-intro">
            <h3>Invitation Invitia</h3>
            <p className="lp-offer-lead">Tout ce qu’il faut pour une invitation inoubliable, sans option cachée.</p>
            <ul className="lp-offer-terms">
              <li>
                <Clock size={16} /> Livrée en 24 h
              </li>
              <li>
                <ShieldCheck size={16} /> 50 % à la commande, le solde à la livraison
              </li>
            </ul>
            <a
              href={waLink('Bonjour Invitia ✨ J’aimerais connaître le tarif de votre invitation digitale pour mon événement.')}
              target="_blank"
              rel="noreferrer"
              className="lp-btn lp-btn-light"
            >
              <MessageCircle size={17} /> Demander le tarif sur WhatsApp
            </a>
            <p className="lp-offer-note">Réponse rapide, avec le tarif adapté à votre événement.</p>
          </div>
          <ul>
            {OFFER_ITEMS.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </article>
        <aside className="lp-addon">
          <Images size={22} />
          <div>
            <strong>Option album souvenir</strong>
            <p>Après la fête, vos plus belles photos ajoutées à votre page, pour que tous vos proches les revoient.</p>
          </div>
          <a href={waLink(ALBUM_MESSAGE)} target="_blank" rel="noreferrer">
            En savoir plus <ArrowRight size={15} />
          </a>
        </aside>
      </section>

      {/* 9. ÉTAPES */}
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

      {/* 10. PARTENAIRES */}
      <section className="lp-partners" id="partenaires">
        <div className="lp-partners-inner">
          <Handshake size={28} />
          <p className="lp-kicker">Devenez partenaire</p>
          <h2>Vous accompagnez des familles ? Recommandez Invitia.</h2>
          <p className="lp-partners-lead">
            Pour chaque invitation commandée grâce à vous, vous recevez une commission. Vos clients gagnent une
            invitation moderne, vous gagnez un revenu en plus.
          </p>
          <ul>
            {PARTNERS.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
          <a href={waLink(PARTNER_MESSAGE)} target="_blank" rel="noreferrer" className="lp-btn lp-btn-dark">
            <MessageCircle size={17} /> Devenir partenaire
          </a>
        </div>
      </section>

      {/* 11. FAQ */}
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

      {/* 12. APPEL FINAL */}
      <section className="lp-final">
        <img className="lp-final-logo" src="/brand/invitia-creme.svg" alt="" aria-hidden="true" />
        <h2>
          Votre invitation, <em>prête demain.</em>
        </h2>
        <p>Envoyez-nous votre date sur WhatsApp : nous vous répondons avec une proposition.</p>
        <a href={waLink()} target="_blank" rel="noreferrer" className="lp-btn lp-btn-light">
          <MessageCircle size={17} /> Écrire à Invitia
        </a>
      </section>

      <footer className="lp-footer">
        <img src="/brand/invitia-bordeaux.svg" alt="invitia" />
        <p>Invitations digitales pour mariages, dots et célébrations · Cotonou, Bénin</p>
        <div>
          <a href="#partenaires">Partenaires</a>
          <Link to={space.to}>{space.label}</Link>
          <span>© {new Date().getFullYear()} Invitia</span>
        </div>
      </footer>
    </div>
  )
}
