import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { PerspectiveCamera } from '@react-three/drei'
import * as THREE from 'three'
import { director } from '../director'
import type { Tier } from '../capabilities'
import { HERO_PORTRAIT_POSTER_JPG } from '../data'
import { linerTexture, paperBump, paperTexture } from './textures'
import { sealGeometry, waxMaterials } from './seal'
import { StudioEnvironment } from './Studio'

/** Portrait envelope, matching the portrait video waiting inside. */
const W = 2.3
const H = 3.3
const FLAP_DEPTH = H * 0.52
const CARD_W = 1.96
const CARD_H = 2.94
const CARD_RISE = 2.45
const SEAL_Y = H / 2 - FLAP_DEPTH + 0.06
const FOV = 30
/** Seal radius in world units, slightly enlarged for a comfortable touch target. */
const SEAL_RADIUS_PX_FACTOR = 0.36 * 1.25

const clamp01 = (v: number) => Math.min(1, Math.max(0, v))
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
const smooth = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}

/** Card face: the hero portrait on ivory stock, cropped to 2:3 so the video's burned-in icons never show. */
function useCardTexture() {
  const [texture, setTexture] = useState<THREE.CanvasTexture | null>(null)
  useEffect(() => {
    let alive = true
    const img = new Image()
    img.decoding = 'async'
    img.src = HERO_PORTRAIT_POSTER_JPG
    img.onload = () => {
      if (!alive) return
      const canvas = document.createElement('canvas')
      canvas.width = 800
      canvas.height = 1200
      const ctx = canvas.getContext('2d')!
      ctx.fillStyle = '#f6efe4'
      ctx.fillRect(0, 0, 800, 1200)
      // Source crop: x 12–660 (drops the icon column), y 30–1002 (drops the icon rows).
      const inset = 26
      ctx.drawImage(img, 12, 30, 648, 972, inset, inset, 800 - inset * 2, 1200 - inset * 2)
      ctx.strokeStyle = 'rgba(201,152,96,0.9)'
      ctx.lineWidth = 2
      ctx.strokeRect(inset + 10, inset + 10, 800 - (inset + 10) * 2, 1200 - (inset + 10) * 2)
      const tex = new THREE.CanvasTexture(canvas)
      tex.colorSpace = THREE.SRGBColorSpace
      tex.anisotropy = 8
      setTexture(tex)
    }
    return () => {
      alive = false
    }
  }, [])
  return texture
}

function Seal({ shadows }: { shadows: boolean }) {
  const geo = useMemo(() => sealGeometry(), [])
  const mats = useMemo(() => waxMaterials(), [])
  const whole = useRef<THREE.Group>(null)
  const pieces = useRef<(THREE.Group | null)[]>([])

  useFrame((state) => {
    const { warm, crack } = director.envelope
    const t = state.clock.elapsedTime
    const glow = warm * (0.45 + 0.1 * Math.sin(t * 9))
    mats.wax.emissiveIntensity = glow
    mats.stamped.emissiveIntensity = glow * 0.8
    mats.cut.emissiveIntensity = glow

    const broken = crack > 0.001
    if (whole.current) {
      whole.current.visible = !broken
      whole.current.scale.setScalar(1 + warm * 0.035 + warm * 0.01 * Math.sin(t * 14))
    }
    const gap = smooth(0, 0.22, crack) * 0.035
    const fall = clamp01((crack - 0.18) / 0.82)
    pieces.current.forEach((g, i) => {
      if (!g) return
      g.visible = broken
      const { dir } = geo.pieces[i]
      g.position.set(
        dir.x * (gap + fall * 0.55),
        Math.sin(fall * Math.PI) * 0.35,
        dir.z * (gap + fall * 0.55) + fall * fall * 2.8,
      )
      g.rotation.set(dir.z * fall * 2.4, (i - 1) * 0.7 * fall, -dir.x * fall * 2.4)
    })
  })

  return (
    <group position={[0, SEAL_Y, 0.075]} rotation={[Math.PI / 2, 0, 0]}>
      <group ref={whole}>
        <mesh geometry={geo.body} material={mats.wax} castShadow={shadows} />
        <mesh geometry={geo.face} material={mats.stamped} />
      </group>
      {geo.pieces.map((piece, i) => (
        <group key={i} ref={(el) => (pieces.current[i] = el)} visible={false}>
          <mesh geometry={piece.body} material={mats.wax} castShadow={shadows} />
          <mesh geometry={piece.face} material={mats.stamped} />
          <mesh geometry={piece.caps} material={mats.cut} />
        </group>
      ))}
    </group>
  )
}

