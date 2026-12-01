import { Suspense, lazy, useEffect, useRef, useState } from 'react'
import {
  ArrowDown,
  ArrowUp,
  ArrowUpRight,
  CalendarDays,
  Check,
  ChevronDown,
  Expand,
  Film,
  Gift,
  Heart,
  MailOpen,
  MapPin,
  Sparkles,
  Users,
  X,
} from 'lucide-react'
import {
  CEREMONY_SCHEDULE,
  COUPLE_PHOTOS,
  DRESS_SWATCHES,
  EVENT,
  GIFT_OPTIONS,
  HERO_PORTRAIT_POSTER,
  HERO_PORTRAIT_VIDEO,
  STORY_CHAPTERS,
} from './demo/data'
import { BotanicalCorner, BotanicalSprig } from './demo/BotanicalMotif'
import { CinematicVideo, type CinematicVideoHandle } from './demo/CinematicVideo'
import { EnvelopeIntro } from './demo/EnvelopeIntro'
import { Envelope3D } from './demo/Envelope3D'
import { FilmSection, type FilmSectionHandle } from './demo/FilmSection'
import { LightboxModal } from './demo/LightboxModal'
import { VineDivider } from './demo/VineDivider'
import { detectTier, isTierForced, type Tier } from './demo/capabilities'
import { director, tracks } from './demo/director'
import { music } from './demo/music'
import { MusicToggle } from './demo/MusicToggle'
import { ScrollTrigger, SplitText, gsap, useGSAP } from './demo/gsap'
import './traditional-demo.css'

// three.js, R3F and drei live in their own chunk, fetched only on devices that get 3D.
const Stage3D = lazy(() => import('./demo/three/Stage3D'))

type StageStatus = 'loading' | 'ready' | 'failed'

/** How long the 3D envelope may take to be ready before the CSS envelope takes over. */
const STAGE_TIMEOUT_MS = 6000

/** Scroll velocity fades out when the guest stops scrolling. */
function decayVelocity() {
  director.scroll.velocity *= 0.92
}

