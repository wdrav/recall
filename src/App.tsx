import { useCallback, useEffect, useRef, useState } from 'react'
import type { AppData, DrillKind, SessionResult, Settings } from './storage'
import { DRILL_LABEL, TECHNIQUE_LABEL, dueReviews, empty, load, mergeData, nextReviewAt, sameData, save } from './storage'
import { WordsDrill } from './drills/WordsDrill'
import { NamesDrill } from './drills/NamesDrill'
import { NumbersDrill } from './drills/NumbersDrill'
import { MajorTrainer } from './drills/MajorTrainer'
import { NBackDrill } from './drills/NBackDrill'
import { Palaces } from './pages/Palaces'
import { Progress } from './pages/Progress'
import { Review } from './pages/Review'
import { Profile } from './pages/Profile'
import { signOut, syncCloud, watchAccount, type Account } from './cloud'
import { Card } from './components/ui'
import { installArrowNav } from './keyboardNav'

type Screen =
  | { name: 'home' }
  | { name: 'drill'; drill: DrillKind }
  | { name: 'palaces' }
  | { name: 'progress' }
  | { name: 'profile' }
  | { name: 'review'; sessionId: string; index: number }
  | { name: 'saved'; result: SessionResult }

const SECTIONS: { title: string; drills: { drill: DrillKind; blurb: string }[] }[] = [
  {
    title: 'Learn the basics',
    drills: [
      { drill: 'major', blurb: 'Learn which letter sound each digit stands for: 0 = s, 1 = t, 2 = n…' },
      { drill: 'words', blurb: 'Lists with the story link or your memory palace.' },
    ],
  },
  {
    title: 'Practice',
    drills: [
      { drill: 'names', blurb: 'Meet people, then they come back in a different order.' },
      { drill: 'numbers', blurb: 'Memorize long numbers with the number code.' },
    ],
  },
  {
    title: 'Focus',
    drills: [{ drill: 'nback', blurb: 'Match squares and letters from n turns back.' }],
  },
]


const DAY = 24 * 3600 * 1000

