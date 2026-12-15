import { useEffect, useRef, useState } from 'react'
import type { AppData, DrillKind, SessionResult, Settings } from './storage'
import { DRILL_LABEL, TECHNIQUE_LABEL, dueReviews, load, nextReviewAt, save } from './storage'
import { WordsDrill } from './drills/WordsDrill'
import { NamesDrill } from './drills/NamesDrill'
import { NumbersDrill } from './drills/NumbersDrill'
import { MajorTrainer } from './drills/MajorTrainer'
import { NBackDrill } from './drills/NBackDrill'
import { Palaces } from './pages/Palaces'
import { Progress } from './pages/Progress'
import { Review } from './pages/Review'
import { Card } from './components/ui'

type Screen =
  | { name: 'home' }
  | { name: 'drill'; drill: DrillKind; warmedUp?: boolean }
  | { name: 'warmup'; drill: DrillKind }
  | { name: 'palaces' }
  | { name: 'progress' }
  | { name: 'review'; sessionId: string; index: number }
  | { name: 'saved'; result: SessionResult }

const DRILLS: { drill: DrillKind; blurb: string }[] = [
  { drill: 'names', blurb: 'Meet people, then they come back in a different order.' },
  { drill: 'major', blurb: 'Learn the digit-to-sound code until it is automatic.' },
  { drill: 'numbers', blurb: 'Memorize long numbers by turning them into pictures.' },
  { drill: 'words', blurb: 'Lists with the story link or your memory palace.' },
  { drill: 'nback', blurb: 'Focus training: match squares and letters from n turns back.' },
]

/** Drills the warm-up switch applies to: the ones that test remembering. */
const WARMUP_DRILLS: DrillKind[] = ['names', 'numbers', 'words']

const DAY = 24 * 3600 * 1000

