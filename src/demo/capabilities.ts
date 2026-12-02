/**
 * Decides how much 3D a device gets.
 *  - 'none': no WebGL, software rendering or data saver → the CSS/GSAP experience
 *            (fully featured, just flat). The OS "reduce motion" setting is deliberately
 *            not honoured: every guest gets the full invitation.
 *  - 'low' : phones and modest machines → fewer elements, no shadows, lower pixel ratio.
 *  - 'high': capable devices → full scenes, soft shadows, antialiasing.
 *
 * `?3d=off|low|high` overrides the decision (useful for QA on real devices).
 */
export type Tier = 'none' | 'low' | 'high'

function webglInfo(): { ok: boolean; software: boolean } {
  try {
    const canvas = document.createElement('canvas')
    const gl =
      (canvas.getContext('webgl2') as WebGLRenderingContext | null) ??
      (canvas.getContext('webgl') as WebGLRenderingContext | null)
    if (!gl) return { ok: false, software: false }
    const ext = gl.getExtension('WEBGL_debug_renderer_info')
    const renderer = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : ''
    gl.getExtension('WEBGL_lose_context')?.loseContext()
    return { ok: true, software: /swiftshader|llvmpipe|software|basic render/i.test(renderer) }
  } catch {
    return { ok: false, software: false }
  }
}

/** True when `?3d=low|high` explicitly asks for 3D (QA): no CSS fallback on a slow start. */
export function isTierForced(): boolean {
  if (typeof window === 'undefined') return false
  const override = new URLSearchParams(window.location.search).get('3d')
  return override === 'low' || override === 'high'
}

export function detectTier(): Tier {
  if (typeof window === 'undefined') return 'none'

  const override = new URLSearchParams(window.location.search).get('3d')
  if (override === 'off') return 'none'
  if (override === 'low' || override === 'high') return webglInfo().ok ? override : 'none'

  const nav = navigator as Navigator & {
    deviceMemory?: number
    connection?: { saveData?: boolean; effectiveType?: string }
  }
  if (nav.connection?.saveData || /(^|-)2g$/.test(nav.connection?.effectiveType ?? '')) return 'none'

  const gl = webglInfo()
  if (!gl.ok || gl.software) return 'none'

  const memory = nav.deviceMemory ?? 4
  const cores = nav.hardwareConcurrency ?? 4
  const coarse = window.matchMedia('(pointer: coarse)').matches

  // Phones and tablets (Android especially) always get the light tier: fewer elements,
  // no shadows, no MSAA. Their GPUs share memory with the video decoders.
  const android = /Android/i.test(navigator.userAgent)
  if (memory <= 2 || cores <= 2 || coarse || android) return 'low'
  return 'high'
}
