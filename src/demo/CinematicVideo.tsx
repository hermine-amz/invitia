import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react'
import { gsap } from './gsap'

export type VideoState = 'idle' | 'playing' | 'paused' | 'ended' | 'blocked' | 'error'

export interface CinematicVideoHandle {
  /** User-initiated play: also bypasses the reduced-motion / data-saver autoplay policy. */
  play: () => void
  /** User-initiated pause: sticks until `play()` is called again. */
  pause: () => void
  restart: () => void
  /** External hold, e.g. while the freeze-frame still covers the film. */
  setHeld: (held: boolean) => void
  /** Visibility, for parents that observe it themselves (`observeVisibility={false}`). */
  setInView: (inView: boolean) => void
  setMuted: (muted: boolean) => void
  element: () => HTMLVideoElement | null
}

interface CinematicVideoProps {
  src: string
  poster: string
  /** No `src` is attached until active, so nothing downloads before it is needed. */
  active: boolean
  /** Start automatically when visible, subject to the playback policy. */
  autoPlay?: boolean
  /** Loop only this window [start, end] in seconds, hiding the jump behind a soft veil. */
  segment?: [number, number]
  /** Native seamless loop, for clips whose first and last frames match. */
  loop?: boolean
  label: string
  className?: string
  objectPosition?: string
  observeVisibility?: boolean
  onStateChange?: (state: VideoState) => void
  onTimeUpdate?: (time: number) => void
}

type FrameCallbackVideo = HTMLVideoElement & {
  requestVideoFrameCallback?: (cb: () => void) => number
  cancelVideoFrameCallback?: (handle: number) => void
}

/** Reduced motion or a data-saving connection: show the poster, never autoplay. */
export function getPlaybackPolicy() {
  const reducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const connection =
    typeof navigator !== 'undefined'
      ? (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } })
          .connection
      : undefined
  const liteData = Boolean(
    connection?.saveData || /(^|-)2g$/.test(connection?.effectiveType ?? ''),
  )
  return { reducedMotion, liteData, autoplayAllowed: !reducedMotion && !liteData }
}

// Only one couple video plays at a time across the page.
const registry = new Set<HTMLVideoElement>()
function claimPlayback(video: HTMLVideoElement) {
  registry.forEach((other) => {
    if (other !== video && !other.paused) other.pause()
  })
}

