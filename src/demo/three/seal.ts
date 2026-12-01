import * as THREE from 'three'
import { monogramBump } from './textures'

/**
 * Wax seal geometry, built in a local frame where +Y is the seal's "up" (towards the viewer
 * once the group is rotated by +90° on X).
 *
 * - Body: a lathe with a raised, puffy rim around a recessed stamped face.
 * - Face: a disc carrying the "P·J" monogram as a bump map.
 * - Pieces: the same seal cut into sectors. Body, face and the two cut faces of each piece
 *   share one frame, so the fractured seal is pixel-identical to the whole one until the
 *   pieces start moving.
 * - The rim is pushed in and out with a few sine waves so the wax looks hand-poured.
 */

export const SEAL_RADIUS = 0.36
export const SEAL_HEIGHT = 0.1
const FACE_R = 0.72
const FACE_Y = 0.8

function profile(r: number, h: number): THREE.Vector2[] {
  return [
    [FACE_R, FACE_Y],
    [0.78, 0.97],
    [0.86, 1.0],
    [0.94, 0.86],
    [0.995, 0.55],
    [0.97, 0.16],
    [0.9, 0],
  ].map(([x, y]) => new THREE.Vector2(x * r, y * h))
}

function smoothstep(a: number, b: number, x: number) {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

/** Irregular hand-poured rim: same function for every geometry, keyed on the angle. */
function displaceRim(geo: THREE.BufferGeometry, r: number) {
  const pos = geo.attributes.position as THREE.BufferAttribute
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const z = pos.getZ(i)
    const rho = Math.hypot(x, z)
    if (rho < 1e-5) continue
    const phi = Math.atan2(x, z)
    const k = smoothstep(0.7 * r, r, rho)
    const f =
      0.07 * Math.sin(5 * phi + 1.3) + 0.04 * Math.sin(11 * phi + 0.4) + 0.025 * Math.sin(19 * phi + 2.1)
    const s = 1 + f * k
    pos.setX(i, x * s)
    pos.setZ(i, z * s)
  }
  pos.needsUpdate = true
}

function body(r: number, h: number, phiStart: number, phiLength: number, segments: number) {
  const geo = new THREE.LatheGeometry(profile(r, h), segments, phiStart, phiLength)
  displaceRim(geo, r)
  geo.computeVertexNormals()
  return geo
}

function face(r: number, h: number, phiStart: number, phiLength: number, segments: number) {
  // Circle θ = lathe φ − 90° once the circle lies flat (rotated −90° on X).
  const geo = new THREE.CircleGeometry(FACE_R * r, segments, phiStart - Math.PI / 2, phiLength)
  geo.rotateX(-Math.PI / 2)
  geo.translate(0, FACE_Y * h, 0)
  displaceRim(geo, r)
  return geo
}

/** Flat cross-section closing the open side of a piece, at lathe angle `phi`. */
function cap(r: number, h: number, phi: number) {
  const pts = profile(r, h)
  const shape = new THREE.Shape()
  shape.moveTo(0, FACE_Y * h)
  pts.forEach((p) => shape.lineTo(p.x, p.y))
  shape.lineTo(0, 0)
  shape.closePath()
  const geo = new THREE.ShapeGeometry(shape)
  geo.rotateY(phi - Math.PI / 2)
  displaceRim(geo, r)
  return geo
}

export interface SealPiece {
  body: THREE.BufferGeometry
  face: THREE.BufferGeometry
  caps: THREE.BufferGeometry
  /** Outward direction in the seal's local frame (XZ plane). */
  dir: THREE.Vector3
}

export interface SealGeometry {
  body: THREE.BufferGeometry
  face: THREE.BufferGeometry
  pieces: SealPiece[]
}

const geoCache = new Map<string, SealGeometry>()

export function sealGeometry(r = SEAL_RADIUS, h = SEAL_HEIGHT, pieceCount = 3): SealGeometry {
  const key = `${r}-${h}-${pieceCount}`
  const hit = geoCache.get(key)
  if (hit) return hit

  // Slightly irregular cut angles read as a real fracture rather than a pie chart.
  const cuts = [0, 2.02, 4.21, Math.PI * 2]
  const pieces: SealPiece[] = []
  for (let i = 0; i < pieceCount; i++) {
    const start = cuts[i] + 0.35
    const length = cuts[i + 1] - cuts[i]
    const mid = start + length / 2
    const caps = mergeGeometries([cap(r, h, start), cap(r, h, start + length)])
    pieces.push({
      body: body(r, h, start, length, 36),
      face: face(r, h, start, length, 36),
      caps,
      dir: new THREE.Vector3(Math.sin(mid), 0, Math.cos(mid)),
    })
  }

  const result = { body: body(r, h, 0, Math.PI * 2, 120), face: face(r, h, 0, Math.PI * 2, 96), pieces }
  geoCache.set(key, result)
  return result
}

function mergeGeometries(list: THREE.BufferGeometry[]) {
  const nonIndexed = list.map((g) => (g.index ? g.toNonIndexed() : g))
  let total = 0
  nonIndexed.forEach((g) => (total += g.attributes.position.count))
  const pos = new Float32Array(total * 3)
  let offset = 0
  nonIndexed.forEach((g) => {
    pos.set(g.attributes.position.array as Float32Array, offset * 3)
    offset += g.attributes.position.count
  })
  const merged = new THREE.BufferGeometry()
  merged.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  merged.computeVertexNormals()
  return merged
}

/** Glossy cacao-caramel wax. One shared instance per tier. */
export function waxMaterials() {
  const wax = new THREE.MeshPhysicalMaterial({
    color: '#7a3a1b',
    roughness: 0.32,
    metalness: 0,
    clearcoat: 0.85,
    clearcoatRoughness: 0.22,
    sheen: 0.4,
    sheenColor: new THREE.Color('#e7a56b'),
    sheenRoughness: 0.5,
    emissive: new THREE.Color('#ff6a1c'),
    emissiveIntensity: 0,
  })
  const stamped = wax.clone()
  stamped.color = new THREE.Color('#6d3217')
  stamped.roughness = 0.42
  stamped.bumpMap = monogramBump()
  stamped.bumpScale = 3.2
  const cut = wax.clone()
  cut.side = THREE.DoubleSide
  cut.color = new THREE.Color('#5e2a13')
  cut.roughness = 0.6
  cut.clearcoat = 0
  return { wax, stamped, cut }
}