export default function TraditionalDemo() {
  const [tier] = useState<Tier>(() => detectTier())
  const [stageStatus, setStageStatus] = useState<StageStatus>('loading')
  const [envelopeMode, setEnvelopeMode] = useState<'3d' | 'css'>(() => (tier === 'none' ? 'css' : '3d'))
  const use3D = tier !== 'none' && stageStatus !== 'failed'

  const [envelopeDone, setEnvelopeDone] = useState(false)
  const [heroRevealed, setHeroRevealed] = useState(false)
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null)
  const [activeStep, setActiveStep] = useState<number>(2)
  const [selectedSwatchId, setSelectedSwatchId] = useState<string>('guipure')
  const [giftModalOptionId, setGiftModalOptionId] = useState<string | null>(null)
  const [giftThankYou, setGiftThankYou] = useState(false)

  // RSVP state
  const [rsvp, setRsvp] = useState<'yes' | 'no' | null>(null)
  const [guestName, setGuestName] = useState('')
  const [guestCount, setGuestCount] = useState('1 personne')
  const [guestMessage, setGuestMessage] = useState('')
  const [rsvpSent, setRsvpSent] = useState(false)

  // Scroll & nav state
  const [scrolled, setScrolled] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const heroRef = useRef<HTMLElement | null>(null)
  const heroVideoRef = useRef<CinematicVideoHandle>(null)
  const scrollBarRef = useRef<HTMLDivElement>(null)
  const filmRef = useRef<FilmSectionHandle>(null)
  const envelopeModeRef = useRef(envelopeMode)
  envelopeModeRef.current = envelopeMode

  const selectedSwatch =
    DRESS_SWATCHES.find((item) => item.id === selectedSwatchId) ?? DRESS_SWATCHES[0]
  const activeGiftOption =
    GIFT_OPTIONS.find((item) => item.id === giftModalOptionId) ?? GIFT_OPTIONS[0]

  // The invitation belongs to the couple: their names in the tab, nothing else.
  useEffect(() => {
    const prevTitle = document.title
    const meta = document.querySelector('meta[name="description"]')
    const prevDescription = meta?.getAttribute('content') ?? null
    document.title = 'Priscy & Jux — Invitation'
    meta?.setAttribute('content', 'Priscy & Jux ont la joie de vous convier à leur cérémonie de dot.')
    return () => {
      document.title = prevTitle
      if (meta && prevDescription !== null) meta.setAttribute('content', prevDescription)
    }
  }, [])

  // If the 3D stage is slow to arrive, the CSS envelope opens the invitation instead.
  useEffect(() => {
    if (tier === 'none' || stageStatus !== 'loading' || isTierForced()) return
    const id = window.setTimeout(() => {
      setEnvelopeMode((mode) => (envelopeDone ? mode : 'css'))
    }, STAGE_TIMEOUT_MS)
    return () => window.clearTimeout(id)
  }, [tier, stageStatus, envelopeDone])

  const handleStageLost = () => {
    setStageStatus('failed')
    if (!envelopeDone) setEnvelopeMode('css')
  }

  // Re-measure every scroll trigger once the web fonts have loaded (they reflow the page)
  // and once the envelope is gone, so scroll-driven moments never act on stale positions.
  useEffect(() => {
    let alive = true
    document.fonts?.ready.then(() => alive && ScrollTrigger.refresh())
    return () => {
      alive = false
    }
  }, [])

  useEffect(() => {
    if (!envelopeDone) return
    const id = window.setTimeout(() => ScrollTrigger.refresh(), 120)
    return () => window.clearTimeout(id)
  }, [envelopeDone])

  // Lock body scroll while sealed envelope is active
  useEffect(() => {
    if (!envelopeDone) {
      const prev = document.body.style.overflow
      document.body.style.overflow = 'hidden'
      return () => {
        document.body.style.overflow = prev
      }
    }
  }, [envelopeDone])

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 899px)')
    const sync = () => (director.hero.mobile = mq.matches)
    sync()
    mq.addEventListener('change', sync)
    return () => mq.removeEventListener('change', sync)
  }, [])

  // Ceremony: rebuild the ribbon path when an accordion step opens or closes.
  useEffect(() => {
    const bump = () => (director.ribbon.version += 1)
    const id = window.setTimeout(() => {
      bump()
      ScrollTrigger.refresh()
    }, 520)
    return () => window.clearTimeout(id)
  }, [activeStep])

  // RSVP: the guest's own wax seal is pressed onto the confirmation.
  useEffect(() => {
    if (!rsvpSent) {
      director.seal.stamp = 0
      return
    }
    const tween = gsap.fromTo(director.seal, { stamp: 0 }, { stamp: 1, duration: 1.7, delay: 0.35, ease: 'none' })
    return () => {
      tween.kill()
    }
  }, [rsvpSent])

  // Scroll choreography (created top-to-bottom so ScrollTrigger refreshes in page order).
  useGSAP(
    () => {
      const mm = gsap.matchMedia()

      // HERO — pinned: the names step aside, the living portrait closes into an arch and the
      // drifting amber leaves gather into a vine around it.
      mm.add(
        {
          motion: '(prefers-reduced-motion: no-preference)',
          mobile: '(max-width: 899px)',
        },
        (context) => {
          const { motion, mobile } = context.conditions as { motion: boolean; mobile: boolean }
          if (!motion) return

          const tl = gsap.timeline({
            defaults: { ease: 'none' },
            scrollTrigger: {
              trigger: heroRef.current,
              start: 'top top',
              end: '+=120%',
              pin: true,
              scrub: 0.8,
            },
          })

          tl.to('.inv-hero-top, .inv-hero-bottom, .inv-hero-footer', {
            autoAlpha: 0,
            y: -36,
            duration: 0.34,
            ease: 'power1.in',
          }, 0)
            .to(
              '.inv-hero-name.is-first',
              mobile ? { autoAlpha: 0, y: -30, duration: 0.3 } : { autoAlpha: 0, x: -70, duration: 0.4 },
              0.04,
            )
            .to(
              '.inv-hero-name.is-second',
              mobile ? { autoAlpha: 0, y: -30, duration: 0.3 } : { autoAlpha: 0, x: 70, duration: 0.4 },
              0.04,
            )
            .to('.inv-hero-amp', { autoAlpha: 0, duration: 0.25 }, 0.04)
            .to('.inv-hero-shade', { opacity: 0.4, duration: 0.3 }, 0.2)
            .fromTo(
              '.inv-hero-stage',
              mobile
                ? { clipPath: 'inset(0% 0% 0% 0% round 0px 0px 0px 0px)' }
                : { scale: 1 },
              mobile
                ? { clipPath: 'inset(9% 8% 13% 8% round 999px 999px 28px 28px)', duration: 0.45 }
                : { scale: 0.9, duration: 0.45 },
              0.35,
            )
            .to(director.hero, { vine: 1, duration: 0.6 }, 0.42)
            .fromTo(
              '.inv-hero-freeze',
              { autoAlpha: 0, y: 24 },
              { autoAlpha: 1, y: 0, duration: 0.3, ease: 'power2.out' },
              0.78,
            )
            .to({}, { duration: 0.15 })
        },
      )

      // The hero film plays only while the hero is on screen (measured after the pin exists).
      ScrollTrigger.create({
        trigger: heroRef.current,
        start: 'top bottom',
        end: 'bottom top',
        onToggle: (self) => heroVideoRef.current?.setInView(self.isActive),
      })

      // Nav state, reading progress bar and scroll velocity (leaves spin faster with it).
      const setBar = gsap.quickSetter(scrollBarRef.current, 'scaleX')
      ScrollTrigger.create({
        start: 0,
        end: 'max',
        onUpdate: (self) => {
          setBar(self.progress)
          setScrolled(self.scroll() > 60)
          director.scroll.velocity = self.getVelocity()
        },
      })
      gsap.ticker.add(decayVelocity)

      // Editorial reveals (CSS transitions, batched so neighbours cascade).
      ScrollTrigger.batch('.inv-reveal', {
        start: 'top 90%',
        once: true,
        onEnter: (elements) =>
          elements.forEach((el, i) => {
            ;(el as HTMLElement).style.transitionDelay = `${i * 0.09}s`
            el.classList.add('is-visible')
          }),
      })

      // Ceremony ribbon draws itself through the programme.
      ScrollTrigger.create({
        trigger: '.inv-schedule-wrap',
        start: 'top 78%',
        end: 'bottom 62%',
        scrub: 0.6,
        onUpdate: (self) => (director.ribbon.progress = self.progress),
      })

      // Closing leaves appear once the final section is reached.
      ScrollTrigger.create({
        trigger: '.inv-closing-section',
        start: 'top 85%',
        onEnter: () => gsap.to(director.closing, { appear: 1, duration: 2, ease: 'power2.out' }),
        onLeaveBack: () => gsap.to(director.closing, { appear: 0, duration: 0.8 }),
      })

      mm.add('(prefers-reduced-motion: no-preference)', () => {
        // Gentle parallax on portrait frames.
        gsap.utils.toArray<HTMLElement>('[data-parallax]').forEach((el) => {
          const amp = gsap.utils.clamp(-42, 42, Number(el.dataset.parallax || 0.1) * 380)
          gsap.fromTo(
            el,
            { y: -amp },
            {
              y: amp,
              ease: 'none',
              scrollTrigger: { trigger: el, start: 'top bottom', end: 'bottom top', scrub: 0.6 },
            },
          )
        })

        // Vines grow across the page between chapters.
        gsap.utils.toArray<HTMLElement>('.inv-vine-divider').forEach((divider) => {
          const tl = gsap.timeline({
            scrollTrigger: { trigger: divider, start: 'top 92%', end: 'bottom 45%', scrub: 0.7 },
          })
          tl.fromTo(
            divider.querySelector('.vine-stem'),
            { drawSVG: '0%' },
            { drawSVG: '100%', ease: 'none', duration: 1 },
            0,
          ).fromTo(
            divider.querySelectorAll('.vine-leaf'),
            { scale: 0, transformOrigin: '0% 50%' },
            { scale: 1, ease: 'back.out(2)', duration: 0.25, stagger: 0.04 },
            0.05,
          )
        })

        // Couple portraits open from the centre like a curtain.
        gsap.utils.toArray<HTMLElement>('.inv-person-frame').forEach((frame) => {
          gsap.fromTo(
            frame,
            { clipPath: 'inset(0% 50% 0% 50% round 999px 999px 24px 24px)' },
            {
              clipPath: 'inset(0% 0% 0% 0% round 999px 999px 24px 24px)',
              ease: 'none',
              scrollTrigger: { trigger: frame, start: 'top 92%', end: 'top 45%', scrub: 0.8 },
            },
          )
        })

        // Story: three depth layers — main photo, inset photo, glass caption — plus a wipe.
        const story = document.querySelector('.inv-story-visuals')
        if (story) {
          gsap.fromTo(
            '.inv-story-photo-main',
            { clipPath: 'inset(100% 0% 0% 0%)' },
            {
              clipPath: 'inset(0% 0% 0% 0%)',
              ease: 'none',
              scrollTrigger: { trigger: story, start: 'top 88%', end: 'top 35%', scrub: 0.8 },
            },
          )
          gsap.fromTo(
            '.inv-story-caption-glass',
            // Small drift that keeps the caption inside the photo (it sits near the top edge).
            { y: -6 },
            {
              y: 34,
              ease: 'none',
              scrollTrigger: { trigger: story, start: 'top bottom', end: 'bottom top', scrub: 0.6 },
            },
          )
          gsap.fromTo(
            '.inv-chapter',
            { autoAlpha: 0, x: -24 },
            {
              autoAlpha: 1,
              x: 0,
              duration: 1,
              ease: 'luxury',
              stagger: 0.14,
              scrollTrigger: { trigger: '.inv-chapters', start: 'top 80%' },
            },
          )
        }

        // Photographs breathe as they cross the screen — motion, never distortion.
        gsap.utils.toArray<HTMLElement>('.inv-story-photo-main img').forEach((img) => {
          gsap.fromTo(
            img,
            { scale: 1.12 },
            {
              scale: 1,
              ease: 'none',
              scrollTrigger: { trigger: img, start: 'top bottom', end: 'bottom 40%', scrub: 0.8 },
            },
          )
        })

        // Closing: the close-up slowly draws nearer while the veil lifts.
        gsap.fromTo(
          '.inv-closing-bg img',
          { scale: 1.12, yPercent: -4 },
          {
            scale: 1,
            yPercent: 4,
            ease: 'none',
            scrollTrigger: {
              trigger: '.inv-closing-section',
              start: 'top bottom',
              end: 'bottom top',
              scrub: 1,
            },
          },
        )
        gsap.fromTo(
          '.inv-closing-veil',
          { opacity: 1 },
          {
            opacity: 0.72,
            ease: 'none',
            scrollTrigger: { trigger: '.inv-closing-section', start: 'top 70%', end: 'center center', scrub: 1 },
          },
        )
      })

      return () => {
        gsap.ticker.remove(decayVelocity)
        mm.revert()
      }
    },
    { scope: rootRef },
  )

  // Hero entrance, played as the envelope card lands (re-runs when the envelope is replayed).
  useGSAP(
    () => {
      if (!heroRevealed) return
      const mm = gsap.matchMedia()
      const via3D = envelopeModeRef.current === '3d'
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        const split = SplitText.create('.inv-hero-name', { type: 'chars', mask: 'chars' })
        const tl = gsap.timeline({
          delay: envelopeDone ? 0.15 : via3D ? 2.55 : 1.1,
          defaults: { ease: 'luxury' },
        })
        // With the 3D envelope the card itself lands on the portrait, so no frame reveal.
        if (!via3D) {
          tl.fromTo(
            '.inv-hero-media',
            { clipPath: 'inset(16% 14% 16% 14%)', scale: 1.14 },
            { clipPath: 'inset(0% 0% 0% 0%)', scale: 1, duration: 2.2, clearProps: 'clipPath' },
            0,
          )
        }
        tl
          // fromTo with explicit end states: the page refresh that follows the envelope must
          // never be recorded as a tween's destination.
          .fromTo(
            '.inv-hero-top > *',
            { autoAlpha: 0, y: 18 },
            { autoAlpha: 1, y: 0, stagger: 0.12, duration: 1 },
            0.35,
          )
          .fromTo(split.chars, { yPercent: 112 }, { yPercent: 0, duration: 1.3, stagger: 0.05 }, 0.5)
          .fromTo(
            '.inv-hero-amp > *',
            { autoAlpha: 0, scale: 0.6 },
            { autoAlpha: 1, scale: 1, duration: 1.1 },
            0.95,
          )
          .fromTo(
            '.inv-hero-sprig path',
            { drawSVG: '0%' },
            { drawSVG: '100%', duration: 1.4, stagger: 0.08, ease: 'power2.inOut' },
            1.05,
          )
          .fromTo(
            '.inv-hero-bottom > *',
            { autoAlpha: 0, y: 22 },
            { autoAlpha: 1, y: 0, stagger: 0.12, duration: 1 },
            1.15,
          )
          .fromTo(
            '.inv-hero-footer > *',
            { autoAlpha: 0 },
            { autoAlpha: 1, duration: 1, stagger: 0.1 },
            1.6,
          )
          .fromTo(director.hero, { appear: 0 }, { appear: 1, duration: 2.2, ease: 'power2.out' }, 0.6)
      })
      // Revert explicitly so a replayed envelope never inherits a half-played intro.
      return () => {
        director.hero.appear = 0
        mm.revert()
      }
    },
    { scope: rootRef, dependencies: [heroRevealed], revertOnUpdate: true },
  )

  const watchFilm = () => filmRef.current?.playFromStart()

  // Breaking the seal reveals the hero and starts "Perfect" (called within the guest's gesture).
  const openInvitation = () => {
    setHeroRevealed(true)
    music.start()
  }

  const replayEnvelope = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' })
    window.setTimeout(() => {
      setHeroRevealed(false)
      setEnvelopeDone(false)
    }, 280)
  }

  const openGiftModal = (optionId: string) => {
    setGiftThankYou(false)
    setGiftModalOptionId(optionId)
  }

  const submitRsvp = (e: React.FormEvent) => {
    e.preventDefault()
    if (!guestName.trim() || !rsvp) return
    setRsvpSent(true)
  }

  return (
    <div
      className={`inv-demo ${use3D && stageStatus === 'ready' ? 'has-3d' : ''}`}
      ref={rootRef}
    >
      <div className="inv-paper-grain" aria-hidden="true" />

      {/* Shared WebGL stage: one canvas, every 3D moment drawn into its own tracked area */}
      {use3D && (
        <Suspense fallback={null}>
          <Stage3D
            tier={tier as Exclude<Tier, 'none'>}
            flags={{
              envelope: envelopeMode === '3d' && !envelopeDone,
              hero: envelopeDone,
              seal: rsvpSent,
            }}
            onReady={() => setStageStatus('ready')}
            onLost={handleStageLost}
          />
        </Suspense>
      )}

      {/* 1. OUVERTURE — enveloppe 3D (ou enveloppe CSS en repli) */}
      {envelopeMode === '3d' && use3D ? (
        <Envelope3D
          ready={stageStatus === 'ready'}
          isOpen={envelopeDone}
          onStartOpen={openInvitation}
          onComplete={() => setEnvelopeDone(true)}
        />
      ) : (
        <EnvelopeIntro
          isOpen={envelopeDone}
          onStartOpen={openInvitation}
          onComplete={() => setEnvelopeDone(true)}
        />
      )}

      {/* Musique d'ambiance : bouton pour couper / remettre le son */}
      <MusicToggle />

      {/* NAVIGATION FLOTTANTE RAFFINÉE */}
      <header className={`inv-nav ${scrolled ? 'is-scrolled' : ''}`}>
        <div
          ref={scrollBarRef}
          className="inv-scroll-bar"
          style={{ transform: 'scaleX(0)' }}
          aria-hidden="true"
        />
        <a className="inv-wordmark inv-monogram" href="#top" aria-label="Priscy & Jux — retour en haut">
          P<em>&amp;</em>J
        </a>

        <nav className="inv-nav-links" aria-label="Sections de l'invitation">
          <a href="#maries">Les Mariés</a>
          <a href="#histoire">Histoire</a>
          <a href="#film">Le Film</a>
          <a href="#galerie">Galerie</a>
          <a href="#ceremonie">La Dot</a>
          <a href="#dress-code">Dress Code</a>
          <a href="#rsvp">RSVP</a>
        </nav>

        <div className="inv-nav-actions">
          <button
            type="button"
            className="inv-nav-pill"
            onClick={replayEnvelope}
            title="Revoir l'ouverture de l'enveloppe"
          >
            <MailOpen size={13} />
            <span>Enveloppe</span>
          </button>
        </div>
      </header>

      <main id="top">
        {/* SECTION 1 — LE PORTRAIT VIVANT */}
        <section
          ref={(el) => {
            heroRef.current = el
            tracks.hero.current = el
          }}
          className={`inv-hero ${heroRevealed ? 'is-revealed' : ''}`}
          aria-labelledby="inv-hero-title"
        >
          <div className="inv-hero-backdrop" aria-hidden="true" />

          <h1 id="inv-hero-title" className="inv-visually-hidden">
            Priscy &amp; Jux — cérémonie de dot
          </h1>

          <div className="inv-hero-top">
            <div className="inv-hero-overline">
              <Sparkles size={12} />
              <span>CÉRÉMONIE DE DOT · UNION TRADITIONNELLE</span>
              <Sparkles size={12} />
            </div>
            <p className="inv-hero-blessing">Avec la bénédiction de leurs deux familles</p>
          </div>

          {/* Living portrait: framed as an arch on desktop, full-bleed on mobile */}
          <div
            className="inv-hero-stage"
            ref={(el) => {
              tracks.heroStage.current = el
            }}
          >
            <div className="inv-hero-media">
              <CinematicVideo
                ref={heroVideoRef}
                src={HERO_PORTRAIT_VIDEO}
                poster={HERO_PORTRAIT_POSTER}
                active={heroRevealed || envelopeDone}
                loop
                observeVisibility={false}
                label="Portrait vivant de Priscy et Jux dans leurs tenues traditionnelles"
                className="inv-hero-film"
                objectPosition="28% 18%"
              />
            </div>
            <div className="inv-hero-shade" aria-hidden="true" />
            <p className="inv-hero-freeze" aria-hidden="true">
              <span>Une même vigne</span>
              <em>deux familles</em>
            </p>
          </div>

          <span className="inv-hero-name is-first" aria-hidden="true">
            Priscy
          </span>
          <span className="inv-hero-amp" aria-hidden="true">
            <em>&amp;</em>
          </span>
          <span className="inv-hero-name is-second" aria-hidden="true">
            Jux
          </span>

          <div className="inv-hero-bottom">
            <BotanicalSprig className="inv-hero-sprig" />
            <p className="inv-hero-subtitle">
              ont l’immense joie de vous convier à célébrer leur amour, leurs racines et le début de
              leur vie à deux.
            </p>
            <div className="inv-hero-cta-row">
              <a className="inv-btn-champagne" href="#maries">
                <span>Découvrir l’invitation</span>
                <ArrowDown size={15} />
              </a>
              <button type="button" className="inv-btn-glass" onClick={watchFilm}>
                <Film size={14} />
                <span>Voir le film</span>
              </button>
            </div>
          </div>

          <div className="inv-hero-footer">
            <span>{EVENT.shortDate} · {EVENT.city.toUpperCase()}</span>
            <span className="inv-hero-scroll-cue">
              <i />
              FAIRE DÉFILER
            </span>
            <span>PRISCY &amp; JUX · POUR TOUJOURS</span>
          </div>
        </section>

        {/* SECTION 2 — PRÉSENTATION DES MARIÉS */}
        <section className="inv-couple-section" id="maries">
          <div className="inv-container">
            <div className="inv-section-head inv-reveal">
              <span className="inv-kicker">01 — LES MARIÉS</span>
              <span className="inv-script">L’alliance de deux cœurs</span>
              <h2>
                Deux personnalités, <em>une même lumière.</em>
              </h2>
              <p className="inv-head-note">
                Entourés de leurs familles, Priscy &amp; Jux unissent leurs histoires dans le respect
                des traditions et la grâce d’aujourd’hui.
              </p>
            </div>

            <div className="inv-couple-stage">
              {/* Portrait de Priscy */}
              <article className="inv-person-card is-bride inv-reveal">
                <div className="inv-person-frame" data-parallax="0.06">
                  <img
                    src={COUPLE_PHOTOS[4].src}
                    alt={COUPLE_PHOTOS[4].alt}
                    style={{ objectPosition: COUPLE_PHOTOS[4].focalPoint }}
                  />
                  <span className="inv-frame-badge">LA MARIÉE</span>
                </div>
                <div className="inv-person-info">
                  <span className="inv-person-role">ÉLÉGANCE &amp; DOUCEUR</span>
                  <h3>Priscy</h3>
                  <p>
                    Sourire radieux, sensibilité profonde et grâce naturelle. Elle incarne la
                    chaleur, la bienveillance et la beauté rayonnante de cette union.
                  </p>
                </div>
              </article>

              {/* Médaillon central */}
              <div className="inv-union-crest inv-reveal" aria-hidden="true">
                <div className="inv-crest-ring">
                  <span className="inv-crest-top">UNION TRADITIONNELLE</span>
                  <strong>
                    P <em>&amp;</em> J
                  </strong>
                  <BotanicalSprig className="inv-crest-sprig" />
                  <span className="inv-crest-bottom">DEUX FAMILLES UNIES</span>
                </div>
              </div>

              {/* Portrait de Jux */}
              <article className="inv-person-card is-groom inv-reveal">
                <div className="inv-person-frame" data-parallax="-0.06">
                  <img
                    src={COUPLE_PHOTOS[2].src}
                    alt={COUPLE_PHOTOS[2].alt}
                    style={{ objectPosition: '36% 18%' }}
                  />
                  <span className="inv-frame-badge">LE MARIÉ</span>
                </div>
                <div className="inv-person-info">
                  <span className="inv-person-role">FORCE &amp; DÉVOUEMENT</span>
                  <h3>Jux</h3>
                  <p>
                    Charisme posé, cœur fidèle et présence rassurante. Il porte cette journée avec
                    fierté, tendresse et un profond respect pour leurs deux familles.
                  </p>
                </div>
              </article>
            </div>
          </div>
        </section>

        <VineDivider phase={0} />

        {/* SECTION 3 — HISTOIRE DU COUPLE */}
        <section className="inv-story-section" id="histoire">
          <BotanicalCorner className="inv-corner-decor is-tl" />
          <BotanicalCorner className="inv-corner-decor is-br" />

          <div className="inv-container inv-story-grid">
            <div className="inv-story-visuals inv-reveal">
              <div className="inv-story-photo-main">
                <img
                  src={COUPLE_PHOTOS[0].src}
                  alt={COUPLE_PHOTOS[0].alt}
                  style={{ objectPosition: COUPLE_PHOTOS[0].focalPoint }}
                />
                <div className="inv-story-caption-glass">
                  <span>NOTRE PROMESSE</span>
                  <strong>« Ensemble, aujourd’hui et pour toujours. »</strong>
                </div>
              </div>

              <div className="inv-story-photo-inset" data-parallax="0.11">
                <img
                  src={COUPLE_PHOTOS[3].src}
                  alt={COUPLE_PHOTOS[3].alt}
                  style={{ objectPosition: COUPLE_PHOTOS[3].focalPoint }}
                />
              </div>
            </div>

            <div className="inv-story-editorial inv-reveal">
              <span className="inv-kicker">02 — NOTRE HISTOIRE</span>
              <span className="inv-script">Ce qui nous a réunis</span>
              <h2>
                Deux chemins.<br />
                <em>Une même</em> destinée.
              </h2>

              <div className="inv-chapters">
                {STORY_CHAPTERS.map((chapter) => (
                  <article className="inv-chapter" key={chapter.number}>
                    <div className="inv-chapter-num">{chapter.number}</div>
                    <div className="inv-chapter-body">
                      <span>{chapter.era}</span>
                      <h3>{chapter.title}</h3>
                      <p>{chapter.text}</p>
                    </div>
                  </article>
                ))}
              </div>

              <div className="inv-story-signoff">
                <span className="inv-signature">Priscy &amp; Jux</span>
                <small>Avec gratitude envers nos parents, nos aînés et nos proches</small>
              </div>
            </div>
          </div>
        </section>

        {/* LE FILM — séquence plein écran dédiée à la vidéo du couple */}
        <FilmSection ref={filmRef} />

        {/* SECTION 4 — GALERIE PHOTOGRAPHIQUE IMMERSIVE */}
        <section className="inv-gallery-section" id="galerie">
          <div className="inv-container">
            <div className="inv-gallery-header inv-reveal">
              <div>
                <span className="inv-kicker">03 — GALERIE ÉDITORIALE</span>
                <span className="inv-script">Instants précieux</span>
                <h2>
                  La beauté des <em>souvenirs.</em>
                </h2>
              </div>
              <p>
                Touchez chaque portrait pour l’explorer en plein écran et plonger dans l’univers
                champagne, caramel et chocolat de notre célébration.
              </p>
            </div>

            <div className="inv-bento-gallery">
              {COUPLE_PHOTOS.map((photo, index) => (
                <button
                  type="button"
                  key={photo.id}
                  className={`inv-gallery-tile tile-${index} inv-reveal`}
                  onClick={() => setLightboxIndex(index)}
                  aria-label={`Ouvrir la photo ${photo.title} en plein écran`}
                >
                  <img
                    src={photo.src}
                    alt={photo.alt}
                    style={{ objectPosition: photo.focalPoint }}
                    loading="lazy"
                  />
                  <div className="inv-tile-veil" aria-hidden="true" />
                  <div className="inv-tile-meta">
                    <span className="inv-tile-num">0{index + 1}</span>
                    <div className="inv-tile-text">
                      <small>{photo.tag}</small>
                      <strong>{photo.title}</strong>
                    </div>
                    <span className="inv-tile-expand" aria-hidden="true">
                      <Expand size={14} />
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </section>

        <VineDivider phase={1.4} />

        {/* SECTION 5 — CÉRÉMONIE & PROGRAMME DE LA DOT */}
        <section className="inv-ceremony-section" id="ceremonie">
          <div className="inv-container">
            <div className="inv-section-head inv-reveal">
              <span className="inv-kicker">04 — LA CÉRÉMONIE TRADITIONNELLE</span>
              <span className="inv-script">Le programme de la dot</span>
              <h2>
                Un jour placé sous le signe <em>de la tradition.</em>
              </h2>
              <p className="inv-head-note">
                Rendez-vous le {EVENT.dateLabel.toLowerCase()} à {EVENT.city}, pour une journée d’honneur,
                de bénédictions et de joie.
              </p>
            </div>

            {/* Ruban architectural unifié (Date / Lieu / Familles) */}
            <div className="inv-info-ribbon inv-reveal">
              <article className="inv-info-cell">
                <div className="inv-info-icon">
                  <CalendarDays size={19} />
                </div>
                <span className="inv-info-label">LA DATE</span>
                <strong>{EVENT.dateLabel}</strong>
                <p>
                  Accueil des familles dès {EVENT.welcome} · Cérémonie à {EVENT.start}
                </p>
                <a className="inv-info-link" href={EVENT.calendarLink} target="_blank" rel="noreferrer">
                  <CalendarDays size={14} />
                  <span>Ajouter à mon agenda</span>
                </a>
              </article>

              <article className="inv-info-cell">
                <div className="inv-info-icon">
                  <MapPin size={19} />
                </div>
                <span className="inv-info-label">LE LIEU</span>
                <strong>{EVENT.venue}</strong>
                <p>{EVENT.address}</p>
                <a className="inv-info-link" href={EVENT.mapsLink} target="_blank" rel="noreferrer">
                  <MapPin size={14} />
                  <span>Ouvrir dans Google Maps</span>
                </a>
              </article>

              <article className="inv-info-cell">
                <div className="inv-info-icon">
                  <Users size={19} />
                </div>
                <span className="inv-info-label">LES FAMILLES</span>
                <strong>Unies pour célébrer</strong>
                <p>Une journée d’honneur, de transmission culturelle, de bénédictions et de joie.</p>
              </article>
            </div>

            {/* Carte du lieu */}
            <figure className="inv-venue-map inv-reveal">
              <iframe
                title={`Plan d’accès — ${EVENT.venue}, ${EVENT.city}`}
                src={EVENT.mapsEmbed}
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                allowFullScreen
              />
              <figcaption>
                <MapPin size={15} />
                <span>
                  <strong>{EVENT.venue}</strong>
                  {EVENT.address}
                </span>
                <a href={EVENT.mapsLink} target="_blank" rel="noreferrer">
                  Itinéraire
                  <ArrowUpRight size={14} />
                </a>
              </figcaption>
            </figure>

            {/* Programme interactif de la dot */}
            <div className="inv-schedule-wrap inv-reveal">
              {/* Gutter where the 3D satin ribbon runs beside the programme */}
              <div
                className="inv-ribbon-track"
                aria-hidden="true"
                ref={(el) => {
                  tracks.ribbon.current = el
                }}
              />
              <div className="inv-schedule-intro">
                <span>DÉROULÉ DE LA JOURNÉE</span>
                <p>Sélectionnez une étape pour découvrir l’esprit de chaque temps fort.</p>
              </div>

              <div className="inv-accordion">
                {CEREMONY_SCHEDULE.map((step, index) => {
                  const isOpen = activeStep === index
                  return (
                    <article
                      key={step.number}
                      className={`inv-step-row ${isOpen ? 'is-open' : ''}`}
                    >
                      <button
                        type="button"
                        className="inv-step-trigger"
                        onClick={() => setActiveStep(isOpen ? -1 : index)}
                        aria-expanded={isOpen}
                      >
                        <span className="inv-step-num">{step.number}</span>
                        <span className="inv-step-time">{step.time}</span>
                        <span className="inv-step-heading">
                          <strong>{step.title}</strong>
                          <em>{step.subtitle}</em>
                        </span>
                        <span className="inv-step-chevron" aria-hidden="true">
                          <ChevronDown size={18} />
                        </span>
                      </button>

                      <div className="inv-step-panel">
                        <div className="inv-step-panel-inner">
                          <p>{step.description}</p>
                          <div className="inv-step-ritual">
                            <Sparkles size={13} />
                            <span>{step.ritualNote}</span>
                          </div>
                        </div>
                      </div>
                    </article>
                  )
                })}
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 6 — DRESS CODE INTERACTIF */}
        <section
          className="inv-dress-section"
          id="dress-code"
          style={
            {
              '--active-swatch': selectedSwatch.hex,
              '--active-swatch-accent': selectedSwatch.accentHex,
            } as React.CSSProperties
          }
        >
          <div className="inv-dress-ambient" aria-hidden="true" />

          <div className="inv-container inv-dress-grid">
            <div className="inv-dress-visual inv-reveal">
              <div className="inv-dress-photo-frame">
                <img
                  src={COUPLE_PHOTOS[2].src}
                  alt="Tenues ivoire, caramel et chocolat de Priscy et Jux"
                  style={{ objectPosition: '50% 22%' }}
                />
                <div className="inv-dress-floating-chip">
                  <span
                    className="inv-chip-dot"
                    style={{ backgroundColor: selectedSwatch.hex }}
                  />
                  <div>
                    <small>NUANCE SÉLECTIONNÉE</small>
                    <strong>{selectedSwatch.name}</strong>
                  </div>
                </div>
              </div>
            </div>

            <div className="inv-dress-content inv-reveal">
              <span className="inv-kicker">05 — L’ÉLÉGANCE DU JOUR</span>
              <span className="inv-script">La tenue des invités</span>
              <h2>
                Dress code<br />
                <em>Guipure blanche &amp; rouge.</em>
              </h2>
              <p className="inv-dress-lead">
                Toutes et tous en guipure blanche ; les femmes y ajoutent un gèlè rouge, les hommes
                une fila rouge.
              </p>

              {/* Les vraies pièces portées par les invités ; toucher une photo la sélectionne */}
              <div className="inv-outfit-gallery">
                                <div className="inv-outfit-grid">
                  {DRESS_SWATCHES.map((swatch) => {
                    const active = swatch.id === selectedSwatch.id
                    return (
                      <button
                        type="button"
                        key={swatch.id}
                        className={`inv-outfit ${active ? 'is-active' : ''}`}
                        onClick={() => setSelectedSwatchId(swatch.id)}
                        aria-pressed={active}
                        aria-label={`${swatch.name} — ${swatch.audience}`}
                      >
                        <span className="inv-outfit-photo">
                          <img
                            src={swatch.photo}
                            alt={swatch.photoAlt}
                            loading="lazy"
                            decoding="async"
                            style={{ objectPosition: swatch.photoFocus }}
                          />
                        </span>
                        <span className="inv-outfit-tag">{swatch.audience}</span>
                        <strong>{swatch.name}</strong>
                      </button>
                    )
                  })}
                </div>
              </div>

            </div>
          </div>
        </section>

        {/* SECTION 7 — ESPACE CADEAUX & CONTRIBUTIONS */}
        <section className="inv-gift-section" id="cadeaux">
          <div className="inv-container">
            <div className="inv-gift-sanctuary inv-reveal">
              <BotanicalCorner className="inv-corner-decor is-tl" />
              <BotanicalCorner className="inv-corner-decor is-br" />

              <div className="inv-gift-medallion" aria-hidden="true">
                <Gift size={26} />
              </div>

              <span className="inv-kicker">06 — UNE ATTENTION QUI NOUS TOUCHE</span>
              <span className="inv-script">Votre présence est notre plus beau présent</span>
              <h2>
                Un geste, <em>un souvenir.</em>
              </h2>
              <p className="inv-gift-intro">
                Votre affection, vos prières et votre présence à nos côtés comptent par-dessus tout.
                Pour celles et ceux qui souhaitent accompagner Priscy &amp; Jux d’une attention,
                voici les espaces prévus pour la célébration.
              </p>

              <div className="inv-gift-grid">
                {GIFT_OPTIONS.map((option) => (
                  <button
                    type="button"
                    key={option.id}
                    className="inv-gift-option"
                    onClick={() => openGiftModal(option.id)}
                  >
                    <span className="inv-gift-sub">{option.subtitle}</span>
                    <h3>{option.title}</h3>
                    <p>{option.description}</p>
                    <span className="inv-gift-link">
                      {option.suggestion}
                      <ArrowUpRight size={14} />
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>

        <VineDivider phase={2.6} />

        {/* SECTION 8 — CONFIRMATION DE PRÉSENCE (RSVP) */}
        <section className="inv-rsvp-section" id="rsvp">
          <div className="inv-container inv-rsvp-grid">
            <div className="inv-rsvp-editorial inv-reveal">
              <span className="inv-kicker">07 — CONFIRMATION DE PRÉSENCE</span>
              <span className="inv-script">Nous avons hâte de vous accueillir</span>
              <h2>
                Serez-vous à nos côtés<br />
                pour <em>ce moment ?</em>
              </h2>
              <p>
                Votre réponse nous permettra de préparer avec soin votre accueil et celui de vos
                proches pour cette journée inoubliable.
              </p>

              <div className="inv-rsvp-monogram">
                <span>Priscy</span>
                <Heart size={16} fill="currentColor" />
                <span>Jux</span>
              </div>
            </div>

            <div className="inv-rsvp-panel inv-reveal">
              {rsvpSent ? (
                <div className="inv-rsvp-pass">
                  {/* The guest's wax seal is stamped here in 3D; the check is the flat fallback */}
                  <div
                    className="inv-pass-seal"
                    ref={(el) => {
                      tracks.seal.current = el
                    }}
                  >
                    <div className="inv-pass-check">
                      <Check size={24} />
                    </div>
                  </div>
                  <span className="inv-pass-kicker">RÉPONSE CONFIRMÉE</span>
                  <h3>Merci, {guestName}</h3>
                  <p>
                    {rsvp === 'yes'
                      ? `Nous sommes ravis de vous compter parmi nous (${guestCount}). Votre présence illuminera cette célébration.`
                      : 'Merci de nous avoir prévenus. Vos pensées et votre affection nous accompagnent en ce beau jour.'}
                  </p>
                  {guestMessage.trim() && (
                    <blockquote className="inv-pass-quote">« {guestMessage.trim()} »</blockquote>
                  )}
                  <button
                    type="button"
                    className="inv-btn-outline-warm"
                    onClick={() => setRsvpSent(false)}
                  >
                    Modifier ma réponse
                  </button>
                </div>
              ) : (
                <form className="inv-rsvp-form" onSubmit={submitRsvp}>
                  <div className="inv-field">
                    <label htmlFor="guest-name">Votre nom complet</label>
                    <input
                      id="guest-name"
                      type="text"
                      value={guestName}
                      onChange={(e) => setGuestName(e.target.value)}
                      placeholder="Ex. Aminata & Marc Koné"
                      required
                    />
                  </div>

                  <div className="inv-field">
                    <span className="inv-field-label">Votre réponse</span>
                    <div className="inv-choice-grid">
                      <button
                        type="button"
                        className={`inv-choice-btn ${rsvp === 'yes' ? 'is-selected' : ''}`}
                        onClick={() => setRsvp('yes')}
                      >
                        <Heart size={14} />
                        <span>Je serai présent(e)</span>
                      </button>
                      <button
                        type="button"
                        className={`inv-choice-btn ${rsvp === 'no' ? 'is-selected' : ''}`}
                        onClick={() => setRsvp('no')}
                      >
                        <X size={14} />
                        <span>Je ne pourrai pas venir</span>
                      </button>
                    </div>
                  </div>

                  {rsvp === 'yes' && (
                    <div className="inv-field inv-field-animate">
                      <span className="inv-field-label">Nombre de convives</span>
                      <div className="inv-count-pills">
                        {['1 personne', '2 personnes', 'En famille'].map((label) => (
                          <button
                            type="button"
                            key={label}
                            className={`inv-count-pill ${guestCount === label ? 'is-selected' : ''}`}
                            onClick={() => setGuestCount(label)}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="inv-field">
                    <label htmlFor="guest-note">Un mot doux pour les mariés (facultatif)</label>
                    <textarea
                      id="guest-note"
                      rows={3}
                      value={guestMessage}
                      onChange={(e) => setGuestMessage(e.target.value)}
                      placeholder="Vos vœux de bonheur, une bénédiction…"
                    />
                  </div>

                  <button
                    type="submit"
                    className="inv-submit-btn"
                    disabled={!rsvp || !guestName.trim()}
                  >
                    <span>Confirmer ma réponse</span>
                    <ArrowUpRight size={16} />
                  </button>

                  <small className="inv-form-disclaimer">
                    Vous pourrez modifier votre réponse à tout moment depuis cette invitation.
                  </small>
                </form>
              )}
            </div>
          </div>
        </section>

        {/* SECTION 9 — MESSAGE DE CLÔTURE */}
        <section
          className="inv-closing-section"
          id="cloture"
          ref={(el) => {
            tracks.closing.current = el
          }}
        >
          <div className="inv-closing-bg" aria-hidden="true">
            <img
              src={COUPLE_PHOTOS[3].src}
              alt=""
              style={{ objectPosition: '50% 20%' }}
            />
            <div className="inv-closing-veil" />
          </div>

          <div className="inv-container inv-closing-content inv-reveal">
            <span className="inv-kicker">08 — MERCI DU FOND DU CŒUR</span>
            <BotanicalSprig className="inv-closing-sprig" />
            <h2>
              Hâte de célébrer <em>avec vous.</em>
            </h2>
            <p>
              Chaque sourire, chaque prière et chaque pas de danse partagé à nos côtés restera gravé
              dans l’histoire de nos deux familles. Merci de faire partie de ce chapitre précieux.
            </p>
            <span className="inv-closing-signature">Priscy &amp; Jux</span>

            <div className="inv-closing-actions">
              <button type="button" className="inv-btn-glass" onClick={replayEnvelope}>
                <MailOpen size={14} />
                <span>Revoir l’ouverture</span>
              </button>
              <a className="inv-btn-champagne" href="#top">
                <span>Remonter en haut</span>
                <ArrowUp size={15} />
              </a>
            </div>
          </div>
        </section>
      </main>

      <footer className="inv-footer">
        <a className="inv-wordmark inv-monogram" href="#top" aria-label="Priscy & Jux — retour en haut">
          P<em>&amp;</em>J
        </a>
        <p>Avec tout notre amour, et la bénédiction de nos deux familles.</p>
        <span>PRISCY &amp; JUX · UNION TRADITIONNELLE</span>
      </footer>

      {/* LIGHTBOX PLEIN ÉCRAN */}
      <LightboxModal
        photos={COUPLE_PHOTOS}
        activeIndex={lightboxIndex}
        onClose={() => setLightboxIndex(null)}
        onChangeIndex={setLightboxIndex}
      />

      {/* MODALE CADEAUX & CONTRIBUTIONS */}
      {giftModalOptionId && (
        <div
          className="inv-modal-backdrop"
          role="presentation"
          onClick={() => setGiftModalOptionId(null)}
        >
          <div
            className="inv-gift-modal"
            role="dialog"
            aria-modal="true"
            aria-label={activeGiftOption.title}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className="inv-modal-close"
              onClick={() => setGiftModalOptionId(null)}
              aria-label="Fermer la fenêtre cadeaux"
            >
              <X size={18} />
            </button>

            <div className="inv-modal-icon">
              <Gift size={22} />
            </div>
            <span className="inv-script">{activeGiftOption.subtitle}</span>
            <h3>{activeGiftOption.title}</h3>
            <p>{activeGiftOption.description}</p>

            <div className="inv-modal-tabs">
              {GIFT_OPTIONS.map((opt) => (
                <button
                  type="button"
                  key={opt.id}
                  className={opt.id === activeGiftOption.id ? 'is-active' : ''}
                  onClick={() => {
                    setGiftThankYou(false)
                    setGiftModalOptionId(opt.id)
                  }}
                >
                  {opt.title.split(' ')[0]}
                </button>
              ))}
            </div>

            {giftThankYou ? (
              <div className="inv-modal-confirmed">
                <Check size={16} />
                <span>
                  Merci pour votre délicate attention ! Les coordonnées (Mobile Money, virement ou
                  liste) vous seront communiquées par la famille.
                </span>
              </div>
            ) : (
              <button
                type="button"
                className="inv-submit-btn"
                onClick={() => setGiftThankYou(true)}
              >
                <span>Découvrir les modalités</span>
                <ArrowUpRight size={15} />
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
