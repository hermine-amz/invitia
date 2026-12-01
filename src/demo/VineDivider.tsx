/**
 * A hand-drawn vine that grows across the page between sections (DrawSVG, scrubbed by
 * ScrollTrigger in TraditionalDemo). It echoes the 3D vine around the hero portrait, so
 * the same motif visibly ties the invitation together.
 */

const W = 1200
const H = 120

function stemY(x: number, phase: number) {
  return H / 2 + Math.sin((x / W) * Math.PI * 3 + phase) * 22
}

export function VineDivider({ phase = 0 }: { phase?: number }) {
  let d = ''
  for (let x = 30; x <= W - 30; x += 12) {
    d += `${x === 30 ? 'M' : 'L'}${x} ${stemY(x, phase).toFixed(1)} `
  }

  const leaves: { x: number; y: number; angle: number; blossom: boolean }[] = []
  let i = 0
  for (let x = 90; x < W - 60; x += 64) {
    const y = stemY(x, phase)
    const slope = (stemY(x + 1, phase) - y) * (180 / Math.PI)
    const side = i % 2 === 0 ? -1 : 1
    leaves.push({ x, y, angle: slope + side * 58 + (side < 0 ? 180 : 0), blossom: i % 5 === 2 })
    i++
  }

  return (
    <div className="inv-vine-divider" aria-hidden="true">
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid meet">
        <path className="vine-stem" d={d} />
        {leaves.map((leaf, idx) => (
          <g key={idx} transform={`translate(${leaf.x} ${leaf.y}) rotate(${leaf.angle.toFixed(1)})`}>
            {leaf.blossom ? (
              <g className="vine-leaf vine-blossom">
                {[0, 72, 144, 216, 288].map((a) => (
                  <ellipse key={a} cx="0" cy="-6" rx="3.6" ry="6.5" transform={`rotate(${a})`} />
                ))}
                <circle className="vine-bead" r="2.4" />
              </g>
            ) : (
              <path className="vine-leaf" d="M0 0 C 7 -9, 20 -9, 28 0 C 20 9, 7 9, 0 0 Z" />
            )}
          </g>
        ))}
      </svg>
    </div>
  )
}
