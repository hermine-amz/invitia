import { Environment, Lightformer } from '@react-three/drei'

/**
 * Warm studio reflections for glossy wax, satin and resin, built from a few light panels
 * (no HDR download). Rendered once per view.
 */
export function StudioEnvironment() {
  return (
    <Environment resolution={64} frames={1}>
      <Lightformer form="rect" intensity={2.4} color="#fff1df" position={[0, 3, 4]} scale={[7, 2.5, 1]} />
      <Lightformer
        form="rect"
        intensity={1.3}
        color="#e9b98a"
        position={[-4, 0.5, 2]}
        rotation-y={Math.PI / 2}
        scale={[4, 4, 1]}
      />
      <Lightformer form="ring" intensity={1.6} color="#ffd9ad" position={[3, 2, 3]} scale={1.6} />
      <Lightformer
        form="rect"
        intensity={0.6}
        color="#7a4a2a"
        position={[0, -3, 2]}
        rotation-x={-Math.PI / 2}
        scale={[8, 3, 1]}
      />
    </Environment>
  )
}
