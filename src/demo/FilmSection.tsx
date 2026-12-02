import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react'
import { Pause, Play, RotateCcw, Volume2, VolumeX } from 'lucide-react'
import {
  CinematicVideo,
  getPlaybackPolicy,
  type CinematicVideoHandle,
  type VideoState,
} from './CinematicVideo'
import { COUPLE_VIDEO, COUPLE_VIDEO_POSTER, FILM_CAPTIONS } from './data'
import { ScrollTrigger, gsap, useGSAP } from './gsap'
import { music } from './music'

/** Media query that always matches: the full choreography runs for every guest. */
const ALWAYS = '(min-width: 0px)'

export interface FilmSectionHandle {
  /** Scroll to the film and play it from the start (user gesture, so sound may follow). */
  playFromStart: () => void
}

export const FilmSection = forwardRef<FilmSectionHandle>(function FilmSection(_props, ref) {
  const sectionRef = useRef<HTMLElement>(null)
  const videoRef = useRef<CinematicVideoHandle>(null)
  const [active, setActive] = useState(false)
  const [videoState, setVideoState] = useState<VideoState>('idle')
  const [muted, setMuted] = useState(true)
  const [captionIndex, setCaptionIndex] = useState(-1)

  useImperativeHandle(ref, () => ({
    playFromStart: () => {
      videoRef.current?.restart()
      setActive(true)
      sectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    },
  }))

  useGSAP(
    () => {
      // Start downloading well before the section arrives.
      ScrollTrigger.create({
        trigger: sectionRef.current,
        start: 'top 250%',
        once: true,
        onEnter: () => setActive(true),
      })

      const mm = gsap.matchMedia()
      mm.add(ALWAYS, () => {
        // Cinematic letterbox bars close in as the section takes the screen.
        gsap.fromTo(
          '.inv-film-bar',
          { scaleY: 0 },
          {
            scaleY: 1,
            ease: 'none',
            scrollTrigger: {
              trigger: sectionRef.current,
              start: 'top 70%',
              end: 'top top',
              scrub: 0.6,
            },
          },
        )

        gsap.fromTo(
          '.inv-film-frame',
          { clipPath: 'inset(14% 10% 14% 10% round 28px)', scale: 1.04 },
          {
            clipPath: 'inset(0% 0% 0% 0% round 0px)',
            scale: 1,
            ease: 'none',
            scrollTrigger: {
              trigger: sectionRef.current,
              start: 'top 85%',
              end: 'top 15%',
              scrub: 0.8,
            },
          },
        )

        gsap.fromTo(
          '.inv-film-editorial > *',
          { y: 28, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: 1.1,
            ease: 'luxury',
            stagger: 0.09,
            scrollTrigger: { trigger: '.inv-film-editorial', start: 'top 78%' },
          },
        )
      })

      return () => mm.revert()
    },
    { scope: sectionRef },
  )

  // The background music stops whenever the dance film is heard, and returns afterwards
  // (film muted again, paused, scrolled away or finished).
  useEffect(() => {
    music.setFilmSound(videoState === 'playing' && !muted)
  }, [videoState, muted])
  useEffect(() => () => music.setFilmSound(false), [])

  const handleTime = (time: number) => {
    const next = FILM_CAPTIONS.findIndex((c) => time >= c.from && time < c.to)
    setCaptionIndex((prev) => (prev === next ? prev : next))
  }

  const togglePlay = () => {
    if (videoState === 'playing') videoRef.current?.pause()
    else videoRef.current?.play()
  }

  const toggleSound = () => {
    const next = !muted
    setMuted(next)
    videoRef.current?.setMuted(next)
    // Turning the sound on is an explicit wish to watch.
    if (!next && videoState !== 'playing') videoRef.current?.play()
  }

  const ended = videoState === 'ended'
  const needsBigPlay =
    ended ||
    videoState === 'blocked' ||
    (videoState === 'idle' && !getPlaybackPolicy().autoplayAllowed)
  const showToggle = videoState === 'playing' || videoState === 'paused'

  return (
    <section className="inv-film-section" id="film" ref={sectionRef}>
      <span className="inv-film-bar is-top" aria-hidden="true" />
      <span className="inv-film-bar is-bottom" aria-hidden="true" />

      <div className="inv-container inv-film-grid">
        <div className="inv-film-editorial">
          <span className="inv-kicker">LE FILM · DIX-SEPT SECONDES DE BONHEUR</span>
          <span className="inv-script">En mouvement</span>
          <h2>
            Une danse, <em>deux familles.</em>
          </h2>
          <p>
            Avant les mots, il y a ces regards et ces pas de danse. Un aperçu de la joie qui nous
            attend — montez le son et laissez-vous porter.
          </p>
          <div className="inv-film-actions">
            <button type="button" className="inv-btn-glass" onClick={toggleSound}>
              {muted ? <VolumeX size={14} /> : <Volume2 size={14} />}
              <span>{muted ? 'Écouter avec le son' : 'Couper le son'}</span>
            </button>
          </div>
        </div>

        <figure className="inv-film-frame">
          <CinematicVideo
            ref={videoRef}
            src={COUPLE_VIDEO}
            poster={COUPLE_VIDEO_POSTER}
            active={active}
            label="Film de Priscy et Jux dansant dans leurs tenues traditionnelles"
            className="inv-film-video"
            objectPosition="50% 40%"
            onStateChange={setVideoState}
            onTimeUpdate={handleTime}
          />
          <div className="inv-film-shade" aria-hidden="true" />

          <div className="inv-film-captions" aria-live="off">
            {FILM_CAPTIONS.map((caption, index) => (
              <p
                key={caption.text}
                className={`inv-film-caption ${index === captionIndex && !ended ? 'is-active' : ''}`}
              >
                <small>{caption.kicker}</small>
                <span>{caption.text}</span>
              </p>
            ))}
          </div>

          {needsBigPlay && (
            <button
              type="button"
              className="inv-film-bigplay"
              onClick={() => videoRef.current?.play()}
              aria-label={ended ? 'Revoir le film' : 'Lire le film'}
            >
              {ended ? <RotateCcw size={22} /> : <Play size={24} />}
              <span>{ended ? 'Revoir le film' : 'Lire le film'}</span>
            </button>
          )}

          {showToggle && (
            <button
              type="button"
              className="inv-film-toggle"
              onClick={togglePlay}
              aria-label={videoState === 'playing' ? 'Mettre le film en pause' : 'Reprendre le film'}
            >
              {videoState === 'playing' ? <Pause size={15} /> : <Play size={15} />}
            </button>
          )}
        </figure>
      </div>
    </section>
  )
})
