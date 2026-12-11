import { useEffect, useState, type ReactNode } from 'react'

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`card ${className}`}>{children}</div>
}

export function Technique({ title, children }: { title: string; children: ReactNode }) {
  const [open, setOpen] = useState(true)
  return (
    <details className="technique" open={open} onToggle={(e) => setOpen((e.target as HTMLDetailsElement).open)}>
      <summary>How the technique works: {title}</summary>
      <div className="technique-body">{children}</div>
    </details>
  )
}

export function useElapsed(running: boolean) {
  const [start] = useState(() => Date.now())
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    if (!running) return
    const t = setInterval(() => setNow(Date.now()), 250)
    return () => clearInterval(t)
  }, [running])
  return now - start
}

export function fmtTime(ms: number) {
  const s = Math.round(ms / 1000)
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

export function Choice<T extends string | number>({
  value,
  options,
  onChange,
}: {
  value: T
  options: { value: T; label: string }[]
  onChange: (v: T) => void
}) {
  return (
    <div className="choice" role="radiogroup">
      {options.map((o) => (
        <button key={String(o.value)} role="radio" aria-checked={o.value === value} className={o.value === value ? 'on' : ''} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function ScoreBanner({ score, total, durationMs, children }: { score: number; total: number; durationMs?: number; children?: ReactNode }) {
  const pct = total ? Math.round((score / total) * 100) : 0
  return (
    <Card className="score">
      <div className="score-big">
        {score}
        <span>/{total}</span>
      </div>
      <div className="score-meta">
        {pct}% correct{durationMs !== undefined ? ` · ${fmtTime(durationMs)}` : ''}
      </div>
      {children}
    </Card>
  )
}
