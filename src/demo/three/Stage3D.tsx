import { Suspense, useEffect, useRef, useState } from 'react'
import { Canvas, useThree } from '@react-three/fiber'
import { PerformanceMonitor, View } from '@react-three/drei'
import * as THREE from 'three'
import { director, tracks, type TrackName } from '../director'
import type { Tier } from '../capabilities'
import { EnvelopeScene } from './EnvelopeScene'
import { LeavesScene } from './LeavesScene'
import { RibbonScene } from './RibbonScene'
import { SealStampScene } from './SealStampScene'

export interface StageFlags {
  envelope: boolean
  hero: boolean
  seal: boolean
}

interface Stage3DProps {
  tier: Exclude<Tier, 'none'>
  flags: StageFlags
  onReady: () => void
  onLost: () => void
}

/**
 * Pauses the render loop entirely when none of the tracked areas are on screen
 * (or the tab is hidden), so the canvas costs nothing while the guest reads text.
 */
function LoopGate({ active }: { active: TrackName[] }) {
  const setFrameloop = useThree((s) => s.setFrameloop)
  const visible = useRef(new Set<Element>())

  useEffect(() => {
    const els = active.map((name) => tracks[name].current).filter(Boolean) as HTMLElement[]
    const apply = () => {
      const run = !document.hidden && visible.current.size > 0
      setFrameloop(run ? 'always' : 'never')
    }
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => (e.isIntersecting ? visible.current.add(e.target) : visible.current.delete(e.target)))
        apply()
      },
      { rootMargin: '120px 0px' },
    )
    els.forEach((el) => io.observe(el))
    document.addEventListener('visibilitychange', apply)
    return () => {
      io.disconnect()
      visible.current.clear()
      document.removeEventListener('visibilitychange', apply)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [setFrameloop])

  return null
}

export default function Stage3D({ tier, flags, onReady, onLost }: Stage3DProps) {
  const [dpr, setDpr] = useState(tier === 'high' ? 1.75 : 1.25)
  const readyOnce = useRef(false)

  // Pointer for parallax / tilt, normalised to -1..1.
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      director.pointer.x = (e.clientX / window.innerWidth) * 2 - 1
      director.pointer.y = -((e.clientY / window.innerHeight) * 2 - 1)
    }
    window.addEventListener('pointermove', onMove, { passive: true })
    return () => window.removeEventListener('pointermove', onMove)
  }, [])

  const active: TrackName[] = [
    ...(flags.envelope ? (['envelope'] as const) : []),
    ...(flags.hero ? (['hero'] as const) : []),
    'ribbon',
    ...(flags.seal ? (['seal'] as const) : []),
    'closing',
  ]
  const activeKey = active.join(',')

  return (
    <Canvas
      className="stage3d"
      style={{
        position: 'fixed',
        inset: 0,
        width: '100%',
        height: '100%',
        pointerEvents: 'none',
        zIndex: flags.envelope ? 61 : 25,
      }}
      dpr={[1, dpr]}
      shadows={tier === 'high' ? 'soft' : false}
      gl={{
        // Paper edges alias badly without MSAA; the low tier's lower pixel ratio pays for it.
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
        stencil: false,
      }}
      onCreated={({ gl }) => {
        gl.setClearColor(new THREE.Color('#000000'), 0)
        gl.toneMapping = THREE.ACESFilmicToneMapping
        gl.toneMappingExposure = 1.05
        gl.domElement.addEventListener('webglcontextlost', (event) => {
          event.preventDefault()
          onLost()
        })
        // Ready as soon as the context exists (the monogram redraws itself when fonts arrive).
        if (!readyOnce.current) {
          readyOnce.current = true
          window.setTimeout(onReady, 0)
        }
      }}
    >
      <PerformanceMonitor
        onDecline={() => setDpr((d) => Math.max(1, d - 0.25))}
        onIncline={() => setDpr((d) => Math.min(tier === 'high' ? 1.75 : 1.25, d + 0.25))}
      />
      {/* Keyed so the observer is rebuilt whenever the set of active views changes */}
      <LoopGate key={activeKey} active={active} />

      {flags.envelope && (
        <View track={tracks.envelope as React.MutableRefObject<HTMLElement>} index={1}>
          <Suspense fallback={null}>
            <EnvelopeScene tier={tier} />
          </Suspense>
        </View>
      )}
      {flags.hero && (
        <View track={tracks.hero as React.MutableRefObject<HTMLElement>} index={2}>
          <LeavesScene mode="hero" tier={tier} />
        </View>
      )}
      <View track={tracks.ribbon as React.MutableRefObject<HTMLElement>} index={3}>
        <RibbonScene tier={tier} />
      </View>
      {flags.seal && (
        <View track={tracks.seal as React.MutableRefObject<HTMLElement>} index={5}>
          <SealStampScene />
        </View>
      )}
      <View track={tracks.closing as React.MutableRefObject<HTMLElement>} index={6}>
        <LeavesScene mode="closing" tier={tier} />
      </View>
    </Canvas>
  )
}
