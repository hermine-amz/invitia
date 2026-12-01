import * as THREE from 'three'

/**
 * Procedural textures drawn on 2D canvases: no image downloads, crisp on every screen,
 * and colours taken straight from the couple's outfits (ivory, champagne, caramel, cacao).
 */

const cache = new Map<string, THREE.Texture>()

function make(
  key: string,
  size: number,
  draw: (ctx: CanvasRenderingContext2D, size: number) => void,
  opts: { repeat?: number; srgb?: boolean } = {},
) {
  const hit = cache.get(key)
  if (hit) return hit
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')!
  draw(ctx, size)
  const tex = new THREE.CanvasTexture(canvas)
  if (opts.srgb !== false) tex.colorSpace = THREE.SRGBColorSpace
  if (opts.repeat) {
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping
    tex.repeat.set(opts.repeat, opts.repeat)
  }
  tex.anisotropy = 4
  cache.set(key, tex)
  return tex
}

// Deterministic pseudo-random so textures look identical on every visit.
function rng(seed: number) {
  let s = seed
  return () => {
    s = (s * 16807) % 2147483647
    return (s - 1) / 2147483646
  }
}

/** Cotton paper: warm ivory base, soft mottling and fine fibres. */
export function paperTexture() {
  return make('paper', 512, (ctx, n) => {
    const r = rng(7)
    ctx.fillStyle = '#f5ede2'
    ctx.fillRect(0, 0, n, n)
    for (let i = 0; i < 1400; i++) {
      ctx.fillStyle = `rgba(${150 + r() * 60},${120 + r() * 50},${90 + r() * 40},${0.025 + r() * 0.03})`
      ctx.beginPath()
      ctx.arc(r() * n, r() * n, 2 + r() * 14, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.lineCap = 'round'
    for (let i = 0; i < 900; i++) {
      const x = r() * n
      const y = r() * n
      const a = r() * Math.PI * 2
      const l = 3 + r() * 10
      ctx.strokeStyle = `rgba(${r() > 0.5 ? '255,255,255' : '160,125,95'},${0.08 + r() * 0.12})`
      ctx.lineWidth = 0.6
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l)
      ctx.stroke()
    }
  }, { repeat: 2 })
}

/** Greyscale version of the paper grain, used as a bump map. */
export function paperBump() {
  return make('paper-bump', 256, (ctx, n) => {
    const r = rng(11)
    const img = ctx.createImageData(n, n)
    for (let i = 0; i < n * n; i++) {
      const v = 120 + r() * 40
      img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v
      img.data[i * 4 + 3] = 255
    }
    ctx.putImageData(img, 0, 0)
  }, { repeat: 4, srgb: false })
}

function drawLeaf(ctx: CanvasRenderingContext2D, x: number, y: number, len: number, angle: number) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(angle)
  ctx.beginPath()
  ctx.moveTo(0, 0)
  ctx.bezierCurveTo(len * 0.35, -len * 0.32, len * 0.75, -len * 0.22, len, 0)
  ctx.bezierCurveTo(len * 0.75, len * 0.22, len * 0.35, len * 0.32, 0, 0)
  ctx.fill()
  ctx.restore()
}

/** Envelope liner: caramel paper printed with the jacket's vine, in a slightly darker tone. */
export function linerTexture() {
  return make('liner', 512, (ctx, n) => {
    const r = rng(23)
    const g = ctx.createLinearGradient(0, 0, n, n)
    g.addColorStop(0, '#b98457')
    g.addColorStop(1, '#a06c43')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, n, n)
    ctx.strokeStyle = 'rgba(70,36,18,0.32)'
    ctx.fillStyle = 'rgba(70,36,18,0.26)'
    ctx.lineWidth = 2
    for (let row = 0; row < 4; row++) {
      const baseY = (row + 0.5) * (n / 4)
      ctx.beginPath()
      for (let x = -20; x <= n + 20; x += 8) {
        const y = baseY + Math.sin((x / n) * Math.PI * 4 + row) * 14
        x === -20 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)
      }
      ctx.stroke()
      for (let x = 10; x < n; x += 34) {
        const y = baseY + Math.sin((x / n) * Math.PI * 4 + row) * 14
        const side = (x / 34) % 2 < 1 ? -1 : 1
        drawLeaf(ctx, x, y, 22 + r() * 8, side * (0.9 + r() * 0.4))
      }
    }
    for (let i = 0; i < 18; i++) {
      ctx.fillStyle = 'rgba(52,24,12,0.35)'
      ctx.beginPath()
      ctx.arc(r() * n, r() * n, 3.5, 0, Math.PI * 2)
      ctx.fill()
    }
  }, { repeat: 1 })
}

