import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Line, OrthographicCamera } from '@react-three/drei'
import * as THREE from 'three'
import { director, tracks } from '../director'
import type { Tier } from '../capabilities'
import { beadMaterial, blossomGeometry, blossomMaterial, leafGeometry, leafMaterial } from './botanical'

/**
 * Amber resin leaves, rendered in an orthographic view where 1 unit = 1 CSS pixel so
 * they can be placed exactly against DOM layout (the portrait arch, the faces).
 *
 * hero    → leaves drift around the living portrait, never across the faces, then gather
 *           into a vine that grows around the arch as the guest scrolls (director.hero.vine).
 * closing → a few leaves rise slowly along the edges of the closing photograph.
 */

type Mode = 'hero' | 'closing'

interface Seed {
  u: number
  v: number
  layer: number
  speed: number
  spin: number
  phase: number
  size: number
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v))
const easeInOut = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2)

function rng(seed: number) {
  let s = seed
  return () => {
    s = (s * 16807) % 2147483647
    return (s - 1) / 2147483646
  }
}

function makeSeeds(count: number, mode: Mode, seed: number): Seed[] {
  const r = rng(seed)
  return Array.from({ length: count }, (_, i) => {
    const layer = r()
    // Keep most leaves near the edges; the centre belongs to the couple.
    const edge = mode === 'closing' || i % 10 < 7
    const u = edge ? (r() < 0.5 ? 0.02 + r() * 0.2 : 0.78 + r() * 0.2) : 0.1 + r() * 0.8
    return {
      u,
      v: r(),
      layer,
      speed: 0.012 + r() * 0.02 + layer * 0.012,
      spin: 0.25 + r() * 0.5,
      phase: r() * Math.PI * 2,
      size: 14 + layer * 26 + r() * 6,
    }
  })
}

interface Arch {
  x0: number
  y0: number
  w: number
  h: number
}

/** Portrait arch outline (in view coordinates, y up): left side up, semicircle, right side down. */
function archPoint(a: Arch, s: number, out: { p: THREE.Vector2; t: THREE.Vector2; n: THREE.Vector2 }) {
  const r = a.w / 2
  const side = Math.max(1, a.h - r)
  const arc = Math.PI * r
  const total = side * 2 + arc
  const d = clamp01(s) * total
  const left = a.x0
  const right = a.x0 + a.w
  const bottom = a.y0 - a.h
  const arcCy = a.y0 - r
  if (d < side) {
    out.p.set(left, bottom + d)
    out.t.set(0, 1)
    out.n.set(-1, 0)
  } else if (d < side + arc) {
    const ang = Math.PI - ((d - side) / arc) * Math.PI
    out.p.set(a.x0 + r + Math.cos(ang) * r, arcCy + Math.sin(ang) * r)
    out.t.set(Math.sin(ang), -Math.cos(ang))
    out.n.set(Math.cos(ang), Math.sin(ang))
  } else {
    out.p.set(right, arcCy - (d - side - arc))
    out.t.set(0, -1)
    out.n.set(1, 0)
  }
  return total
}

function readArch(size: { width: number; height: number }): Arch | null {
  const hero = tracks.hero.current
  const stage = tracks.heroStage.current
  if (!hero || !stage) return null
  const hr = hero.getBoundingClientRect()
  const sr = stage.getBoundingClientRect()
  let x = sr.left - hr.left
  let y = sr.top - hr.top
  let w = sr.width
  let h = sr.height
  if (director.hero.mobile) {
    // Matches the arch clip-path the hero animates to on mobile: inset(9% 8% 13% 8%).
    x += w * 0.08
    y += h * 0.09
    w *= 0.84
    h *= 0.78
  }
  return { x0: x - size.width / 2, y0: size.height / 2 - y, w, h }
}

