import { useEffect, useRef, useState } from 'react'
import { Sparkles } from 'lucide-react'
import { BotanicalSprig } from './BotanicalMotif'

type EnvelopePhase = 'sealed' | 'unsealing' | 'rising' | 'exiting' | 'done'

interface EnvelopeIntroProps {
  isOpen: boolean
  onComplete: () => void
  onStartOpen: () => void
}

export function EnvelopeIntro({ isOpen, onComplete, onStartOpen }: EnvelopeIntroProps) {
  const [phase, setPhase] = useState<EnvelopePhase>(isOpen ? 'done' : 'sealed')
  const timersRef = useRef<number[]>([])

  useEffect(() => {
    if (!isOpen) {
      timersRef.current.forEach((id) => window.clearTimeout(id))
      timersRef.current = []
      setPhase('sealed')
    }
  }, [isOpen])

  useEffect(() => {
    return () => {
      timersRef.current.forEach((id) => window.clearTimeout(id))
    }
  }, [])

  const triggerOpen = () => {
    if (phase !== 'sealed') return

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    onStartOpen()

    if (prefersReduced) {
      setPhase('done')
      onComplete()
      return
    }

    setPhase('unsealing')
    const t1 = window.setTimeout(() => setPhase('rising'), 420)
    const t2 = window.setTimeout(() => setPhase('exiting'), 1320)
    const t3 = window.setTimeout(() => {
      setPhase('done')
      onComplete()
    }, 2050)
    timersRef.current = [t1, t2, t3]
  }

  if (phase === 'done') return null

  return (
    <div
      className={`env-stage is-${phase}`}
      role="dialog"
      aria-modal="true"
      aria-label="Ouverture de l'invitation de Priscy et Jux"
    >
      <div className="env-backdrop-photo" aria-hidden="true" />
      <div className="env-backdrop-veil" aria-hidden="true" />
      <div className="env-orbit-ring ring-a" aria-hidden="true" />
      <div className="env-orbit-ring ring-b" aria-hidden="true" />

      <div className="env-motes" aria-hidden="true">
        <span />
        <span />
        <span />
        <span />
        <span />
        <span />
      </div>

      <div className="env-inner">
        <div className="env-header">
          <span className="env-eyebrow">
            <Sparkles size={12} /> INVITATION PRIVÉE · UNION TRADITIONNELLE
          </span>
          <h2 className="env-names">
            Priscy <em>&amp;</em> Jux
          </h2>
          <p className="env-lead">Deux familles ont l’honneur de vous convier</p>
        </div>

        <button
          type="button"
          className="env-envelope-btn"
          onClick={triggerOpen}
          aria-label="Briser le sceau et ouvrir l'enveloppe d'invitation"
        >
          <span className="env-shadow" aria-hidden="true" />
          <span className="env-body">
            <span className="env-back" />

            <span className="env-card">
              <span className="env-card-frame">
                <span className="env-card-kicker">FAIRE-PART DE DOT</span>
                <strong className="env-card-monogram">
                  P <em>&amp;</em> J
                </strong>
                <BotanicalSprig className="env-card-sprig" />
                <span className="env-card-sub">Avec tout notre amour</span>
              </span>
            </span>

            <span className="env-pocket-left" />
            <span className="env-pocket-right" />
            <span className="env-pocket-bottom" />

            <span className="env-flap-wrap">
              <span className="env-flap" />
            </span>

            <span className="env-seal" aria-hidden="true">
              <span className="env-seal-ripple" />
              <span className="env-seal-ring">
                <span className="env-seal-initials">P·J</span>
              </span>
            </span>
          </span>
        </button>

        <div className="env-footer-cue">
          <button type="button" className="env-cta-pill" onClick={triggerOpen}>
            <span>Toucher le sceau pour ouvrir l’invitation</span>
          </button>
        </div>
      </div>
    </div>
  )
}
