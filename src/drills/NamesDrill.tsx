import { useMemo, useRef, useState } from 'react'
import { randomSeed } from '../components/Face'
import { PersonFace } from '../components/Photo'
import { FACE_COUNT, FACE_TAGS } from '../data/faces'
import { looseMatch, sample, shuffle } from '../data/words'
import { FEMALE_NAMES, MALE_NAMES, UNISEX_NAMES, LAST_NAMES as L, JOBS as J } from '../data/names'
import type { Person, SessionResult } from '../storage'
import { newId, withReviews } from '../storage'
import { Card, Choice, ScoreBanner, Technique, fmtTime, useElapsed } from '../components/ui'
import { useReportPlaying } from '../playing'

type Level = 'first' | 'full' | 'job'

/** Pick distinct faces, roughly half women and half men, each with an unused name that fits. */
function pickFaces(count: number): { photo: number; first: string }[] {
  const byTag = (t: string) => shuffle(Array.from({ length: FACE_COUNT }, (_, i) => i).filter((i) => FACE_TAGS[i] === t))
  const women = byTag('f')
  const men = byTag('m')
  const either = byTag('x')
  const photos: number[] = []
  for (let k = 0; photos.length < count; k++) {
    const pool = either.length && Math.random() < 0.1 ? either : k % 2 ? women : men
    const next = pool.pop() ?? women.pop() ?? men.pop() ?? either.pop()
    if (next === undefined) break
    photos.push(next)
  }
  const names = { f: shuffle(FEMALE_NAMES), m: shuffle(MALE_NAMES), x: shuffle(UNISEX_NAMES) }
  return shuffle(photos).map((photo) => {
    const tag = FACE_TAGS[photo] as 'f' | 'm' | 'x'
    return { photo, first: names[tag].pop() ?? names.x.pop() ?? 'Sam' }
  })
}

export function NamesDrill({ onDone, onSave, onExit, onPlayingChange }: { onDone: (r: SessionResult) => void; onSave?: (r: SessionResult) => void; onExit: () => void; onPlayingChange?: (active: boolean) => void }) {
  const [count, setCount] = useState(6)
  const [level, setLevel] = useState<Level>('first')
  const [people, setPeople] = useState<Person[] | null>(null)
  const [finished, setFinished] = useState(false)
  const round = useRef<{ id: string; at: number } | null>(null)
  useReportPlaying(people !== null && !finished, onPlayingChange)

  if (!people) {
    return (
      <div className="stack">
        <h2>Names & faces</h2>
        <Technique title="Name → image → face">
          <p><b>1. Pay attention.</b> Most "forgotten" names were never heard properly. Say the name back.</p>
          <p><b>2. Turn the name into a picture.</b> Some are easy (Rosa → a rose, Wade → wading in water). For others use a sound-alike: Victor → a <i>victory</i> trophy, Priya → a <i>pry</i> bar.</p>
          <p><b>3. Find one standout feature</b> on the face: big glasses, a beard, curly hair, a scar.</p>
          <p><b>4. Glue the picture onto that feature, vividly.</b> Roses sprouting out of the curly hair. A pry bar levering the glasses off. For last names and jobs, add a second image to the scene.</p>
        </Technique>
        <Card>
          <label>How many people</label>
          <Choice value={count} onChange={setCount} options={[4, 6, 8, 12].map((n) => ({ value: n, label: String(n) }))} />
          <label>What to remember</label>
          <Choice<Level>
            value={level}
            onChange={setLevel}
            options={[
              { value: 'first', label: 'First name' },
              { value: 'full', label: 'Full name' },
              { value: 'job', label: 'Name + job' },
            ]}
          />
          <div className="row">
            <button className="ghost" onClick={onExit}>Back</button>
            <button
              className="primary"
              onClick={() => {
                const lasts = sample(L, count)
                const jobs = sample(J, count)
                setPeople(
                  pickFaces(count).map(({ photo, first }, k) => ({
                    seed: randomSeed(),
                    photo,
                    first,
                    last: level === 'full' ? lasts[k] : undefined,
                    job: level === 'job' ? jobs[k] : undefined,
                  })),
                )
              }}
            >
              Start
            </button>
          </div>
        </Card>
      </div>
    )
  }

  // The same id every time, so saving on Check and again on Done counts as one game.
  const build = (score: number, total: number, ms: number, notes: string[]): SessionResult => {
    round.current ??= { id: newId(), at: Date.now() }
    return withReviews({
      id: round.current.id,
      drill: 'names',
      technique: 'face-image',
      at: round.current.at,
      score,
      total,
      durationMs: ms,
      notes,
      payload: { kind: 'names', people },
    })
  }

  return (
    <NamesSession
      people={people}
      onCheck={(score, total, ms, notes) => {
        setFinished(true)
        onSave?.(build(score, total, ms, notes))
      }}
      onFinish={(score, total, ms, notes) => onDone(build(score, total, ms, notes))}
      onExit={onExit}
    />
  )
}

