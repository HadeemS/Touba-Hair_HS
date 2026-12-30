// Hair drawn in code, so the site has its own artwork until the salon adds photos.
const HAIR = ['#1d0610', '#2c0a18', '#3a1021']

function strand(kind, x, w, len) {
  const step = w * (kind === 'twist' ? 0.52 : 0.74)
  const out = []
  for (let i = 0, y = 0; y < len; i++, y += step) {
    const side = i % 2 ? 1 : -1
    out.push(
      kind === 'twist'
        ? `M${x - w * 0.42} ${y + w * 0.62}C${x - w * 0.5} ${y + w * 0.1} ${x + w * 0.2} ${y + w * 0.2} ${x + w * 0.42} ${y - w * 0.2}C${x + w * 0.56} ${y + w * 0.34} ${x - w * 0.1} ${y + w * 0.5} ${x - w * 0.42} ${y + w * 0.62}Z`
        : `M${x + side * w * 0.5} ${y - w * 0.3}C${x + side * w * 0.62} ${y + w * 0.5} ${x + side * w * 0.1} ${y + w * 0.95} ${x - side * w * 0.2} ${y + w * 1.02}C${x - side * w * 0.22} ${y + w * 0.4} ${x + side * w * 0.08} ${y - w * 0.12} ${x + side * w * 0.5} ${y - w * 0.3}Z`
    )
  }
  return out
}

export function Strand({ kind = 'braid', x, w, len, cuffs = [], tip = true, className, style }) {
  return (
    <g className={className} style={style}>
      <rect x={x - w * 0.3} y={-w} width={w * 0.6} height={len + w} rx={w * 0.3} fill={HAIR[0]} />
      {strand(kind, x, w, len).map((d, i) => (
        <path key={i} d={d} fill={HAIR[1 + (i % 2)]} stroke="#6d2a45" strokeWidth={w * 0.035} />
      ))}
      {tip && <path d={`M${x - w * 0.24} ${len + w * 0.5}q${w * 0.1} ${w * 1.4} ${w * 0.24} ${w * 1.9}q${w * 0.14} -${w * 0.5} ${w * 0.24} -${w * 1.9}Z`} fill={HAIR[1]} />}
      {cuffs.map((y) => (
        <g key={y}>
          <rect x={x - w * 0.56} y={len * y} width={w * 1.12} height={w * 0.62} rx={w * 0.16} fill="#d99a2b" />
          <rect x={x - w * 0.56} y={len * y + w * 0.1} width={w * 1.12} height={w * 0.12} fill="#ffe6a8" />
        </g>
      ))}
    </g>
  )
}

const CURTAIN = [
  [26, 34, 430, [0.55]], [72, 26, 560, []], [112, 40, 500, [0.3, 0.72]], [160, 28, 620, [0.6]], [204, 36, 540, []],
  [250, 44, 640, [0.42, 0.8]], [302, 28, 520, [0.66]], [342, 38, 600, []], [390, 30, 470, [0.5]], [430, 42, 580, [0.28, 0.7]], [480, 30, 520, []],
]
export const Curtain = () => (
  <svg className="curtain" viewBox="0 0 506 740" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
    {CURTAIN.map(([x, w, len, cuffs], i) => (
      <Strand key={i} kind={i % 4 === 3 ? 'twist' : 'braid'} x={x} w={w} len={len} cuffs={cuffs} className="sway" style={{ animationDelay: `${-i * 0.9}s`, transformOrigin: `${x}px 0px` }} />
    ))}
  </svg>
)

const LOOKS = {
  'Goddess Braids': ['braid', 4, 40, 1], Fulani: ['braid', 7, 22, 3], 'Micro Braids': ['braid', 18, 9, 0], Knotless: ['braid', 9, 18, 0],
  'Feed in': ['braid', 5, 32, 0], 'Senegalese twist': ['twist', 8, 21, 0], 'Lemonade Braids': ['braid', 8, 20, 1, -16], 'Passion twist': ['twist', 6, 28, 1],
  'Ghana Braids': ['braid', 4, 44, 0], Crochets: ['twist', 10, 17, 0], Retwist: ['twist', 11, 15, 1], 'Starter locs': ['twist', 14, 11, 0],
}
export const hasLook = (name) => !!LOOKS[name]
export function Look({ name }) {
  const [kind, n, w, cuffs, lean = 0] = LOOKS[name]
  return (
    <svg className="look" viewBox="0 0 200 250" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <g transform={`skewX(${lean})`}>
        {Array.from({ length: n + (lean ? 4 : 0) }, (_, i) => (
          <Strand key={i} kind={kind} x={((i + 0.5) * 200) / n} w={w} len={280} tip={false} cuffs={cuffs && i % 2 === (cuffs > 2 ? i % 2 : 1) ? [0.2 + ((i * 7) % 5) * 0.12, ...(cuffs > 2 ? [0.66] : [])] : []} />
        ))}
      </g>
    </svg>
  )
}