/**
 * Wax seal monogram as a height map: raised "P·J" inside a beaded ring with a laurel of
 * small leaves. Fonts come from the page (Cormorant Garamond), so callers should wait for
 * `document.fonts.ready` before the first call.
 */
export function monogramBump() {
  const fresh = !cache.has('monogram')
  const tex = make('monogram', 512, drawMonogram, { srgb: false })
  if (fresh && typeof document !== 'undefined' && document.fonts) {
    // Redraw in place once the serif is available (the first draw may use the fallback font).
    document.fonts.load('500 150px "Cormorant Garamond"').then(() => {
      const canvas = tex.image as HTMLCanvasElement
      drawMonogram(canvas.getContext('2d')!, canvas.width)
      tex.needsUpdate = true
    })
  }
  return tex
}

function drawMonogram(ctx: CanvasRenderingContext2D, n: number) {
  {
    const c = n / 2
    ctx.fillStyle = '#000'
    ctx.fillRect(0, 0, n, n)
    const blur = (px: number) => (ctx.filter = `blur(${px}px)`)

    blur(2)
    ctx.strokeStyle = '#d8d8d8'
    ctx.lineWidth = 10
    ctx.beginPath()
    ctx.arc(c, c, n * 0.43, 0, Math.PI * 2)
    ctx.stroke()

    ctx.fillStyle = '#bdbdbd'
    for (let i = 0; i < 44; i++) {
      const a = (i / 44) * Math.PI * 2
      ctx.beginPath()
      ctx.arc(c + Math.cos(a) * n * 0.385, c + Math.sin(a) * n * 0.385, 3.4, 0, Math.PI * 2)
      ctx.fill()
    }

    ctx.fillStyle = '#9d9d9d'
    for (const side of [-1, 1]) {
      for (let i = 0; i < 6; i++) {
        const a = Math.PI / 2 + side * (0.5 + i * 0.2)
        drawLeaf(ctx, c + Math.cos(a) * n * 0.3, c + Math.sin(a) * n * 0.3, 26, a + side * 1.9)
      }
    }

    blur(1.5)
    ctx.fillStyle = '#ffffff'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.font = `500 ${Math.round(n * 0.3)}px "Cormorant Garamond", Georgia, serif`
    ctx.fillText('P', c - n * 0.14, c - n * 0.02)
    ctx.fillText('J', c + n * 0.14, c - n * 0.02)
    ctx.beginPath()
    ctx.arc(c, c - n * 0.02, 7, 0, Math.PI * 2)
    ctx.fill()
    ctx.filter = 'none'
  }
}

/**
 * Amber resin leaf, like the appliqué on Jux's jacket: honey centre, darker rim and veins.
 * Used as colour map; its alpha cuts the leaf silhouette softly.
 */
export function leafTexture() {
  return make('leaf', 256, (ctx, n) => {
    ctx.clearRect(0, 0, n, n)
    const path = new Path2D()
    path.moveTo(n * 0.5, n * 0.02)
    path.bezierCurveTo(n * 0.86, n * 0.22, n * 0.84, n * 0.66, n * 0.5, n * 0.98)
    path.bezierCurveTo(n * 0.16, n * 0.66, n * 0.14, n * 0.22, n * 0.5, n * 0.02)
    const g = ctx.createRadialGradient(n * 0.48, n * 0.5, n * 0.04, n * 0.5, n * 0.5, n * 0.5)
    g.addColorStop(0, '#f0b77c')
    g.addColorStop(0.55, '#c9844a')
    g.addColorStop(1, '#7c4220')
    ctx.fillStyle = g
    ctx.fill(path)
    ctx.save()
    ctx.clip(path)
    ctx.strokeStyle = 'rgba(92,44,18,0.55)'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.moveTo(n * 0.5, n * 0.05)
    ctx.lineTo(n * 0.5, n * 0.96)
    ctx.stroke()
    ctx.lineWidth = 1.6
    for (let i = 1; i < 7; i++) {
      const y = n * (0.12 + i * 0.12)
      ctx.beginPath()
      ctx.moveTo(n * 0.5, y)
      ctx.quadraticCurveTo(n * 0.62, y - n * 0.05, n * 0.78, y - n * 0.11)
      ctx.moveTo(n * 0.5, y)
      ctx.quadraticCurveTo(n * 0.38, y - n * 0.05, n * 0.22, y - n * 0.11)
      ctx.stroke()
    }
    ctx.strokeStyle = 'rgba(255,226,180,0.55)'
    ctx.lineWidth = 4
    ctx.stroke(path)
    ctx.restore()
  })
}
