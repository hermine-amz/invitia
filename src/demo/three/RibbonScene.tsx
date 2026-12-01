import { useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { OrthographicCamera } from '@react-three/drei'
import * as THREE from 'three'
import { director, tracks } from '../director'
import type { Tier } from '../capabilities'
import { StudioEnvironment } from './Studio'

/**
 * A caramel satin ribbon that ties the steps of the dot ceremony together. It runs down a
 * gutter beside the programme, passes through a small knot at each step number, twists so
 * its sheen catches the light, and draws itself as the guest scrolls (director.ribbon).
 * Orthographic view: 1 unit = 1 CSS pixel of the tracked gutter.
 */

const SEGMENTS = 280

function buildRibbon(points: THREE.Vector3[], halfWidth: number) {
  const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal')
  const positions = new Float32Array((SEGMENTS + 1) * 2 * 3)
  const uvs = new Float32Array((SEGMENTS + 1) * 2 * 2)
  const index: number[] = []
  const p = new THREE.Vector3()
  const t = new THREE.Vector3()
  const n = new THREE.Vector3()
  const z = new THREE.Vector3(0, 0, 1)
  const d = new THREE.Vector3()
  const twists = Math.max(3, Math.round(points.length * 0.9))
  for (let i = 0; i <= SEGMENTS; i++) {
    const s = i / SEGMENTS
    curve.getPointAt(s, p)
    curve.getTangentAt(s, t)
    n.set(-t.y, t.x, 0).normalize()
    const angle = Math.sin(s * Math.PI * twists) * 1.2
    d.copy(n).multiplyScalar(Math.cos(angle)).addScaledVector(z, Math.sin(angle)).multiplyScalar(halfWidth)
    positions.set([p.x + d.x, p.y + d.y, p.z + d.z, p.x - d.x, p.y - d.y, p.z - d.z], i * 6)
    uvs.set([0, s, 1, s], i * 4)
    if (i < SEGMENTS) {
      const a = i * 2
      index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2)
    }
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2))
  geo.setIndex(index)
  geo.computeVertexNormals()
  geo.setDrawRange(0, 0)
  return geo
}

export function RibbonScene({ tier }: { tier: Tier }) {
  const size = useThree((s) => s.size)
  const mesh = useRef<THREE.Mesh>(null)
  const knots = useRef<THREE.Group>(null)
  const built = useRef({ key: '', fractions: [] as number[] })

  const mats = useMemo(
    () => ({
      satin: new THREE.MeshPhysicalMaterial({
        color: '#b37a49',
        roughness: 0.42,
        metalness: 0.08,
        sheen: 1,
        sheenColor: new THREE.Color('#f6d6ad'),
        sheenRoughness: 0.32,
        clearcoat: tier === 'high' ? 0.25 : 0,
        side: THREE.DoubleSide,
      }),
      knot: new THREE.MeshPhysicalMaterial({
        color: '#4a2414',
        roughness: 0.4,
        sheen: 0.8,
        sheenColor: new THREE.Color('#c58a57'),
      }),
      bead: new THREE.MeshStandardMaterial({ color: '#d2a466', metalness: 0.8, roughness: 0.25 }),
    }),
    [tier],
  )
  const knotGeo = useMemo(() => new THREE.TorusGeometry(7, 2.6, 12, 32), [])
  const beadGeo = useMemo(() => new THREE.SphereGeometry(3.4, 16, 12), [])

  const rebuild = () => {
    const el = tracks.ribbon.current
    if (!el || !mesh.current || !knots.current) return
    const rect = el.getBoundingClientRect()
    const root = el.parentElement
    const nums = root ? Array.from(root.querySelectorAll<HTMLElement>('.inv-step-num')) : []
    const w = size.width
    const h = size.height
    const cx = 0
    const nodesY = nums.map((num) => {
      const r = num.getBoundingClientRect()
      return r.top + r.height / 2 - rect.top
    })
    const key = `${Math.round(w)}x${Math.round(h)}:${nodesY.map((y) => Math.round(y)).join(',')}:${director.ribbon.version}`
    if (key === built.current.key) return
    built.current.key = key

    const toView = (x: number, y: number) => new THREE.Vector3(x, h / 2 - y, 0)
    const swing = Math.max(8, w * 0.3)
    const pts: THREE.Vector3[] = [toView(cx, 0)]
    let prevY = 0
    nodesY.forEach((y, i) => {
      pts.push(toView(cx + (i % 2 === 0 ? swing : -swing), (prevY + y) / 2))
      pts.push(toView(cx, y))
      prevY = y
    })
    pts.push(toView(cx + (nodesY.length % 2 === 0 ? swing : -swing), (prevY + h) / 2))
    pts.push(toView(cx, h - 2))

    mesh.current.geometry.dispose()
    mesh.current.geometry = buildRibbon(pts, Math.max(4, Math.min(8, w * 0.12)))

    built.current.fractions = nodesY.map((y) => y / Math.max(1, h))
    knots.current.children.forEach((child, i) => {
      const y = nodesY[i]
      child.visible = y !== undefined
      if (y !== undefined) child.position.set(cx, h / 2 - y, 6)
    })
  }

  const tick = useRef(0)
  useFrame((state) => {
    if (tick.current++ % 10 === 0) rebuild()
    const geo = mesh.current?.geometry
    const progress = Math.min(1, Math.max(0, director.ribbon.progress))
    if (geo?.index) {
      const tris = Math.floor(progress * SEGMENTS) * 6
      geo.setDrawRange(0, tris)
    }
    const t = state.clock.elapsedTime
    knots.current?.children.forEach((child, i) => {
      const f = built.current.fractions[i] ?? 2
      const k = Math.min(1, Math.max(0, (progress - f + 0.04) / 0.06))
      child.scale.setScalar(k)
      child.rotation.z = Math.sin(t * 0.8 + i) * 0.25
    })
  })

  return (
    <>
      <OrthographicCamera makeDefault position={[0, 0, 500]} near={1} far={2000} />
      <ambientLight intensity={0.55} color="#fff0e0" />
      <directionalLight position={[-0.6, 1, 0.9]} intensity={2.2} color="#fff3e2" />
      <directionalLight position={[0.8, -0.4, 0.5]} intensity={0.8} color="#ffc98f" />
      <StudioEnvironment />
      <mesh ref={mesh} material={mats.satin} frustumCulled={false}>
        <bufferGeometry />
      </mesh>
      <group ref={knots}>
        {Array.from({ length: 8 }, (_, i) => (
          <group key={i} visible={false}>
            <mesh geometry={knotGeo} material={mats.knot} rotation={[0.5, 0.3, 0]} />
            <mesh geometry={beadGeo} material={mats.bead} position={[0, 0, 4]} />
          </group>
        ))}
      </group>
    </>
  )
}