export default function App() {
  const [data, setData] = useState<AppData>(load)
  const [screen, setScreen] = useState<Screen>({ name: 'home' })
  const [confirmLeave, setConfirmLeave] = useState(false)

  useEffect(() => {
    setConfirmLeave(false)
  }, [screen])
  useEffect(() => {
    if (!confirmLeave) return
    const t = setTimeout(() => setConfirmLeave(false), 4000)
    return () => clearTimeout(t)
  }, [confirmLeave])

  useEffect(() => { save(data) }, [data])
  useEffect(() => { window.scrollTo(0, 0) }, [screen])

  const home = () => setScreen({ name: 'home' })
  const inGame = screen.name === 'drill' || screen.name === 'review' || screen.name === 'warmup'
  // Back button and Esc share this. Mid-game it takes two presses, so a stray one doesn't throw away a round.
  const goBack = () => {
    if (screen.name === 'home') return
    if (inGame && !confirmLeave) {
      setConfirmLeave(true)
      return
    }
    home()
  }
  const goBackRef = useRef(goBack)
  goBackRef.current = goBack
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.repeat) goBackRef.current()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  const addResult = (r: SessionResult) => {
    const result = screen.name === 'drill' && screen.warmedUp ? { ...r, warmedUp: true } : r
    setData((d) => ({ ...d, sessions: [...d.sessions, result] }))
    setScreen({ name: 'saved', result })
  }
  const settings: Settings = data.settings ?? {}
  const setSettings = (patch: Settings) => setData((d) => ({ ...d, settings: { ...d.settings, ...patch } }))
  const lastNBack = [...data.sessions].reverse().find((s) => s.nback)
  const nbackStart = lastNBack?.nback?.nextN ?? 2
  const nbackProps = {
    startN: nbackStart,
    sound: settings.nbackSound ?? true,
    onSoundChange: (on: boolean) => setSettings({ nbackSound: on }),
  }
  const openDrill = (drill: DrillKind) =>
    setScreen(settings.warmup && WARMUP_DRILLS.includes(drill) ? { name: 'warmup', drill } : { name: 'drill', drill })

  const due = dueReviews(data)
  const next = nextReviewAt(data)
  const weekCount = data.sessions.filter((s) => s.at > Date.now() - 7 * DAY).length

  const lastFor = (drill: DrillKind) => [...data.sessions].reverse().find((s) => s.drill === drill)

  let body: React.ReactNode
  switch (screen.name) {
    case 'drill': {
      const props = { onDone: addResult, onExit: home }
      body =
        screen.drill === 'words' ? <WordsDrill palaces={data.palaces} {...props} /> :
        screen.drill === 'names' ? <NamesDrill {...props} /> :
        screen.drill === 'numbers' ? <NumbersDrill {...props} /> :
        screen.drill === 'nback' ? <NBackDrill {...nbackProps} {...props} /> :
        <MajorTrainer {...props} />
      break
    }
    case 'warmup': {
      const drill = screen.drill
      body = (
        <NBackDrill
          key={`warmup-${drill}`}
          warmup
          {...nbackProps}
          onExit={home}
          onSkip={() => setScreen({ name: 'drill', drill })}
          onDone={(r) => {
            setData((d) => ({ ...d, sessions: [...d.sessions, r] }))
            setScreen({ name: 'drill', drill, warmedUp: true })
          }}
        />
      )
      break
    }
    case 'palaces':
      body = <Palaces palaces={data.palaces} onChange={(palaces) => setData({ ...data, palaces })} onExit={home} />
      break
    case 'progress':
      body = (
        <Progress
          data={data}
          onExit={home}
          onExport={() => {
            const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
            const a = document.createElement('a')
            a.href = URL.createObjectURL(blob)
            a.download = `recall-backup-${new Date().toISOString().slice(0, 10)}.json`
            a.click()
          }}
          onImport={async (file) => {
            try {
              const parsed = JSON.parse(await file.text()) as AppData
              if (!Array.isArray(parsed.sessions)) throw new Error('bad file')
              if (confirm(`Replace your current data with this backup (${parsed.sessions.length} sessions)?`)) setData(parsed)
            } catch {
              alert("That file doesn't look like a Recall backup.")
            }
          }}
        />
      )
      break
    case 'review': {
      const session = data.sessions.find((s) => s.id === screen.sessionId)
      body = session ? (
        <Review
          session={session}
          index={screen.index}
          palaces={data.palaces}
          onExit={home}
          onDone={(score) => {
            setData((d) => ({
              ...d,
              sessions: d.sessions.map((s) =>
                s.id !== session.id ? s : { ...s, reviews: s.reviews?.map((r, k) => (k === screen.index ? { ...r, doneAt: Date.now(), score } : r)) },
              ),
            }))
            home()
          }}
        />
      ) : null
      break
    }
    case 'saved': {
      const r = screen.result
      body = (
        <div className="stack">
          <h2>Saved</h2>
          <Card>
            {r.nback ? (
              <p>
                <b>Dual n-back</b>: reached {r.nback.maxN}-back (average {r.nback.avgN}). Next time starts at {r.nback.nextN}-back.
              </p>
            ) : (
              <p>
                <b>{DRILL_LABEL[r.drill]}</b>, {TECHNIQUE_LABEL[r.technique].toLowerCase()}: {r.score}/{r.total}
                {r.warmedUp ? ' (after warm-up)' : ''}
              </p>
            )}
            {r.reviews && <p className="muted">I'll ask you about this again in 1 day and in 7 days, without showing it first. That's the real test.</p>}
          </Card>
          <div className="row">
            <button className="ghost" onClick={() => setScreen({ name: 'progress' })}>See progress</button>
            <button className="primary" onClick={home}>Home</button>
          </div>
        </div>
      )
      break
    }
    default:
      body = (
        <div className="stack">
          {due.length > 0 && (
            <Card className="due">
              <b>{due.length} memory check{due.length === 1 ? '' : 's'} due</b>
              <p className="small">Recall what you learned earlier, without looking. This is how you find out what actually stuck.</p>
              {due.slice(0, 5).map(({ session, index }) => (
                <button key={session.id + index} className="due-item" onClick={() => setScreen({ name: 'review', sessionId: session.id, index })}>
                  <span>{DRILL_LABEL[session.drill]} · {TECHNIQUE_LABEL[session.technique]}</span>
                  <span className="muted small">{session.reviews![index].label} · learned {new Date(session.at).toLocaleDateString()}</span>
                </button>
              ))}
            </Card>
          )}
          {due.length === 0 && next && (
            <p className="muted small center-text">Next memory check: {new Date(next).toLocaleString([], { weekday: 'short', hour: 'numeric', minute: '2-digit' })}</p>
          )}
          <div className="tiles">
            {DRILLS.map((d) => {
              const last = lastFor(d.drill)
              return (
                <button key={d.drill} className={`tile${d.drill === 'nback' ? ' wide' : ''}`} onClick={() => (d.drill === 'nback' ? setScreen({ name: 'drill', drill: 'nback' }) : openDrill(d.drill))}>
                  <b>{DRILL_LABEL[d.drill]}</b>
                  <span className="small muted">{d.blurb}</span>
                  {last && <span className="small last">Last: {last.nback ? `${last.nback.maxN}-back` : `${last.score}/${last.total}`}</span>}
                </button>
              )
            })}
          </div>
          <label className="switch card">
            <input type="checkbox" id="warmup" checked={!!settings.warmup} onChange={(e) => setSettings({ warmup: e.target.checked })} />
            <span>
              <b>Warm up first</b>
              <span className="small muted">2 minutes of dual n-back before Names, Numbers and Word lists. Progress compares your scores with and without it.</span>
            </span>
          </label>
          <div className="row">
            <button className="ghost" onClick={() => setScreen({ name: 'palaces' })}>Palaces</button>
            <button className="ghost" onClick={() => setScreen({ name: 'progress' })}>Progress</button>
          </div>
          <p className="muted small center-text">{weekCount} session{weekCount === 1 ? '' : 's'} this week</p>
          <details className="card">
            <summary>Coming next</summary>
            <ul className="small">
              <li>Mind maps, rebuilt as a step-by-step exercise</li>
              <li>Speeches and key points (a talk as a palace)</li>
              <li>Vocabulary and foreign words (keyword method)</li>
              <li>A first-day baseline test across every skill</li>
            </ul>
          </details>
        </div>
      )
  }

  return (
    <div className="app">
      <header>
        {screen.name !== 'home' && (
          <button
            className={`back${confirmLeave ? ' warn' : ''}`}
            aria-label="Back to home"
            onClick={goBack}
          >
            ← {confirmLeave ? 'Again to leave (tap or Esc)' : 'Back'}
          </button>
        )}
        <button className="brand" onClick={home}>Recall</button>
        {screen.name === 'home' && <span className="muted small">memory technique trainer</span>}
      </header>
      <main>{body}</main>
      <footer className="muted small">Techniques inspired by <i>Unlimited Memory</i> by Kevin Horsley, explained in our own words.</footer>
    </div>
  )
}
