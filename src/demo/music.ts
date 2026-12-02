import { useSyncExternalStore } from 'react'

/**
 * Background music for the invitation ("Perfect", piano cover).
 *
 * - Starts when the envelope is opened. Browsers only allow sound after a user gesture,
 *   and iOS requires `play()` to be called *inside* that gesture, so `prime()` is called on
 *   the guest's first touch of the seal (silently), and `start()` fades it in on opening.
 * - On iPhone/iPad a plain <audio> element is used: it plays through the silent switch and
 *   needs no AudioContext (which iOS often leaves suspended). Elsewhere, fades use a Web
 *   Audio GainNode.
 * - iOS only grants audio on some gestures (finger lifted, click, key), not when the finger
 *   lands. Every such gesture on the page unlocks the element (silently) and, once the
 *   envelope is open, starts the music if it is not audible yet — with the 3D envelope,
 *   that is the moment the guest lifts their finger from the seal.
 * - It stops while the dance film is playing with its own sound, while the guest has muted
 *   it, or while the tab is hidden; it fades back in when none of these apply any more.
 */

export interface MusicState {
  /** The envelope has been opened and music is part of the experience. */
  started: boolean
  /** Audible right now. */
  playing: boolean
  /** The guest turned the music off with the toggle. */
  userMuted: boolean
  /** Stopped because the dance film is playing with sound. */
  filmSound: boolean
}

const SRC = '/audio/perfect-piano.mp3'
const VOLUME = 0.55
const FADE_IN_FIRST = 3
const FADE_IN = 1.6
const FADE_OUT = 0.8

type AudioContextCtor = typeof AudioContext
type NavigatorWithAudioSession = Navigator & { audioSession?: { type: string } }

function isIOS() {
  return (
    /iP(hone|ad|od)/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  )
}

/** Events that count as a user activation for audio on iOS (and everywhere else). */
const UNLOCK_EVENTS = ['touchend', 'pointerup', 'click', 'keydown'] as const

class MusicController {
  private audio: HTMLAudioElement | null = null
  private ctx: AudioContext | null = null
  private gain: GainNode | null = null
  private pauseTimer = 0
  private verifyTimer = 0
  private installed = false
  private volumeRaf = 0
  private hidden = false
  private firstFade = true
  private listeners = new Set<() => void>()
  private snapshot: MusicState = { started: false, playing: false, userMuted: false, filmSound: false }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  getState = () => this.snapshot

  private update(patch: Partial<MusicState>) {
    this.snapshot = { ...this.snapshot, ...patch }
    this.listeners.forEach((l) => l())
  }

  /**
   * Listen to every valid gesture on the page (capture phase, so nothing can swallow it).
   * Called once when the invitation mounts.
   */
  install() {
    if (this.installed || typeof window === 'undefined') return () => {}
    this.installed = true
    UNLOCK_EVENTS.forEach((type) => window.addEventListener(type, this.onGesture, { capture: true, passive: true }))
    return () => this.teardown()
  }

  /**
   * The guest left the invitation (e.g. back to the landing page): silence the music at once
   * and forget the session, so it only starts again when an envelope is opened.
   */
  private teardown() {
    this.installed = false
    UNLOCK_EVENTS.forEach((type) => window.removeEventListener(type, this.onGesture, { capture: true }))
    window.clearTimeout(this.pauseTimer)
    window.clearTimeout(this.verifyTimer)
    cancelAnimationFrame(this.volumeRaf)
    if (this.gain && this.ctx) {
      this.gain.gain.cancelScheduledValues(this.ctx.currentTime)
      this.gain.gain.value = 0
    }
    if (this.audio) {
      this.audio.pause()
      this.audio.currentTime = 0
    }
    this.firstFade = true
    this.update({ started: false, playing: false, filmSound: false })
  }

  /** Runs synchronously inside the guest's gesture, which is what iOS requires. */
  private onGesture = () => {
    this.create()
    const audio = this.audio
    if (!audio) return
    if (this.wantsPlay()) {
      if (audio.paused || (this.ctx !== null && this.ctx.state !== 'running')) this.apply()
      return
    }
    if (!this.snapshot.started && audio.paused) {
      // Not opened yet: a silent play/pause inside the gesture lifts iOS's restriction on
      // this element, so the music can start later without another tap.
      this.ctx?.resume().catch(() => {})
      audio.muted = true
      audio.play().catch(() => {})
      audio.pause()
    }
  }