export const CinematicVideo = forwardRef<CinematicVideoHandle, CinematicVideoProps>(
  function CinematicVideo(
    {
      src,
      poster,
      active,
      autoPlay = true,
      segment,
      loop = false,
      label,
      className = '',
      objectPosition = '50% 30%',
      observeVisibility = true,
      onStateChange,
      onTimeUpdate,
    },
    ref,
  ) {
    const wrapRef = useRef<HTMLDivElement>(null)
    const videoRef = useRef<HTMLVideoElement>(null)
    const veilRef = useRef<HTMLDivElement>(null)
    const [state, setStateRaw] = useState<VideoState>('idle')

    const inViewRef = useRef(!observeVisibility)
    const heldRef = useRef(false)
    const userPausedRef = useRef(false)
    const userStartedRef = useRef(false)
    const pageHiddenRef = useRef(false)
    const policyRef = useRef(getPlaybackPolicy())
    const onStateRef = useRef(onStateChange)
    onStateRef.current = onStateChange

    const setState = useCallback((next: VideoState) => {
      setStateRaw((prev) => {
        if (prev !== next) onStateRef.current?.(next)
        return next
      })
    }, [])

    const sync = useCallback(() => {
      const video = videoRef.current
      if (!video || !active) return
      const wantsPlay =
        inViewRef.current &&
        !heldRef.current &&
        !userPausedRef.current &&
        !pageHiddenRef.current &&
        (userStartedRef.current || (autoPlay && policyRef.current.autoplayAllowed))

      if (wantsPlay && video.paused) {
        if (segment && (video.currentTime < segment[0] || video.currentTime > segment[1])) {
          video.currentTime = segment[0]
        }
        claimPlayback(video)
        video.play().catch((err: DOMException) => {
          if (err?.name === 'NotAllowedError') setState('blocked')
        })
      } else if (!wantsPlay && !video.paused) {
        video.pause()
      }
    }, [active, autoPlay, segment, setState])

    useImperativeHandle(
      ref,
      () => ({
        play: () => {
          userStartedRef.current = true
          userPausedRef.current = false
          const video = videoRef.current
          if (video?.ended) video.currentTime = segment?.[0] ?? 0
          sync()
        },
        pause: () => {
          userPausedRef.current = true
          sync()
        },
        restart: () => {
          const video = videoRef.current
          if (video) video.currentTime = segment?.[0] ?? 0
          userStartedRef.current = true
          userPausedRef.current = false
          sync()
        },
        setHeld: (held) => {
          if (heldRef.current === held) return
          heldRef.current = held
          sync()
        },
        setInView: (inView) => {
          if (inViewRef.current === inView) return
          inViewRef.current = inView
          sync()
        },
        setMuted: (muted) => {
          if (videoRef.current) videoRef.current.muted = muted
        },
        element: () => videoRef.current,
      }),
      [segment, sync],
    )

    // Register in the single-player registry.
    useEffect(() => {
      const video = videoRef.current
      if (!video) return
      registry.add(video)
      return () => {
        registry.delete(video)
      }
    }, [])

    // Re-evaluate when the source becomes active (e.g. the seal is broken).
    useEffect(() => {
      if (active) sync()
    }, [active, sync])

    // Pause in background tabs.
    useEffect(() => {
      const onVisibility = () => {
        pageHiddenRef.current = document.hidden
        sync()
      }
      document.addEventListener('visibilitychange', onVisibility)
      return () => document.removeEventListener('visibilitychange', onVisibility)
    }, [sync])

    // Viewport visibility. IntersectionObserver reads live layout, so it can never act on
    // stale positions (e.g. when web fonts load late and push the page down).
    useEffect(() => {
      const el = wrapRef.current
      if (!observeVisibility || !el) return
      const io = new IntersectionObserver(
        ([entry]) => {
          inViewRef.current = entry.isIntersecting
          sync()
        },
        { threshold: 0.15 },
      )
      io.observe(el)
      return () => io.disconnect()
    }, [observeVisibility, sync])

    // Segment loop: fade a warm veil in, jump back to the segment start, fade it out.
    useEffect(() => {
      const video = videoRef.current as FrameCallbackVideo | null
      if (!video || !segment || !active) return
      const [start, end] = segment
      let looping = false
      let tween: gsap.core.Timeline | null = null

      const check = () => {
        if (looping || video.currentTime < end - 0.4) return
        looping = true
        tween = gsap
          .timeline({ onComplete: () => void (looping = false) })
          .to(veilRef.current, { opacity: 1, duration: 0.35, ease: 'sine.in' })
          .add(() => {
            video.currentTime = start
          })
          .to(veilRef.current, { opacity: 0, duration: 0.7, ease: 'sine.out' })
      }

      if (video.requestVideoFrameCallback && video.cancelVideoFrameCallback) {
        let handle = 0
        const onFrame = () => {
          check()
          handle = video.requestVideoFrameCallback!(onFrame)
        }
        handle = video.requestVideoFrameCallback(onFrame)
        return () => {
          video.cancelVideoFrameCallback!(handle)
          tween?.kill()
        }
      }
      video.addEventListener('timeupdate', check)
      return () => {
        video.removeEventListener('timeupdate', check)
        tween?.kill()
      }
    }, [active, segment])

    const handleEnded = () => {
      const video = videoRef.current
      if (segment && video) {
        // Safety net if the frame callback was throttled (background tab).
        video.currentTime = segment[0]
        sync()
        return
      }
      userStartedRef.current = false
      setState('ended')
    }

    return (
      <div
        ref={wrapRef}
        className={`cv ${className} is-${state}`}
        style={{ ['--cv-focus' as string]: objectPosition }}
      >
        <img className="cv-poster" src={poster} alt="" decoding="async" aria-hidden="true" />
        <video
          ref={videoRef}
          className="cv-video"
          src={active ? src : undefined}
          poster={poster}
          muted
          playsInline
          loop={loop}
          preload={active ? 'auto' : 'none'}
          disablePictureInPicture
          disableRemotePlayback
          aria-label={label}
          onPlaying={() => setState('playing')}
          onPause={() => {
            if (!videoRef.current?.ended) setState('paused')
          }}
          onEnded={handleEnded}
          onError={() => setState('error')}
          onTimeUpdate={onTimeUpdate ? (e) => onTimeUpdate(e.currentTarget.currentTime) : undefined}
        />
        <div ref={veilRef} className="cv-veil" aria-hidden="true" />
      </div>
    )
  },
)
