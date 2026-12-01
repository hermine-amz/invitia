import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { PerspectiveCamera } from '@react-three/drei'
import * as THREE from 'three'
import { director } from '../director'
import { sealGeometry, waxMaterials } from './seal'
import { StudioEnvironment } from './Studio'

/**
 * RSVP confirmation: the guest's own wax seal is pressed onto the reply card.
 * director.seal.stamp 0 → 1: descend and turn, impact (squash + wax spreading), cooling glint.
 */

const clamp01 = (v: number) => Math.min(1, Math.max(0, v))
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3)

export function SealStampScene() {
  const geo = useMemo(() => sealGeometry(), [])
  const mats = useMemo(() => waxMaterials(), [])
  const seal = useRef<THREE.Group>(null)
  const pool = useRef<THREE.Mesh>(null)

  const poolGeo = useMemo(() => {
    const shape = new THREE.Shape()
    const steps = 72
    for (let i = 0; i <= steps; i++) {
      const a = (i / steps) * Math.PI * 2
      const r = 0.47 * (1 + 0.08 * Math.sin(a * 5 + 0.6) + 0.05 * Math.sin(a * 9 + 1.7))
      const x = Math.cos(a) * r
      const y = Math.sin(a) * r
      i === 0 ? shape.moveTo(x, y) : shape.lineTo(x, y)
    }
    return new THREE.ShapeGeometry(shape, 8)
  }, [])

  const poolMat = useMemo(() => {
    const m = mats.wax.clone()
    m.color = new THREE.Color('#6a2f15')
    m.roughness = 0.4
    return m
  }, [mats])

  useFrame(() => {
    const s = clamp01(director.seal.stamp)
    const descend = easeOut(clamp01(s / 0.55))
    const impact = clamp01((s - 0.55) / 0.15)
    const cool = clamp01((s - 0.7) / 0.3)
    const squash = impact > 0 && impact < 1 ? Math.sin(impact * Math.PI) * 0.2 : 0

    if (seal.current) {
      seal.current.visible = s > 0
      seal.current.position.z = (1 - descend) * 2.4 + 0.02
      seal.current.rotation.set(Math.PI / 2, (1 - descend) * 1.6, 0)
      seal.current.scale.set(1 + squash * 0.4, 1 - squash, 1 + squash * 0.4)
    }
    if (pool.current) {
      pool.current.visible = s > 0.55
      const spread = easeOut(impact)
      pool.current.scale.setScalar(0.55 + spread * 0.55 - cool * 0.04)
    }
    const glow = (1 - cool) * (s > 0.5 ? 0.5 : 0)
    mats.wax.emissiveIntensity = glow
    mats.stamped.emissiveIntensity = glow * 0.7
    poolMat.emissiveIntensity = glow * 0.6
  })

  return (
    <>
      <PerspectiveCamera makeDefault fov={30} near={0.05} far={20} position={[0, -0.75, 2.05]} onUpdate={(c) => c.lookAt(0, 0, 0)} />
      <ambientLight intensity={0.45} color="#ffe8d2" />
      <directionalLight position={[-2, 2.5, 4]} intensity={2.2} color="#fff3e4" />
      <directionalLight position={[2.5, -1, 1.5]} intensity={0.6} color="#f2c8a0" />
      <StudioEnvironment />
      <mesh ref={pool} geometry={poolGeo} material={poolMat} visible={false} />
      <group ref={seal} visible={false}>
        <mesh geometry={geo.body} material={mats.wax} />
        <mesh geometry={geo.face} material={mats.stamped} />
      </group>
    </>
  )
}
