import { useEffect, useRef, useState } from 'react'
import type { AppData } from '../storage'
import { Card } from '../components/ui'
import { cleanUsername, cloudEnabled, signIn, signUp, type Account } from '../cloud'

const DAY = 24 * 3600 * 1000
const WEEKS = 53

/** Local calendar date as YYYY-MM-DD (not UTC, so late-evening sessions count for the right day). */
function dayKey(t: number | Date): string {
  const d = new Date(t)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function startOfDay(t: number): Date {
  const d = new Date(t)
  d.setHours(0, 0, 0, 0)
  return d
}

function addDays(d: Date, n: number): Date {
  const x = new Date(d)
  x.setDate(x.getDate() + n)
  return x
}

/** Sessions plus finished memory checks, counted per day. */
function activityByDay(data: AppData): Map<string, number> {
  const counts = new Map<string, number>()
  const bump = (t: number) => counts.set(dayKey(t), (counts.get(dayKey(t)) ?? 0) + 1)
  for (const s of data.sessions) {
    bump(s.at)
    for (const r of s.reviews ?? []) if (r.doneAt) bump(r.doneAt)
  }
  return counts
}

function streaks(counts: Map<string, number>, now = Date.now()) {
  let longest = 0
  let run = 0
  const days = [...counts.keys()].sort()
  let prev: Date | null = null
  for (const k of days) {
    const d = new Date(k + 'T00:00:00')
    run = prev && Math.round((d.getTime() - prev.getTime()) / DAY) === 1 ? run + 1 : 1
    longest = Math.max(longest, run)
    prev = d
  }
  // Current streak: ends today, or yesterday if today has nothing yet.
  let current = 0
  let d = startOfDay(now)
  if (!counts.has(dayKey(d))) d = addDays(d, -1)
  while (counts.has(dayKey(d))) {
    current++
    d = addDays(d, -1)
  }
  return { current, longest }
}

const level = (n: number) => (n === 0 ? 0 : n === 1 ? 1 : n <= 3 ? 2 : n <= 5 ? 3 : 4)
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

export function Heatmap({ counts }: { counts: Map<string, number> }) {
  const scroller = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = scroller.current
    if (el) el.scrollLeft = el.scrollWidth
  }, [])

  const today = startOfDay(Date.now())
  // Columns are weeks starting Sunday; the last column holds today.
  const start = addDays(today, -today.getDay() - (WEEKS - 1) * 7)
  const weeks: Date[][] = []
  for (let w = 0; w < WEEKS; w++) weeks.push(Array.from({ length: 7 }, (_, i) => addDays(start, w * 7 + i)))

  return (
    <div className="heatmap-scroll" ref={scroller}>
      <div className="heatmap" role="img" aria-label="Practice activity over the last year">
        {weeks.map((days, w) => {
          const first = days[0]
          const label = w > 0 && first.getDate() <= 7 ? MONTHS[first.getMonth()] : ''
          return (
            <div className="hm-week" key={w}>
              <span className="hm-month">{label}</span>
              {days.map((d) => {
                if (d > today) return <span className="hm-day empty" key={d.getTime()} />
                const n = counts.get(dayKey(d)) ?? 0
                const date = d.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })
                return <span key={d.getTime()} className={`hm-day l${level(n)}`} title={`${n || 'No'} session${n === 1 ? '' : 's'} on ${date}`} />
              })}
            </div>
          )
        })}
      </div>
    </div>
  )
}

function AccountForm({ onSignedIn }: { onSignedIn: (a: Account) => void }) {
  const [mode, setMode] = useState<'in' | 'up'>('in')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      const u = cleanUsername(username)
      onSignedIn(mode === 'in' ? await signIn(u, password) : await signUp(u, password))
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="account-form" onSubmit={submit}>
      <label>
        <span className="small muted">Username</span>
        <input value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" autoCapitalize="none" spellCheck={false} required />
      </label>
      <label>
        <span className="small muted">Password</span>
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete={mode === 'in' ? 'current-password' : 'new-password'}
          minLength={mode === 'up' ? 8 : undefined}
          required
        />
      </label>
      {error && <p className="error small">{error}</p>}
      <div className="row">
        <button className="primary" type="submit" disabled={busy}>{busy ? '…' : mode === 'in' ? 'Sign in' : 'Create account'}</button>
        <button className="ghost" type="button" onClick={() => { setMode(mode === 'in' ? 'up' : 'in'); setError('') }}>
          {mode === 'in' ? 'New account' : 'I have one'}
        </button>
      </div>
      {mode === 'up' && <p className="small muted">3–20 lowercase letters, numbers or _. Password at least 8 characters. Your progress on this device is kept and synced.</p>}
    </form>
  )
}

export function Profile({ data, account, syncState, onSignedIn, onSignOut }: {
  data: AppData
  account: Account | null
  syncState: string
  onSignedIn: (a: Account) => void
  onSignOut: () => void
}) {
  const counts = activityByDay(data)
  const { current, longest } = streaks(counts)
  const yearAgo = Date.now() - 365 * DAY
  const yearTotal = [...counts.entries()].filter(([k]) => new Date(k + 'T00:00:00').getTime() > yearAgo).reduce((a, [, n]) => a + n, 0)

  return (
    <div className="stack">
      <h2>{account ? account.username : 'Profile'}</h2>
      <Card>
        <p className="small hm-summary">
          <b>{yearTotal}</b> session{yearTotal === 1 ? '' : 's'} in the last year
        </p>
        <Heatmap counts={counts} />
        <div className="hm-foot small muted">
          <span>Current streak <b>{current}</b> day{current === 1 ? '' : 's'}</span>
          <span>Longest <b>{longest}</b></span>
          <span className="hm-legend" aria-hidden>
            Less {[0, 1, 2, 3, 4].map((l) => <span key={l} className={`hm-day l${l}`} />)} More
          </span>
        </div>
      </Card>
      <Card>
        {!cloudEnabled ? (
          <p className="small muted account-note">Accounts aren't switched on yet. Your progress is saved in this browser.</p>
        ) : account ? (
          <div className="account-row">
            <span className="small">Signed in as <b>{account.username}</b> <span className="muted">· {syncState}</span></span>
            <button className="ghost" onClick={onSignOut}>Sign out</button>
          </div>
        ) : (
          <>
            <p className="small muted account-note">Sign in to keep your progress across devices. Without an account it stays in this browser.</p>
            <AccountForm onSignedIn={onSignedIn} />
          </>
        )}
      </Card>
    </div>
  )
}