export default function App() {
  const [data, setData] = useState<AppData>(load)
  const [screen, setScreen] = useState<Screen>({ name: 'home' })
  const [confirmLeave, setConfirmLeave] = useState(false)
  const [playing, setPlaying] = useState(false)
  const [reviewChecked, setReviewChecked] = useState(false)

  useEffect(() => {
    setConfirmLeave(false)
    setReviewChecked(false)
  }, [screen])
  useEffect(() => {
    if (!confirmLeave) return
    const t = setTimeout(() => setConfirmLeave(false), 4000)
    return () => clearTimeout(t)
  }, [confirmLeave])

  useEffect(() => { save(data) }, [data])

  // Account sync. On sign-in this browser's data is merged with the account's; after that every
  // change, and every return to the tab, merges again so several devices stay in step.
  const [account, setAccount] = useState<Account | null>(null)
  const [syncState, setSyncState] = useState('')
  const accountRef = useRef(account)
  accountRef.current = account
  const dataRef = useRef(data)
  dataRef.current = data
  const syncedFor = useRef<string | null>(null)
  const inFlight = useRef<Promise<boolean> | null>(null)
  const again = useRef(false)
  useEffect(() => watchAccount((a) => setAccount((prev) => (prev?.id === a?.id ? prev : a))), [])

  /** One sync at a time; a request during a sync runs once more right after it. */
  const syncNow = useCallback((a: Account): Promise<boolean> => {
    if (inFlight.current) {
      again.current = true
      return inFlight.current
    }
    const run = async () => {
      let ok = false
      do {
        again.current = false
        const sent = dataRef.current
        try {
          setSyncState('syncing…')
          const merged = await syncCloud(a, sent, { firstLink: sent.owner !== a.id })
          if (accountRef.current?.id !== a.id) return false // signed out meanwhile
          const owned = { ...merged, owner: a.id }
          setData((cur) => {
            // Keep anything done in this tab while the sync was running.
            const next = cur === sent ? owned : { ...mergeData(cur, owned), owner: a.id }
            return sameData(next, cur) ? cur : next
          })
          setSyncState('synced')
          ok = true
        } catch (e) {
          setSyncState(`not synced: ${(e as Error).message}`)
          ok = false
        }
      } while (again.current && ok)
      return ok
    }
    inFlight.current = run().finally(() => { inFlight.current = null })
    return inFlight.current
  }, [])

  useEffect(() => {
    syncedFor.current = null
    if (!account) return
    // Data left in this browser by a different account must not be copied into this one.
    if (dataRef.current.owner && dataRef.current.owner !== account.id) {
      const fresh = empty()
      dataRef.current = fresh
      setData(fresh)
    }
    syncNow(account).then((ok) => {
      if (ok && accountRef.current?.id === account.id) syncedFor.current = account.id
    })
  }, [account, syncNow])

  // Save shortly after each change.
  useEffect(() => {
    if (!account || syncedFor.current !== account.id) return
    const t = setTimeout(() => void syncNow(account), 1200)
    return () => clearTimeout(t)
  }, [data, account, syncNow])

  // Pick up other devices' work when coming back to the tab or online, and retry failed saves.
  useEffect(() => {
    if (!account) return
    const wake = () => {
      if (document.visibilityState === 'visible') void syncNow(account)
    }
    document.addEventListener('visibilitychange', wake)
    window.addEventListener('online', wake)
    const t = setInterval(wake, 60_000)
    return () => {
      document.removeEventListener('visibilitychange', wake)
      window.removeEventListener('online', wake)
      clearInterval(t)
    }
  }, [account, syncNow])

  const handleSignOut = async () => {
    const a = accountRef.current
    if (a && !(await syncNow(a)) && !confirm("Your latest progress hasn't reached your account yet. Sign out anyway? It will be lost on this device.")) return
    syncedFor.current = null
    await signOut()
    setAccount(null)
    // The account keeps its data; this browser starts clean for whoever uses it next.
    const fresh = empty()
    dataRef.current = fresh
    setData(fresh)
    setSyncState('')
  }
  useEffect(() => installArrowNav(), [])
  useEffect(() => { window.scrollTo(0, 0) }, [screen])

  const home = () => setScreen({ name: 'home' })
  // Only ask before leaving while a round is under way (or a memory check, which is always a test).
  const inGame = (screen.name === 'review' && !reviewChecked) || (screen.name === 'drill' && playing)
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
  // A game is saved as soon as its score shows, then again (same id) when you press Done.
  const saveResult = (r: SessionResult) =>
    setData((d) => ({
      ...d,
      sessions: d.sessions.some((s) => s.id === r.id) ? d.sessions.map((s) => (s.id === r.id ? r : s)) : [...d.sessions, r],
    }))
  const addResult = (r: SessionResult) => {
    saveResult(r)
    setScreen({ name: 'saved', result: r })
  }
  // A memory check counts as soon as it's checked, so leaving afterwards loses nothing.
  const recordReview = (sessionId: string, index: number, score: number) =>
    setData((d) => ({
      ...d,
      sessions: d.sessions.map((s) =>
        s.id !== sessionId ? s : { ...s, reviews: s.reviews?.map((r, k) => (k === index ? { ...r, doneAt: r.doneAt ?? Date.now(), score } : r)) },
      ),
    }))
  const settings: Settings = data.settings ?? {}
  const setSettings = (patch: Settings) => setData((d) => ({ ...d, settings: { ...d.settings, ...patch }, settingsAt: Date.now() }))
  const lastNBack = [...data.sessions].reverse().find((s) => s.nback)
  const nbackStart = lastNBack?.nback?.nextN ?? 2
  const nbackProps = {
    startN: nbackStart,
    sound: settings.nbackSound ?? true,
    onSoundChange: (on: boolean) => setSettings({ nbackSound: on }),
  }

  const due = dueReviews(data)
  const next = nextReviewAt(data)
  const weekCount = data.sessions.filter((s) => s.at > Date.now() - 7 * DAY).length

  const lastFor = (drill: DrillKind) => [...data.sessions].reverse().find((s) => s.drill === drill)

  let body: React.ReactNode
  switch (screen.name) {
    case 'drill': {
      const props = { onDone: addResult, onSave: saveResult, onExit: home, onPlayingChange: setPlaying }
      body =
        screen.drill === 'words' ? <WordsDrill palaces={data.palaces} {...props} /> :
        screen.drill === 'names' ? <NamesDrill {...props} /> :
        screen.drill === 'numbers' ? <NumbersDrill {...props} /> :
        screen.drill === 'nback' ? <NBackDrill {...nbackProps} {...props} /> :
        <MajorTrainer {...props} />
      break
    }
    case 'palaces':
      body = <Palaces palaces={data.palaces} onChange={(palaces) => setData((d) => ({ ...d, palaces, palacesAt: Date.now() }))} onExit={home} />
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
              if (confirm(`Replace your current data with this backup (${parsed.sessions.length} sessions)?`)) {
                const now = Date.now()
                setData((d) => ({
                  version: 1,
                  sessions: parsed.sessions,
                  palaces: parsed.palaces?.length ? parsed.palaces : empty().palaces,
                  settings: parsed.settings,
                  owner: d.owner,
                  palacesAt: now,
                  settingsAt: now,
                  resetAt: now,
                }))
              }
            } catch {
              alert("That file doesn't look like a Recall backup.")
            }
          }}
        />
      )
      break
    case 'profile':
      body = <Profile data={data} account={account} syncState={syncState} onSignedIn={setAccount} onSignOut={handleSignOut} />
      break
    case 'review': {
      const session = data.sessions.find((s) => s.id === screen.sessionId)
      body = session ? (
        <Review
          session={session}
          index={screen.index}
          palaces={data.palaces}
          onExit={home}
          onCheck={(score) => {
            recordReview(session.id, screen.index, score)
            setReviewChecked(true)
          }}
          onDone={(score) => {
            recordReview(session.id, screen.index, score)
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
          {SECTIONS.map((section) => (
            <section key={section.title} className="tile-section">
              <h3 className="section-title">{section.title}</h3>
              <div className="tiles">
                {section.drills.map((d) => {
                  const last = lastFor(d.drill)
                  return (
                    <button key={d.drill} className={`tile${section.drills.length === 1 ? ' wide' : ''}`} onClick={() => setScreen({ name: 'drill', drill: d.drill })}>
                      <b>{DRILL_LABEL[d.drill]}</b>
                      <span className="small muted">{d.blurb}</span>
                      {last && <span className="small last">Last: {last.nback ? `${last.nback.maxN}-back` : `${last.score}/${last.total}`}</span>}
                    </button>
                  )
                })}
              </div>
            </section>
          ))}
          <div className="row">
            <button className="ghost" onClick={() => setScreen({ name: 'palaces' })}>Palaces</button>
            <button className="ghost" onClick={() => setScreen({ name: 'progress' })}>Progress</button>
            <button className="ghost" onClick={() => setScreen({ name: 'profile' })}>{account ? account.username : 'Profile'}</button>
          </div>
          <p className="muted small center-text">{weekCount} session{weekCount === 1 ? '' : 's'} this week</p>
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
        <a className="site-link" href="https://will.dravenstott.com" aria-label="will.dravenstott.com" title="will.dravenstott.com">w.</a>
      </header>
      <main>{body}</main>
      <div className="bottom">
        {screen.name === 'home' && (
          <details className="card">
            <summary>Coming next</summary>
            <ul className="small">
              <li>Mind maps, rebuilt as a step-by-step exercise</li>
              <li>Speeches and key points (a talk as a palace)</li>
              <li>Vocabulary and foreign words (keyword method)</li>
              <li>A first-day baseline test across every skill</li>
            </ul>
          </details>
        )}
        <footer className="muted small">Techniques inspired by <i>Unlimited Memory</i> by Kevin Horsley. Faces are AI-generated people who don't exist, from the <a href="https://github.com/SelfishGene/SFHQ-dataset">SFHQ dataset</a> (MIT licence).</footer>
      </div>
    </div>
  )
}
