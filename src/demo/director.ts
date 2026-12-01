/**
 * The "director" is the single shared state between the DOM choreography (GSAP timelines
 * and ScrollTriggers) and the Three.js scenes. GSAP tweens these plain values; the 3D
 * scenes only read them inside `useFrame`. This keeps GSAP in charge of every transition
 * while the 3D code stays declarative, and it lives outside the lazy 3D chunk so the
 * main bundle never imports three.js.
 */

export interface TrackRef {
  current: HTMLElement | null
}

const track = (): TrackRef => ({ current: null })

/** DOM elements the 3D views are drawn into (one shared WebGL canvas, scissored per view). */
export const tracks = {
  envelope: track(),
  hero: track(),
  heroStage: track(),
  ribbon: track(),
  seal: track(),
  closing: track(),
}

export type TrackName = keyof typeof tracks

export const director = {
  pointer: { x: 0, y: 0 },
  scroll: { velocity: 0 },

  envelope: {
    /** 0 → 1 while the guest presses the seal (wax warms and glows). */
    warm: 0,
    /** Seal fractures and its three pieces fall away. */
    crack: 0,
    /** Flap swings open on its hinge. */
    flap: 0,
    /** Card rises out of the envelope. */
    card: 0,
    /** Camera pushes into the card; the envelope drops away. */
    push: 0,
    /** Everything fades so the real hero video takes over. */
    fade: 0,
    /** Hero frame rect (viewport px) the card should land on. */
    target: { cx: 0, cy: 0, h: 0 },
    /** Free vertical band (viewport px) between the names and the hint, measured by the DOM. */
    band: { top: 0, bottom: 0 },
    /** Seal position projected to the screen by the 3D scene (px), for the DOM hit area. */
    seal: { x: 0, y: 0, r: 0 },
  },

  hero: {
    /** Leaves drift in after the envelope. */
    appear: 0,
    /** 0 → 1: drifting leaves gather into a vine around the portrait arch. */
    vine: 0,
    mobile: false,
  },

  ribbon: {
    progress: 0,
    /** Bumped whenever the programme layout changes, so the ribbon path is rebuilt. */
    version: 0,
  },

  seal: { stamp: 0 },

  closing: { appear: 0 },
}

export type Director = typeof director

/** Envelope values back to "sealed" (used when the envelope is replayed). */
export function resetEnvelope() {
  Object.assign(director.envelope, { warm: 0, crack: 0, flap: 0, card: 0, push: 0, fade: 0 })
}
