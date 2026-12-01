import { useSyncExternalStore } from 'react'

/**
 * Background music for the invitation ("Perfect", piano cover).
 *
 * - Starts when the envelope is opened. Browsers only allow sound after a user gesture,
 *   and iOS requires `play()` to be called *inside* that gesture, so `prime()` is called on
 *   the guest's first touch of the seal (silently), and `start()` fades it in on opening.
 * - Fades use a Web Audio GainNode, because iOS ignores `HTMLMediaElement.volume`.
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

class MusicController {
  private audio: HTMLAudioElement | null = null
  private ctx: AudioContext | null = null
  private gain: GainNode | null = null
  private pauseTimer = 0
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

  /** Call inside a user gesture (pointerdown / click / keydown). Unlocks audio on iOS. */
  prime() {
    if (typeof window === 'undefined') return
    if (!this.audio) {
      const audio = new Audio(SRC)
      audio.loop = true
      audio.preload = 'auto'
      audio.setAttribute('playsinline', '')
      this.audio = audio

      const Ctor: AudioContextCtor | undefined =
        window.AudioContext ?? (window as unknown as { webkitAudioContext?: AudioContextCtor }).webkitAudioContext
      if (Ctor) {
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
      if (!this.gain) audio.volume = 0
      document.addEventListener('visibilitychange', this.onVisibility)
    }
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

  private apply() {
    const audio = this.audio
    if (!audio) return
    const { started, userMuted, filmSound } = this.snapshot
    const shouldPlay = started && !userMuted && !filmSound && !this.hidden
    window.clearTimeout(this.pauseTimer)

    if (shouldPlay) {
      this.ctx?.resume().catch(() => {})
      if (audio.paused) audio.play().catch(() => this.update({ playing: false }))
      this.fadeTo(VOLUME, this.firstFade ? FADE_IN_FIRST : FADE_IN)
      this.firstFade = false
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