  private create() {
    if (typeof window === 'undefined') return
    if (!this.audio) {
      const audio = new Audio(SRC)
      audio.loop = true
      audio.preload = 'auto'
      audio.setAttribute('playsinline', '')
      this.audio = audio

      // Play through the silent switch like a video does (Safari 17+).
      const nav = navigator as NavigatorWithAudioSession
      if (nav.audioSession) {
        try {
          nav.audioSession.type = 'playback'
        } catch {
          /* not supported */
        }
      }
      // iOS: plain element (plays through the silent switch, no suspended AudioContext).
      const useWebAudio = !isIOS()

      const Ctor: AudioContextCtor | undefined =
        window.AudioContext ?? (window as unknown as { webkitAudioContext?: AudioContextCtor }).webkitAudioContext
      if (Ctor && useWebAudio) {
        try {
          const ctx = new Ctor()
          const gain = ctx.createGain()
          gain.gain.value = 0
          ctx.createMediaElementSource(audio).connect(gain).connect(ctx.destination)
          this.ctx = ctx
          this.gain = gain
        } catch {
          this.ctx = null
          this.gain = null
        }
      }
      if (!this.gain) {
        // Plain element: `muted` keeps the priming silent (iOS ignores `volume`).
        audio.muted = true
        audio.volume = 0
      }
      document.addEventListener('visibilitychange', this.onVisibility)
    }
  }

  /** Call inside a user gesture (pointerdown / click / keydown). Unlocks audio where allowed. */
  prime() {
    this.create()
    if (!this.audio) return
    // Start silently inside the gesture, so later playback (after the hold, after the film)
    // is allowed without another tap.
    if (!this.snapshot.started) {
      this.ctx?.resume().catch(() => {})
      this.audio.play().catch(() => {})
    }
  }

  /** The guest let go of the seal before it broke: stop the silent priming. */
  release() {
    if (!this.snapshot.started) this.audio?.pause()
  }

  /** Envelope opened: fade the music in. */
  start() {
    if (this.snapshot.started) return
    this.prime()
    this.update({ started: true })
    this.apply()
  }

  toggle() {
    this.setUserMuted(!this.snapshot.userMuted)
  }

  setUserMuted(muted: boolean) {
    if (muted === this.snapshot.userMuted) return
    this.update({ userMuted: muted })
    this.apply()
  }

  /** The dance film is (or is no longer) playing with its own sound. */
  setFilmSound(on: boolean) {
    if (on === this.snapshot.filmSound) return
    this.update({ filmSound: on })
    this.apply()
  }

  private onVisibility = () => {
    this.hidden = document.hidden
    this.apply()
  }

  private wantsPlay() {
    const { started, userMuted, filmSound } = this.snapshot
    return started && !userMuted && !filmSound && !this.hidden
  }

  private apply() {
    const audio = this.audio
    if (!audio) return
    const shouldPlay = this.wantsPlay()
    window.clearTimeout(this.pauseTimer)
    window.clearTimeout(this.verifyTimer)

    if (shouldPlay) {
      if (this.ctx && this.ctx.state !== 'running') this.ctx.resume().catch(() => {})
      audio.muted = false
      if (audio.paused) {
        // If refused, the next gesture on the page retries (see onGesture).
        audio.play().catch(() => this.update({ playing: false }))
      }
      this.fadeTo(VOLUME, this.firstFade ? FADE_IN_FIRST : FADE_IN)
      this.firstFade = false
      // iOS can leave the element paused or the audio context suspended without an error:
      // check shortly after; the next gesture retries if sound is not really flowing.
      this.verifyTimer = window.setTimeout(() => {
        if (!this.wantsPlay()) return
        const silent = audio.paused || (this.ctx !== null && this.ctx.state !== 'running')
        this.update({ playing: !silent })
      }, 700)
    } else {
      this.fadeTo(0, FADE_OUT)
      // Actually pause once silent, to save battery and data.
      this.pauseTimer = window.setTimeout(() => audio.pause(), FADE_OUT * 1000 + 60)
    }
    if (this.snapshot.playing !== shouldPlay) this.update({ playing: shouldPlay })
  }

  private fadeTo(value: number, seconds: number) {
    if (this.gain && this.ctx) {
      const now = this.ctx.currentTime
      const param = this.gain.gain
      param.cancelScheduledValues(now)
      param.setValueAtTime(param.value, now)
      param.linearRampToValueAtTime(value, now + seconds)
      return
    }
    // Fallback without Web Audio: animate the element volume.
    const audio = this.audio
    if (!audio) return
    cancelAnimationFrame(this.volumeRaf)
    const from = audio.volume
    const t0 = performance.now()
    const step = (now: number) => {
      const k = Math.min(1, (now - t0) / (seconds * 1000))
      audio.volume = from + (value - from) * k
      if (k < 1) this.volumeRaf = requestAnimationFrame(step)
    }
    this.volumeRaf = requestAnimationFrame(step)
  }
}

export const music = new MusicController()

export function useMusicState() {
  return useSyncExternalStore(music.subscribe, music.getState, music.getState)
}
