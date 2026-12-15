import type { AppData, DrillKind, SessionResult, Technique } from '../storage'
import { DRILL_LABEL, TECHNIQUE_LABEL } from '../storage'
import { Card } from '../components/ui'

const pct = (s: { score: number; total: number }) => (s.total ? Math.round((s.score / s.total) * 100) : 0)

function Spark({ values }: { values: number[] }) {
  if (values.length < 2) return null
  const w = 160
  const h = 36
  const pts = values.map((v, k) => `${(k / (values.length - 1)) * w},${h - (v / 100) * h}`).join(' ')
  return (
    <svg width={w} height={h} className="spark" aria-label="Trend of recent scores">
      <polyline points={pts} fill="none" stroke="var(--accent)" strokeWidth="2" strokeLinejoin="round" />
    </svg>
  )
}

interface Group {
  drill: DrillKind
  technique: Technique
  sessions: SessionResult[]
}

export function Progress({ data, onExport, onImport, onExit }: { data: AppData; onExport: () => void; onImport: (file: File) => void; onExit: () => void }) {
  const groups = new Map<string, Group>()
  for (const s of data.sessions) {
    const key = `${s.drill}:${s.technique}`
    if (!groups.has(key)) groups.set(key, { drill: s.drill, technique: s.technique, sessions: [] })
    groups.get(key)!.sessions.push(s)
  }
  const list = [...groups.values()].sort((a, b) => a.drill.localeCompare(b.drill))

  // Baseline vs. technique per drill: the core "is this working?" question.
  const baselineFor = (drill: DrillKind) => {
    const b = groups.get(`${drill}:none`)
    if (!b) return undefined
    return Math.round(b.sessions.reduce((n, s) => n + pct(s), 0) / b.sessions.length)
  }

  const delayed = (sessions: SessionResult[], label: '1 day' | '7 days') => {
    const vals = sessions.flatMap((s) => s.reviews?.filter((r) => r.label === label && r.doneAt && r.score !== undefined).map((r) => (r.score! / s.total) * 100) ?? [])
    return vals.length ? Math.round(vals.reduce((a, b) => a + b, 0) / vals.length) : undefined
  }

  return (
    <div className="stack">
      <h2>Progress</h2>
      {list.length === 0 && <Card><p>No sessions yet. Do a drill or two and your numbers will show up here.</p></Card>}
      {list.map((g) => {
        const sorted = [...g.sessions].sort((a, b) => a.at - b.at)
        const first = sorted[0]
        const last = sorted[sorted.length - 1]
        const best = sorted.reduce((m, s) => (pct(s) > pct(m) ? s : m), first)
        const base = g.technique !== 'none' ? baselineFor(g.drill) : undefined
        const d1 = delayed(sorted, '1 day')
        const d7 = delayed(sorted, '7 days')
        const avgSec = sorted.reduce((n, s) => n + s.durationMs / Math.max(1, s.total), 0) / sorted.length / 1000
        if (g.drill === 'nback') return <NBackCard key="nback" sessions={sorted} />
        const avgPct = (xs: SessionResult[]) => Math.round(xs.reduce((n, s) => n + pct(s), 0) / xs.length)
        const warm = sorted.filter((s) => s.warmedUp)
        const cold = sorted.filter((s) => !s.warmedUp)
        return (
          <Card key={`${g.drill}:${g.technique}`}>
            <div className="row spread">
              <div>
                <b>{DRILL_LABEL[g.drill]}</b>
                <div className="muted small">{TECHNIQUE_LABEL[g.technique]} · {sorted.length} session{sorted.length === 1 ? '' : 's'}</div>
              </div>
              <Spark values={sorted.slice(-12).map(pct)} />
            </div>
            <div className="stats">
              <div><span>First</span><b>{first.score}/{first.total}</b></div>
              <div><span>Latest</span><b>{last.score}/{last.total}</b></div>
              <div><span>Best</span><b>{best.score}/{best.total}</b></div>
              <div><span>Study time</span><b>{avgSec.toFixed(1)}s/item</b></div>
              {g.drill !== 'major' && <div><span>After 1 day</span><b>{d1 !== undefined ? `${d1}%` : '—'}</b></div>}
              {g.drill !== 'major' && <div><span>After 7 days</span><b>{d7 !== undefined ? `${d7}%` : '—'}</b></div>}
            </div>
            {warm.length > 0 && cold.length > 0 && (
              <p className="small">
                With warm-up: <b>{avgPct(warm)}%</b> ({warm.length}) · without: <b>{avgPct(cold)}%</b> ({cold.length})
                {warm.length < 5 || cold.length < 5 ? <span className="muted"> · about 5 of each before this means much</span> : null}
              </p>
            )}
            {base !== undefined && (
              <p className="small">
                vs. your no-technique baseline ({base}%): <b className={pct(last) >= base ? 'ok-text' : 'miss-text'}>{pct(last) - base >= 0 ? '+' : ''}{pct(last) - base} points</b> on the latest session
              </p>
            )}
          </Card>
        )
      })}
      <Card>
        <b>Reading these numbers honestly</b>
        <p className="small muted">The 7-day number is the one that matters: it's real memory, not short-term cramming. Techniques get better with practice on the same kind of material, so expect names to improve from name drills and numbers from number drills, not everything at once.</p>
      </Card>
      <Card>
        <b>Your data</b>
        <p className="small muted">Everything is stored only in this browser. Export a backup now and then, or to move to another device.</p>
        <div className="row">
          <button className="ghost" onClick={onExport}>Export backup</button>
          <label className="button ghost">
            Import backup
            <input type="file" accept="application/json" hidden onChange={(e) => e.target.files?.[0] && onImport(e.target.files[0])} />
          </label>
        </div>
      </Card>
      <button className="ghost" onClick={onExit}>Back</button>
    </div>
  )
}

function NBackCard({ sessions }: { sessions: SessionResult[] }) {
  const stats = sessions.map((s) => s.nback!).filter(Boolean)
  const last = stats[stats.length - 1]
  const best = Math.max(...stats.map((x) => x.maxN))
  const top = Math.max(best, 4)
  const warmups = stats.filter((x) => x.warmup).length
  return (
    <Card>
      <div className="row spread">
        <div>
          <b>Dual n-back</b>
          <div className="muted small">
            Focus training · {stats.length} session{stats.length === 1 ? '' : 's'}
            {warmups ? `, ${warmups} as warm-ups` : ''}
          </div>
        </div>
        <Spark values={stats.slice(-12).map((x) => (x.avgN / top) * 100)} />
      </div>
      <div className="stats">
        <div><span>Highest level</span><b>{best}-back</b></div>
        <div><span>Latest average</span><b>{last.avgN}</b></div>
        <div><span>Next start</span><b>{last.nextN}-back</b></div>
      </div>
    </Card>
  )
}