export function LeavesScene({ mode, tier }: { mode: Mode; tier: Tier }) {
  const size = useThree((s) => s.size)
  const high = tier === 'high'
  const leafCount = mode === 'hero' ? (high ? 34 : 16) : high ? 14 : 7
  const blossomCount = mode === 'hero' ? (high ? 8 : 4) : high ? 3 : 2

  const leaves = useRef<THREE.InstancedMesh>(null)
  const blossoms = useRef<THREE.InstancedMesh>(null)
  const beads = useRef<THREE.InstancedMesh>(null)
  const stem = useRef<{ material: THREE.Material & { dashSize: number; gapSize: number; opacity: number } } | null>(null)

  const assets = useMemo(
    () => ({
      leafGeo: leafGeometry(),
      leafMat: leafMaterial(),
      blossomGeo: blossomGeometry(),
      blossomMat: blossomMaterial(),
      beadGeo: new THREE.SphereGeometry(0.16, 12, 10),
      beadMat: beadMaterial(),
    }),
    [],
  )

  const leafSeeds = useMemo(() => makeSeeds(leafCount, mode, mode === 'hero' ? 3 : 17), [leafCount, mode])
  const blossomSeeds = useMemo(
    () => makeSeeds(blossomCount, mode, mode === 'hero' ? 41 : 59),
    [blossomCount, mode],
  )

  // Depth cue in an orthographic view: far leaves are smaller, slower and dimmer.
  useLayoutEffect(() => {
    const color = new THREE.Color()
    leafSeeds.forEach((s, i) => {
      color.setRGB(0.62 + s.layer * 0.38, 0.55 + s.layer * 0.45, 0.5 + s.layer * 0.5)
      leaves.current?.setColorAt(i, color)
    })
    if (leaves.current?.instanceColor) leaves.current.instanceColor.needsUpdate = true
  }, [leafSeeds])

  // Vine stem path, rebuilt only when the arch actually moves.
  const [stemPoints, setStemPoints] = useState<THREE.Vector3[] | null>(null)
  const stemKey = useRef('')
  const stemLength = useRef(1)

  const tmp = useMemo(
    () => ({
      obj: new THREE.Object3D(),
      pt: { p: new THREE.Vector2(), t: new THREE.Vector2(), n: new THREE.Vector2() },
      euler: new THREE.Euler(),
      qa: new THREE.Quaternion(),
      qb: new THREE.Quaternion(),
      pos: new THREE.Vector3(),
    }),
    [],
  )

  const frameCount = useRef(0)
  const archRef = useRef<Arch | null>(null)

  useFrame((state, dt) => {
    const t = state.clock.elapsedTime
    const w = size.width
    const h = size.height
    const step = Math.min(dt, 0.05)
    const spinBoost = Math.min(1.5, Math.abs(director.scroll.velocity) / 1800)
    const appear = mode === 'hero' ? director.hero.appear : director.closing.appear
    const vine = mode === 'hero' ? director.hero.vine : 0

    if (mode === 'hero' && frameCount.current++ % 6 === 0) {
      archRef.current = readArch(size)
      const a = archRef.current
      if (a) {
        const key = [a.x0, a.y0, a.w, a.h].map((n) => Math.round(n / 3)).join(',')
        if (key !== stemKey.current) {
          stemKey.current = key
          const pts: THREE.Vector3[] = []
          let total = 1
          for (let i = 0; i <= 96; i++) {
            total = archPoint(a, i / 96, tmp.pt)
            pts.push(new THREE.Vector3(tmp.pt.p.x, tmp.pt.p.y, 0))
          }
          stemLength.current = total
          setStemPoints(pts)
        }
      }
    }
    const arch = archRef.current

    // Faces stay clear: a soft exclusion zone around the upper part of the portrait.
    const faceZone =
      mode === 'hero'
        ? director.hero.mobile || !arch
          ? { x0: -w * 0.3, x1: w * 0.3, y0: h * 0.42, y1: -h * 0.06 }
          : { x0: arch.x0 - 12, x1: arch.x0 + arch.w + 12, y0: arch.y0 + 12, y1: arch.y0 - arch.h * 0.62 }
        : { x0: -w * 0.26, x1: w * 0.26, y0: h * 0.3, y1: -h * 0.3 }

    const place = (
      mesh: THREE.InstancedMesh | null,
      seeds: Seed[],
      kind: 'leaf' | 'blossom' | 'bead',
      slotShift: number,
    ) => {
      if (!mesh) return
      seeds.forEach((s, i) => {
        // Drift
        if (kind !== 'bead') {
          s.v += (mode === 'closing' ? 1 : -1) * s.speed * step * (1 + spinBoost * 0.6)
          if (s.v < -0.08) s.v = 1.08
          if (s.v > 1.08) s.v = -0.08
        }
        let x = (s.u - 0.5) * w + Math.sin(t * 0.35 + s.phase) * 22 * (0.5 + s.layer)
        let y = (s.v - 0.5) * h
        x += director.pointer.x * 18 * s.layer
        y += director.pointer.y * 12 * s.layer
        if (x > faceZone.x0 && x < faceZone.x1 && y < faceZone.y0 && y > faceZone.y1) {
          const toLeft = x - faceZone.x0
          const toRight = faceZone.x1 - x
          x = toLeft < toRight ? faceZone.x0 - toLeft * 0.25 : faceZone.x1 + toRight * 0.25
        }
        const spin = s.spin * (1 + spinBoost)
        tmp.euler.set(
          Math.sin(t * spin + s.phase) * 1.1,
          t * spin * 0.7 + s.phase,
          s.phase + Math.sin(t * 0.3 + s.phase) * 0.6,
        )
        tmp.qa.setFromEuler(tmp.euler)
        let scale = (kind === 'leaf' ? s.size : s.size * 0.55) * appear

        // Vine
        if (vine > 0 && arch) {
          // Leaves and blossoms are each spread along the whole vine.
          const slot = Math.min(0.995, (i + 0.5) / seeds.length + slotShift)
          const g = easeInOut(clamp01(vine * 1.4 - slot * 0.4))
          if (g > 0) {
            archPoint(arch, slot, tmp.pt)
            const side = i % 2 === 0 ? 1 : -1
            // Always on the outer side of the stem: the portrait stays clear.
            const unit = arch.w / 190
            const off = kind === 'leaf' ? (7 + (i % 3) * 3) * unit : 2 * unit
            const vx = tmp.pt.p.x + tmp.pt.n.x * off
            const vy = tmp.pt.p.y + tmp.pt.n.y * off
            x = THREE.MathUtils.lerp(x, vx, g)
            y = THREE.MathUtils.lerp(y, vy, g)
            // Leaves fan outwards from the stem, alternating forward and back along it.
            const outward = Math.atan2(tmp.pt.n.y, tmp.pt.n.x) - Math.PI / 2
            const angle = outward + side * 0.55
            tmp.euler.set(0.25 * side, 0.35, angle)
            tmp.qb.setFromEuler(tmp.euler)
            tmp.qa.slerp(tmp.qb, g)
            const onVine =
              (kind === 'leaf' ? 15 + (i % 3) * 3 : kind === 'blossom' ? 10 : 3) * Math.min(1.6, unit)
            scale = THREE.MathUtils.lerp(scale, onVine, g)
          }
        }

        tmp.obj.position.set(x, y, (s.layer - 0.5) * 200 + (kind === 'bead' ? 30 : 0))
        tmp.obj.quaternion.copy(tmp.qa)
        tmp.obj.scale.setScalar(Math.max(0.0001, scale))
        tmp.obj.updateMatrix()
        mesh.setMatrixAt(i, tmp.obj.matrix)
      })
      mesh.instanceMatrix.needsUpdate = true
    }

    const between = 0.5 / Math.max(1, leafSeeds.length)
    place(leaves.current, leafSeeds, 'leaf', 0)
    place(blossoms.current, blossomSeeds, 'blossom', between)
    place(beads.current, blossomSeeds, 'bead', between)

    if (stem.current) {
      const L = stemLength.current
      stem.current.material.dashSize = L * vine
      stem.current.material.gapSize = L * 2
      stem.current.material.opacity = Math.min(1, vine * 3)
    }
  })

  return (
    <>
      <OrthographicCamera makeDefault position={[0, 0, 1000]} near={1} far={3000} />
      <ambientLight intensity={0.6} color="#ffe6cc" />
      <directionalLight position={[-0.4, 1, 0.8]} intensity={2.3} color="#fff0dc" />
      {/* Backlight makes the resin glow when a leaf turns away from the viewer */}
      <directionalLight position={[0.3, -0.2, -1]} intensity={1.4} color="#ffb15e" />

      {mode === 'hero' && stemPoints && (
        <Line
          ref={stem as never}
          points={stemPoints}
          color="#8a5530"
          lineWidth={1.6}
          dashed
          dashSize={0}
          gapSize={1e5}
          transparent
          opacity={0}
        />
      )}

      <instancedMesh
        ref={leaves}
        args={[assets.leafGeo, assets.leafMat, leafSeeds.length]}
        frustumCulled={false}
      />
      <instancedMesh
        ref={blossoms}
        args={[assets.blossomGeo, assets.blossomMat, blossomSeeds.length]}
        frustumCulled={false}
      />
      <instancedMesh
        ref={beads}
        args={[assets.beadGeo, assets.beadMat, blossomSeeds.length]}
        frustumCulled={false}
      />
    </>
  )
}