export function EnvelopeScene({ tier }: { tier: Tier }) {
  const shadows = tier === 'high'
  const camera = useRef<THREE.PerspectiveCamera>(null)
  const root = useRef<THREE.Group>(null)
  const shell = useRef<THREE.Group>(null)
  const flap = useRef<THREE.Group>(null)
  const card = useRef<THREE.Group>(null)
  const size = useThree((s) => s.size)
  const cardTexture = useCardTexture()

  const mats = useMemo(() => {
    const paper = new THREE.MeshStandardMaterial({
      map: paperTexture(),
      bumpMap: paperBump(),
      bumpScale: 0.6,
      roughness: 0.88,
      color: '#ffffff',
    })
    const paperShade = paper.clone()
    paperShade.color = new THREE.Color('#f1e6d8')
    const liner = new THREE.MeshStandardMaterial({ map: linerTexture(), roughness: 0.8 })
    const linerBack = liner.clone()
    linerBack.side = THREE.BackSide
    const cardStock = new THREE.MeshStandardMaterial({
      color: '#f6efe4',
      roughness: 0.7,
      transparent: true,
    })
    const cardFace = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      roughness: 0.5,
      transparent: true,
    })
    return { paper, paperShade, liner, linerBack, cardStock, cardFace }
  }, [])

  useEffect(() => {
    if (!cardTexture) return
    mats.cardFace.map = cardTexture
    mats.cardFace.needsUpdate = true
  }, [cardTexture, mats])

  const geos = useMemo(() => {
    // Front pocket: side flaps reach the top corners; its V sits just above the flap tip,
    // so the closed flap covers the opening completely.
    const notchY = H / 2 - FLAP_DEPTH + 0.12
    const pocket = new THREE.Shape()
    pocket.moveTo(-W / 2, -H / 2)
    pocket.lineTo(W / 2, -H / 2)
    pocket.lineTo(W / 2, H / 2 - 0.004)
    pocket.lineTo(0, notchY)
    pocket.lineTo(-W / 2, H / 2 - 0.004)
    pocket.closePath()

    const bottom = new THREE.Shape()
    bottom.moveTo(-W / 2, -H / 2)
    bottom.lineTo(W / 2, -H / 2)
    bottom.quadraticCurveTo(0.35, -H * 0.12, 0, -H * 0.02)
    bottom.quadraticCurveTo(-0.35, -H * 0.12, -W / 2, -H / 2)

    const flapShape = new THREE.Shape()
    flapShape.moveTo(-W / 2, 0)
    flapShape.lineTo(W / 2, 0)
    flapShape.lineTo(0.16, -FLAP_DEPTH + 0.1)
    flapShape.quadraticCurveTo(0, -FLAP_DEPTH - 0.02, -0.16, -FLAP_DEPTH + 0.1)
    flapShape.closePath()

    return {
      back: new THREE.BoxGeometry(W, H, 0.02),
      liner: new THREE.PlaneGeometry(W - 0.02, H - 0.02),
      pocket: new THREE.ShapeGeometry(pocket, 24),
      bottom: new THREE.ShapeGeometry(bottom, 24),
      flap: new THREE.ShapeGeometry(flapShape, 24),
      card: new THREE.BoxGeometry(CARD_W, CARD_H, 0.012),
      face: new THREE.PlaneGeometry(CARD_W, CARD_H),
      floor: new THREE.PlaneGeometry(16, 16),
    }
  }, [])

  const target = useMemo(() => new THREE.Vector3(), [])
  const sealProbe = useMemo(() => new THREE.Vector3(), [])

  useFrame((state, dt) => {
    const e = director.envelope
    const t = state.clock.elapsedTime
    const cam = camera.current
    if (!cam || !root.current || !shell.current || !flap.current || !card.current) return

    const aspect = size.width / Math.max(1, size.height)
    const tanHalf = Math.tan(THREE.MathUtils.degToRad(FOV / 2))
    // Fit the envelope into the free band between the names (top) and the hint (bottom).
    const band = e.band
    const bandTop = band.bottom > band.top ? band.top : size.height * 0.28
    const bandBottom = band.bottom > band.top ? band.bottom : size.height * 0.86
    const bandPx = Math.max(160, bandBottom - bandTop)
    const fitH = (H * 1.22) / (2 * tanHalf * (bandPx / size.height))
    const fitW = (W * 1.3) / (2 * tanHalf * aspect)
    const z0 = Math.max(fitH, fitW)
    const restY = -((bandTop + bandBottom) / 2 - size.height / 2) * ((2 * z0 * tanHalf) / size.height)

    const push = ease(clamp01(e.push))
    const settle = 1 - push

    // Gentle float and pointer tilt, fading out as the camera pushes in.
    root.current.position.y = restY + Math.sin(t * 0.9) * 0.035 * settle
    root.current.rotation.x = THREE.MathUtils.lerp(
      root.current.rotation.x,
      (-0.1 + director.pointer.y * 0.07) * settle,
      Math.min(1, dt * 4),
    )
    root.current.rotation.y = THREE.MathUtils.lerp(
      root.current.rotation.y,
      director.pointer.x * 0.14 * settle,
      Math.min(1, dt * 4),
    )

    flap.current.rotation.x = -ease(clamp01(e.flap)) * Math.PI * 1.06
    const rise = ease(clamp01(e.card))
    card.current.position.y = rise * CARD_RISE
    card.current.position.z = 0.012 + rise * 0.05

    // The envelope drops away while the card holds still.
    shell.current.position.y = -push * push * 6
    shell.current.rotation.x = push * 0.35

    // Camera: from the framed envelope to the card landing exactly on the hero frame.
    const cardY = restY + CARD_RISE * rise
    const { cx, cy, h } = e.target
    const targetH = h > 0 ? h : size.height * 0.8
    const z1 = CARD_H / (2 * tanHalf * (targetH / size.height))
    const worldPerPx = (2 * z1 * tanHalf) / size.height
    const offX = (cx > 0 ? cx - size.width / 2 : 0) * worldPerPx
    const offY = (cy > 0 ? cy - size.height / 2 : 0) * worldPerPx
    cam.position.set(
      THREE.MathUtils.lerp(0, -offX, push),
      THREE.MathUtils.lerp(0, cardY + offY, push),
      THREE.MathUtils.lerp(z0, z1, push),
    )
    // Look straight ahead until the push, so the envelope sits exactly in the measured band.
    target.set(THREE.MathUtils.lerp(0, -offX, push), THREE.MathUtils.lerp(0, cardY + offY, push), 0)
    cam.lookAt(target)

    const fade = 1 - clamp01(e.fade)
    mats.cardFace.opacity = fade
    mats.cardStock.opacity = fade

    // Tell the DOM where the seal is, so the accessible hit area sits exactly on it.
    root.current.updateMatrixWorld()
    sealProbe.set(0, SEAL_Y, 0.15)
    root.current.localToWorld(sealProbe)
    const distance = cam.position.distanceTo(sealProbe)
    sealProbe.project(cam)
    const pxPerWorld = size.height / (2 * distance * tanHalf)
    e.seal.x = (sealProbe.x * 0.5 + 0.5) * size.width
    e.seal.y = (-sealProbe.y * 0.5 + 0.5) * size.height
    e.seal.r = SEAL_RADIUS_PX_FACTOR * pxPerWorld
  })

  return (
    <>
      <PerspectiveCamera ref={camera} makeDefault fov={FOV} near={0.05} far={60} position={[0, 0, 12]} />
      <ambientLight intensity={0.45} color="#ffe8d2" />
      <directionalLight
        position={[-2.6, 3.6, 5.5]}
        intensity={2.1}
        color="#fff3e4"
        castShadow={shadows}
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
        shadow-camera-left={-3}
        shadow-camera-right={3}
        shadow-camera-top={3.5}
        shadow-camera-bottom={-3.5}
      />
      <directionalLight position={[3, -1.5, 3]} intensity={0.55} color="#f2c8a0" />
      <StudioEnvironment />

      <group ref={root}>
        {shadows && (
          <mesh geometry={geos.floor} position={[0, 0, -0.08]} receiveShadow>
            <shadowMaterial transparent opacity={0.22} />
          </mesh>
        )}

        <group ref={shell}>
          <mesh geometry={geos.back} material={mats.paper} position={[0, 0, -0.011]} castShadow={shadows} />
          <mesh geometry={geos.liner} material={mats.liner} position={[0, 0, 0.0005]} receiveShadow={shadows} />
          <mesh geometry={geos.pocket} material={mats.paper} position={[0, 0, 0.034]} castShadow={shadows} receiveShadow={shadows} />
          <mesh geometry={geos.bottom} material={mats.paperShade} position={[0, 0, 0.038]} receiveShadow={shadows} />
          <group ref={flap} position={[0, H / 2, 0.042]}>
            <mesh geometry={geos.flap} material={mats.paper} castShadow={shadows} receiveShadow={shadows} />
            <mesh geometry={geos.flap} material={mats.linerBack} />
          </group>
          <Seal shadows={shadows} />
        </group>

        <group ref={card} position={[0, 0, 0.012]}>
          <mesh geometry={geos.card} material={mats.cardStock} castShadow={shadows} />
          <mesh geometry={geos.face} material={mats.cardFace} position={[0, 0, 0.0065]} />
        </group>
      </group>
    </>
  )
}
