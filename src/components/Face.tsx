// A procedurally drawn face. The same seed always draws the same person, so
// faces can come back days later for delayed recall without storing images.

function rng(seed: number) {
  let s = seed >>> 0 || 1
  return () => {
    s ^= s << 13
    s ^= s >>> 17
    s ^= s << 5
    return ((s >>> 0) % 10000) / 10000
  }
}

const pick = <T,>(r: () => number, arr: T[]) => arr[Math.floor(r() * arr.length)]

const SKIN = ['#f6d7c3', '#eac0a0', '#d9a37f', '#c68863', '#a96b47', '#8a5233', '#6b3d24', '#4f2c1a']
const HAIR = ['#1c1714', '#3b2a20', '#6a4a2f', '#a8743f', '#d9b36c', '#b24a2a', '#8b8b8b', '#e9e4dc', '#3c5fb4', '#9b3fa0']
const EYES = ['#3b2a20', '#4f7a3a', '#3a6ea5', '#6b5a3a', '#222']
const SHIRT = ['#d94f4f', '#3a7bd5', '#2f9e6e', '#e0a030', '#7b5cc4', '#333', '#e86fa6', '#1d8a99']

export function Face({ seed, size = 160 }: { seed: number; size?: number }) {
  const r = rng(seed)
  const skin = pick(r, SKIN)
  const hair = pick(r, HAIR)
  const eye = pick(r, EYES)
  const shirt = pick(r, SHIRT)
  const faceW = 50 + r() * 14
  const faceH = 62 + r() * 12
  const hairStyle = Math.floor(r() * 7) // 0 bald, 1 short, 2 long, 3 bun, 4 curly, 5 mohawk, 6 side part
  const beard = r() < 0.25 ? Math.floor(r() * 3) : -1 // 0 stubble, 1 full, 2 moustache
  const glasses = r() < 0.3 ? Math.floor(r() * 2) : -1 // 0 round, 1 square
  const hat = r() < 0.12
  const earrings = r() < 0.2
  const freckles = r() < 0.2
  const scar = r() < 0.08
  const brow = 2 + r() * 3
  const noseLen = 8 + r() * 10
  const mouthW = 12 + r() * 12
  const smile = r() * 8 - 2
  const eyeGap = 18 + r() * 6

  const cx = 100
  const cy = 100
  const top = cy - faceH
  const curls = Array.from({ length: 11 }, (_, i) => i)

  return (
    <svg viewBox="0 0 200 220" width={size} height={size * 1.1} role="img" aria-label="A face to remember">
      <rect x="0" y="0" width="200" height="220" rx="18" fill="var(--face-bg)" />
      {hairStyle === 2 && <rect x={cx - faceW - 8} y={top + 10} width={(faceW + 8) * 2} height={faceH * 1.7} rx="40" fill={hair} />}
      <path d={`M ${cx - 70} 220 Q ${cx} ${cy + faceH - 6} ${cx + 70} 220 Z`} fill={shirt} />
      <rect x={cx - 14} y={cy + faceH - 20} width="28" height="30" fill={skin} />
      <ellipse cx={cx - faceW} cy={cy} rx="9" ry="13" fill={skin} />
      <ellipse cx={cx + faceW} cy={cy} rx="9" ry="13" fill={skin} />
      {earrings && (
        <>
          <circle cx={cx - faceW} cy={cy + 15} r="4" fill="#f2c94c" />
          <circle cx={cx + faceW} cy={cy + 15} r="4" fill="#f2c94c" />
        </>
      )}
      <ellipse cx={cx} cy={cy} rx={faceW} ry={faceH} fill={skin} />
      {freckles &&
        [-1, 1].map((s) =>
          [0, 1, 2].map((k) => <circle key={`${s}${k}`} cx={cx + s * (eyeGap + 2 + k * 5)} cy={cy + 14 + (k % 2) * 4} r="1.6" fill="#9a5b3a" opacity="0.6" />),
        )}
      {scar && <path d={`M ${cx + eyeGap + 10} ${cy - 22} l 6 22`} stroke="#b0645a" strokeWidth="2.5" />}
      {hairStyle === 1 && <path d={`M ${cx - faceW} ${cy - 10} Q ${cx - faceW} ${top - 6} ${cx} ${top - 6} Q ${cx + faceW} ${top - 6} ${cx + faceW} ${cy - 10} Q ${cx} ${top + 10} ${cx - faceW} ${cy - 10} Z`} fill={hair} />}
      {hairStyle === 2 && <path d={`M ${cx - faceW - 4} ${cy} Q ${cx - faceW} ${top - 10} ${cx} ${top - 8} Q ${cx + faceW} ${top - 10} ${cx + faceW + 4} ${cy} Q ${cx + 10} ${top + 18} ${cx - faceW - 4} ${cy} Z`} fill={hair} />}
      {hairStyle === 3 && (
        <>
          <circle cx={cx} cy={top - 12} r="18" fill={hair} />
          <path d={`M ${cx - faceW} ${cy - 14} Q ${cx} ${top - 14} ${cx + faceW} ${cy - 14} Q ${cx} ${top + 8} ${cx - faceW} ${cy - 14} Z`} fill={hair} />
        </>
      )}
      {hairStyle === 4 &&
        curls.map((i) => {
          const a = Math.PI + (i / (curls.length - 1)) * Math.PI
          return <circle key={i} cx={cx + Math.cos(a) * faceW} cy={cy - 8 + Math.sin(a) * faceH} r="14" fill={hair} />
        })}
      {hairStyle === 5 && <rect x={cx - 8} y={top - 22} width="16" height="40" rx="6" fill={hair} />}
      {hairStyle === 6 && <path d={`M ${cx - faceW} ${cy - 6} Q ${cx - faceW + 4} ${top - 8} ${cx + 10} ${top - 4} Q ${cx + faceW + 2} ${top + 4} ${cx + faceW} ${cy - 8} Q ${cx + 20} ${top + 14} ${cx - 10} ${top + 22} Q ${cx - 30} ${top + 30} ${cx - faceW} ${cy - 6} Z`} fill={hair} />}
      {hat && <path d={`M ${cx - faceW - 14} ${top + 18} L ${cx + faceW + 14} ${top + 18} L ${cx + faceW - 6} ${top + 10} Q ${cx} ${top - 34} ${cx - faceW + 6} ${top + 10} Z`} fill="#5a3e2b" />}
      <path d={`M ${cx - eyeGap - 9} ${cy - 18} q 9 ${-brow} 18 0`} stroke={hair === '#e9e4dc' ? '#999' : hair} strokeWidth="3.5" fill="none" strokeLinecap="round" />
      <path d={`M ${cx + eyeGap - 9} ${cy - 18} q 9 ${-brow} 18 0`} stroke={hair === '#e9e4dc' ? '#999' : hair} strokeWidth="3.5" fill="none" strokeLinecap="round" />
      <ellipse cx={cx - eyeGap} cy={cy - 6} rx="7" ry="5" fill="#fff" />
      <ellipse cx={cx + eyeGap} cy={cy - 6} rx="7" ry="5" fill="#fff" />
      <circle cx={cx - eyeGap} cy={cy - 6} r="3.4" fill={eye} />
      <circle cx={cx + eyeGap} cy={cy - 6} r="3.4" fill={eye} />
      {glasses === 0 && (
        <g stroke="#222" strokeWidth="2.5" fill="none">
          <circle cx={cx - eyeGap} cy={cy - 6} r="11" />
          <circle cx={cx + eyeGap} cy={cy - 6} r="11" />
          <path d={`M ${cx - eyeGap + 11} ${cy - 6} L ${cx + eyeGap - 11} ${cy - 6}`} />
        </g>
      )}
      {glasses === 1 && (
        <g stroke="#222" strokeWidth="3" fill="none">
          <rect x={cx - eyeGap - 12} y={cy - 15} width="24" height="17" rx="3" />
          <rect x={cx + eyeGap - 12} y={cy - 15} width="24" height="17" rx="3" />
          <path d={`M ${cx - eyeGap + 12} ${cy - 7} L ${cx + eyeGap - 12} ${cy - 7}`} />
        </g>
      )}
      <path d={`M ${cx} ${cy - 2} L ${cx - 5} ${cy + noseLen} L ${cx + 3} ${cy + noseLen}`} stroke="rgba(0,0,0,0.35)" strokeWidth="2.2" fill="none" strokeLinecap="round" />
      {beard === 0 && <path d={`M ${cx - faceW + 8} ${cy + 10} Q ${cx} ${cy + faceH + 8} ${cx + faceW - 8} ${cy + 10}`} stroke={hair} strokeWidth="10" opacity="0.35" fill="none" />}
      {beard === 1 && <path d={`M ${cx - faceW + 4} ${cy + 4} Q ${cx - faceW + 8} ${cy + faceH + 14} ${cx} ${cy + faceH + 12} Q ${cx + faceW - 8} ${cy + faceH + 14} ${cx + faceW - 4} ${cy + 4} Q ${cx} ${cy + 40} ${cx - faceW + 4} ${cy + 4} Z`} fill={hair} />}
      {beard === 2 && <path d={`M ${cx - 16} ${cy + noseLen + 9} Q ${cx} ${cy + noseLen + 1} ${cx + 16} ${cy + noseLen + 9}`} stroke={hair} strokeWidth="6" fill="none" strokeLinecap="round" />}
      <path d={`M ${cx - mouthW / 2} ${cy + noseLen + 16} Q ${cx} ${cy + noseLen + 16 + smile} ${cx + mouthW / 2} ${cy + noseLen + 16}`} stroke="#7a2e2e" strokeWidth="3" fill="none" strokeLinecap="round" />
    </svg>
  )
}

export function randomSeed(): number {
  return Math.floor(Math.random() * 2 ** 31) + 1
}
