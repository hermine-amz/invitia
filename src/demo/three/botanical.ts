import * as THREE from 'three'
import { leafTexture } from './textures'

/**
 * The 3D vocabulary comes from Jux's jacket: translucent amber resin leaves on a vine,
 * punctuated by small cacao blossoms with a gold bead.
 */

let leafGeo: THREE.BufferGeometry | null = null
let blossomGeo: THREE.BufferGeometry | null = null

/** Unit leaf (1 × 1.6), curled along its length and folded on the midrib. */
export function leafGeometry() {
  if (leafGeo) return leafGeo
  const geo = new THREE.PlaneGeometry(1, 1.6, 6, 12)
  const pos = geo.attributes.position as THREE.BufferAttribute
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const y = pos.getY(i)
    const v = (y + 0.8) / 1.6
    const z = -0.22 * Math.abs(x) + 0.18 * Math.pow(v - 0.35, 2) - 0.05 * Math.sin(v * Math.PI)
    pos.setZ(i, z)
  }
  geo.computeVertexNormals()
  leafGeo = geo
  return geo
}

/** Five-petal cacao blossom, lightly extruded so it catches light on its edges. */
export function blossomGeometry() {
  if (blossomGeo) return blossomGeo
  const shape = new THREE.Shape()
  const steps = 90
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * Math.PI * 2
    const r = 0.5 * (0.5 + 0.5 * Math.pow(Math.abs(Math.cos(2.5 * t)), 0.7))
    const x = Math.cos(t) * r
    const y = Math.sin(t) * r
    i === 0 ? shape.moveTo(x, y) : shape.lineTo(x, y)
  }
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.08,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.03,
    bevelSegments: 2,
    curveSegments: 4,
  })
  geo.center()
  blossomGeo = geo
  return geo
}

export function leafMaterial() {
  return new THREE.MeshStandardMaterial({
    map: leafTexture(),
    alphaTest: 0.45,
    side: THREE.DoubleSide,
    roughness: 0.3,
    metalness: 0.05,
    emissive: new THREE.Color('#5a240a'),
    emissiveIntensity: 0.28,
  })
}

export function blossomMaterial() {
  return new THREE.MeshStandardMaterial({ color: '#3b1b0f', roughness: 0.5, metalness: 0.05 })
}

export function beadMaterial() {
  return new THREE.MeshStandardMaterial({ color: '#cfa064', roughness: 0.25, metalness: 0.75 })
}