function NamesSession({ people, onFinish, onCheck, onExit }: { people: Person[]; onFinish: (score: number, total: number, ms: number, notes: string[]) => void; onCheck: (score: number, total: number, ms: number, notes: string[]) => void; onExit: () => void }) {
  const [i, setI] = useState(0)
  const [notes, setNotes] = useState(() => people.map(() => ''))
  const [phase, setPhase] = useState<'study' | 'recall'>('study')
  const elapsed = useElapsed(phase === 'study')
  const [studyMs, setStudyMs] = useState(0)

  if (phase === 'recall')
    return <NamesRecall people={people} notes={notes} onSubmit={(s, t) => onFinish(s, t, studyMs, notes)} onCheck={(s, t) => onCheck(s, t, studyMs, notes)} onExit={onExit} />

  const p = people[i]
  return (
    <div className="stack">
      <div className="progress-row">
        <span>Meet {i + 1} / {people.length}</span>
        <span>{fmtTime(elapsed)}</span>
      </div>
      <Card className="study center">
        <PersonFace person={p} size={200} />
        <div className="big-word">
          {p.first} {p.last}
        </div>
        {p.job && <div className="muted">{p.job}</div>}
        <label htmlFor="img">Feature + image</label>
        <textarea id="img" rows={2} placeholder="e.g. roses growing out of her curly hair" value={notes[i]} onChange={(e) => setNotes(notes.map((n, k) => (k === i ? e.target.value : n)))} />
      </Card>
      <div className="row">
        <button className="ghost" disabled={i === 0} onClick={() => setI(i - 1)}>Previous</button>
        {i < people.length - 1 ? (
          <button className="primary" onClick={() => setI(i + 1)}>Next person</button>
        ) : (
          <button className="primary" onClick={() => { setStudyMs(elapsed); setPhase('recall') }}>
            They're back. Test me
          </button>
        )}
      </div>
    </div>
  )
}

/** Counts each name part (first, last, job) as one point. Faces come back shuffled. */
export function NamesRecall({
  people,
  notes,
  onSubmit,
  onCheck,
  onExit,
  title = 'Who is this?',
}: {
  people: Person[]
  notes?: string[]
  onSubmit: (score: number, total: number) => void
  /** Called as soon as the answers are checked, so the result is kept even if you leave. */
  onCheck?: (score: number, total: number) => void
  onExit: () => void
  title?: string
}) {
  const order = useMemo(() => shuffle(people.map((_, k) => k)), [people])
  const [answers, setAnswers] = useState(() => people.map(() => ({ first: '', last: '', job: '' })))
  const [checked, setChecked] = useState(false)

  const marks = people.map((p, k) => ({
    first: looseMatch(answers[k].first, p.first),
    last: p.last ? looseMatch(answers[k].last, p.last) : undefined,
    job: p.job ? looseMatch(answers[k].job, p.job) : undefined,
  }))
  const total = people.reduce((n, p) => n + 1 + (p.last ? 1 : 0) + (p.job ? 1 : 0), 0)
  const score = marks.reduce((n, m) => n + (m.first ? 1 : 0) + (m.last ? 1 : 0) + (m.job ? 1 : 0), 0)
  const set = (k: number, field: 'first' | 'last' | 'job', v: string) => setAnswers(answers.map((a, j) => (j === k ? { ...a, [field]: v } : a)))

  return (
    <div className="stack">
      <h2>{title}</h2>
      {checked && <ScoreBanner score={score} total={total} />}
      <div className="faces-grid">
        {order.map((k) => {
          const p = people[k]
          const m = marks[k]
          const cls = (ok: boolean | undefined) => (checked ? (ok ? 'ok' : 'miss') : '')
          return (
            <Card key={k} className="center">
              <PersonFace person={p} size={130} />
              <input className={cls(m.first)} placeholder="First name" disabled={checked} value={answers[k].first} onChange={(e) => set(k, 'first', e.target.value)} autoCapitalize="words" autoCorrect="off" />
              {p.last && <input className={cls(m.last)} placeholder="Last name" disabled={checked} value={answers[k].last} onChange={(e) => set(k, 'last', e.target.value)} autoCapitalize="words" autoCorrect="off" />}
              {p.job && <input className={cls(m.job)} placeholder="Job" disabled={checked} value={answers[k].job} onChange={(e) => set(k, 'job', e.target.value)} autoCorrect="off" />}
              {checked && (
                <div className="answer">
                  {p.first} {p.last} {p.job ? `· ${p.job}` : ''}
                </div>
              )}
              {checked && notes?.[k] && <div className="note">your image: {notes[k]}</div>}
            </Card>
          )
        })}
      </div>
      <div className="row">
        {!checked ? (
          <>
            <button className="ghost" onClick={onExit}>Quit</button>
            <button className="primary" onClick={() => { setChecked(true); onCheck?.(score, total) }}>Check answers</button>
          </>
        ) : (
          <button className="primary" onClick={() => onSubmit(score, total)}>Done</button>
        )}
      </div>
    </div>
  )
}
