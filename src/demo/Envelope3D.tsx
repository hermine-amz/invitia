import { useEffect, useRef, useState } from 'react'
import { Sparkles } from 'lucide-react'
import { director, resetEnvelope, tracks } from './director'
import { gsap, useGSAP } from './gsap'
import { music } from './music'

type Phase = 'sealed' | 'opening' | 'done'

interface Envelope3DProps {
  /** The 3D stage has rendered and fonts are in. */
  ready: boolean
  isOpen: boolean
  onStartOpen: () => void
  onComplete: () => void
}

const HOLD_SECONDS = 0.9

/**
 * DOM half of the 3D envelope. The envelope itself is drawn by EnvelopeScene into the
 * shared canvas; this component owns the interaction (press and hold the wax seal — or
 * Enter/Space for keyboard users), the names above it, and the GSAP timeline that directs
 * every 3D value: warm → crack → flap → card → push → fade.
 */
export function Envelope3D({ ready, isOpen, onStartOpen, onComplete }: Envelope3DProps) {
  const [phase, setPhase] = useState<Phase>(isOpen ? 'done' : 'sealed')
  const [hint, setHint] = useState(false)
  const bgRef = useRef<HTMLDivElement>(null)
  const headerRef = useRef<HTMLDivElement>(null)
  const footerRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const ringRef = useRef<SVGCircleElement>(null)
  const holdTween = useRef<gsap.core.Tween | null>(null)
  const pressStart = useRef(0)
  const timeline = useRef<gsap.core.Timeline | null>(null)

  useEffect(() => {
    if (!isOpen) {
      timeline.current?.kill()
      resetEnvelope()
      setPhase('sealed')
    }
  }, [isOpen])

  // Measure the free band between the names and the hint, so the 3D envelope fits in it.
  useEffect(() => {
    if (phase === 'done') return
    const measure = () => {
      const head = headerRef.current?.getBoundingClientRect()
      const foot = footerRef.current?.getBoundingClientRect()
      if (!head || !foot) return
      director.envelope.band = { top: head.bottom + 16, bottom: foot.top - 16 }
    }
    measure()
    window.addEventListener('resize', measure)
    document.fonts?.ready.then(measure)
    return () => window.removeEventListener('resize', measure)
  }, [phase])

  // Keep the hit area glued to the seal as the envelope floats.
  useEffect(() => {
    if (phase === 'done') return
    const follow = () => {
      const btn = buttonRef.current
      const { x, y, r } = director.envelope.seal
      if (!btn || r <= 0) return
      const size = Math.max(88, r * 2)
      btn.style.width = `${size}px`
      btn.style.height = `${size}px`
      btn.style.transform = `translate3d(${x - size / 2}px, ${y - size / 2}px, 0)`
    }
    gsap.ticker.add(follow)
    return () => gsap.ticker.remove(follow)
  }, [phase])

  useGSAP(
    () => {
      if (phase !== 'sealed' || !headerRef.current || !footerRef.current) return
      gsap.set([headerRef.current, footerRef.current], { autoAlpha: 1, y: 0 })
      gsap.fromTo(
        Array.from(headerRef.current.children),
        { autoAlpha: 0, y: 16 },
        { autoAlpha: 1, y: 0, duration: 1.1, ease: 'luxury', stagger: 0.12, delay: 0.2 },
      )
      gsap.fromTo(footerRef.current, { autoAlpha: 0 }, { autoAlpha: 1, duration: 1, delay: 0.9 })
      if (bgRef.current) gsap.set(bgRef.current, { opacity: 1 })
    },
    { dependencies: [phase] },
  )

  const setRing = (p: number) => {
    if (ringRef.current) ringRef.current.style.strokeDashoffset = String(1 - p)
  }

  const open = () => {
    if (phase !== 'sealed') return
    holdTween.current?.kill()
    setPhase('opening')
    onStartOpen()

    // Land the card exactly on the hero's portrait frame.
    const stage = tracks.heroStage.current?.getBoundingClientRect()
    director.envelope.target = stage
      ? { cx: stage.left + stage.width / 2, cy: stage.top + stage.height / 2, h: stage.height }
      : { cx: window.innerWidth / 2, cy: window.innerHeight / 2, h: window.innerHeight }

    const e = director.envelope
    timeline.current = gsap
      .timeline({
        onComplete: () => {
          setPhase('done')
          onComplete()
        },
      })
      .to(e, { warm: 1, duration: 0.12 }, 0)
      .add(() => setRing(0), 0)
      .to(e, { crack: 1, duration: 1.15, ease: 'power1.in' }, 0.08)
      .to(e, { warm: 0, duration: 0.7, ease: 'sine.out' }, 0.25)
      .to(e, { flap: 1, duration: 1, ease: 'power2.inOut' }, 0.5)
      .to(e, { card: 1, duration: 1.05, ease: 'power2.inOut' }, 1.2)
      .to([headerRef.current, footerRef.current], { autoAlpha: 0, y: -18, duration: 0.6, ease: 'power2.in' }, 1.1)
      .to(e, { push: 1, duration: 1.4, ease: 'none' }, 2.05)
      .to(bgRef.current, { opacity: 0, duration: 0.9, ease: 'sine.inOut' }, 2.6)
      .to(e, { fade: 1, duration: 0.75, ease: 'sine.in' }, 3.2)
  }

  const onPointerDown = (event: React.PointerEvent) => {
    if (!ready || phase !== 'sealed') return
    event.preventDefault()
    // Unlock audio inside the touch itself (required on iPhone); it stays silent until opening.
    music.prime()
    pressStart.current = performance.now()
    setHint(false)
    holdTween.current?.kill()
    holdTween.current = gsap.to(director.envelope, {
      warm: 1,
      duration: HOLD_SECONDS * (1 - director.envelope.warm),
      ease: 'power1.in',
      onUpdate: () => setRing(director.envelope.warm),
      onComplete: open,
    })
  }

  const release = () => {
    if (phase !== 'sealed' || !holdTween.current) return
    holdTween.current.kill()
    holdTween.current = null
    music.release()
    if (performance.now() - pressStart.current < 220) setHint(true)
    gsap.to(director.envelope, {
      warm: 0,
      duration: 0.45,
      ease: 'sine.out',
      onUpdate: () => setRing(director.envelope.warm),
    })
  }

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (!ready) return
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      open()
    }
  }

  if (phase === 'done') return null

  return (
    <>
      <div ref={bgRef} className="env3d-bg" aria-hidden="true">
        <div className="env3d-glow" />
      </div>
      <div ref={tracks.envelope as React.RefObject<HTMLDivElement>} className="env3d-track" aria-hidden="true" />

      <div
        className={`env3d-layer is-${phase}`}
        role="dialog"
        aria-modal="true"
        aria-label="Ouverture de l'invitation de Priscy et Jux"
      >
        <header ref={headerRef} className="env3d-header">
          <span className="env3d-eyebrow">
            <Sparkles size={12} /> INVITATION PRIVÉE · UNION TRADITIONNELLE
          </span>
          <h2 className="env3d-names">
            Priscy <em>&amp;</em> Jux
          </h2>
          <p className="env3d-lead">Deux familles ont l’honneur de vous convier</p>
        </header>

        <button
          ref={buttonRef}
          type="button"
          className={`env3d-seal-hit ${ready ? 'is-ready' : ''}`}
          onPointerDown={onPointerDown}
          onPointerUp={release}
          onPointerLeave={release}
          onPointerCancel={release}
          onKeyDown={onKeyDown}
          onContextMenu={(e) => e.preventDefault()}
          // Not `disabled`: iOS swallows the finger-lift on a disabled button, and that lift
          // is the gesture that lets the music start. Handlers ignore input when not sealed.
          aria-disabled={!ready || phase !== 'sealed'}
          aria-label="Maintenir le sceau de cire pour ouvrir l'enveloppe (ou appuyer sur Entrée)"
        >
          <svg viewBox="0 0 100 100" aria-hidden="true">
            <circle className="env3d-ring-track" cx="50" cy="50" r="47" pathLength={1} />
            <circle ref={ringRef} className="env3d-ring" cx="50" cy="50" r="47" pathLength={1} />
          </svg>
        </button>

        <div ref={footerRef} className="env3d-footer">
          <p className={`env3d-hint ${hint ? 'is-nudge' : ''}`} aria-live="polite">
            {!ready
              ? 'Préparation de votre invitation…'
              : hint
                ? 'Gardez le doigt sur le sceau quelques instants'
                : 'Maintenez le sceau de cire pour ouvrir'}
          </p>
        </div>
      </div>
    </>
  )
}
