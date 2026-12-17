import { useRef, useState } from 'react'
import { PEGS } from '../data/major'
import type { SessionResult, Technique } from '../storage'
import { newId, withReviews } from '../storage'
import { Card, Choice, ScoreBanner, Technique as TechniqueBox, fmtTime, useElapsed } from '../components/ui'
import { useReportPlaying } from '../playing'

type NumTech = Extract<Technique, 'none' | 'major'>

function randomDigits(n: number) {
  return Array.from({ length: n }, () => Math.floor(Math.random() * 10)).join('')
}

function chunk(digits: string, size = 2) {
  return digits.match(new RegExp(`.{1,${size}}`, 'g')) ?? []
}

export function NumbersDrill({ onDone, onSave, onExit, onPlayingChange }: { onDone: (r: SessionResult) => void; onSave?: (r: SessionResult) => void; onExit: () => void; onPlayingChange?: (active: boolean) => void }) {
  const [length, setLength] = useState(12)
  const [tech, setTech] = useState<NumTech>('major')
  const [digits, setDigits] = useState<string | null>(null)
  const [finished, setFinished] = useState(false)
  const round = useRef<{ id: string; at: number } | null>(null)
  useReportPlaying(digits !== null && !finished, onPlayingChange)

  if (!digits) {
    return (
      <div className="stack">
        <h2>Numbers</h2>
        <TechniqueBox title="Numbers into pictures">
          <p>Digits are abstract, so the brain drops them. The fix: turn every pair of digits into an object using the <b>Major system</b> (see the code trainer), then link the objects in a story or put them in your memory palace.</p>
          <p><b>8 4 1 9 3 2</b> → <i>84 fire, 19 tuba, 32 moon</i> → a tuba on fire launched to the moon.</p>
          <p>Choose <b>Baseline</b> the first time to see your natural digit span (most people hold about 7).</p>
        </TechniqueBox>
        <Card>
          <label>Approach</label>
          <Choice<NumTech>
            value={tech}
            onChange={setTech}
            options={[
              { value: 'major', label: 'Major system' },
              { value: 'none', label: 'Baseline' },
            ]}
          />
          <label>Digits</label>
          <Choice value={length} onChange={setLength} options={[8, 12, 16, 20, 30, 40].map((n) => ({ value: n, label: String(n) }))} />
          <div className="row">
            <button className="ghost" onClick={onExit}>Back</button>
            <button className="primary" onClick={() => setDigits(randomDigits(length))}>Start</button>
          </div>
        </Card>
      </div>
    )
  }

  // The same id every time, so saving on Check and again on Done counts as one game.
  const build = (score: number, ms: number, notes: string[]): SessionResult => {
    round.current ??= { id: newId(), at: Date.now() }
    return withReviews({
      id: round.current.id,
      drill: 'numbers',
      technique: tech,
      at: round.current.at,
      score,
      total: digits.length,
      durationMs: ms,
      notes,
      payload: { kind: 'numbers', digits },
    })
  }

  return (
    <NumbersSession
      digits={digits}
      tech={tech}
      onCheck={(score, ms, notes) => {
        setFinished(true)
        onSave?.(build(score, ms, notes))
      }}
      onFinish={(score, ms, notes) => onDone(build(score, ms, notes))}
      onExit={onExit}
    />
  )
}

function NumbersSession({ digits, tech, onFinish, onCheck, onExit }: { digits: string; tech: NumTech; onFinish: (score: number, ms: number, notes: string[]) => void; onCheck: (score: number, ms: number, notes: string[]) => void; onExit: () => void }) {
  const [phase, setPhase] = useState<'study' | 'recall'>('study')
  const [story, setStory] = useState('')
  const [showPegs, setShowPegs] = useState(false)
  const elapsed = useElapsed(phase === 'study')
  const [studyMs, setStudyMs] = useState(0)

  if (phase === 'recall') return <NumbersRecall digits={digits} note={story} onSubmit={(s) => onFinish(s, studyMs, story ? [story] : [])} onCheck={(s) => onCheck(s, studyMs, story ? [story] : [])} onExit={onExit} />

  const pairs = chunk(digits)
  return (
    <div className="stack">
      <div className="progress-row">
        <span>Memorize {digits.length} digits</span>
        <span>{fmtTime(elapsed)}</span>
      </div>
      <Card className="study center">
        <div className="digits">
          {pairs.map((p, k) => (
            <span key={k} className="pair">
              {p}
              {showPegs && p.length === 2 && <small>{PEGS[p]}</small>}
            </span>
          ))}
        </div>
        {tech === 'major' && (
          <>
            <button className="link" onClick={() => setShowPegs(!showPegs)}>
              {showPegs ? 'Hide' : 'Show'} peg words (training wheels)
            </button>
            <label htmlFor="story">Your story (optional)</label>
            <textarea id="story" rows={3} value={story} onChange={(e) => setStory(e.target.value)} placeholder="e.g. a fire-breathing tuba blasts off to the moon…" />
          </>
        )}
      </Card>
      <div className="row">
        <button className="ghost" onClick={onExit}>Quit</button>
        <button className="primary" onClick={() => { setStudyMs(elapsed); setPhase('recall') }}>Hide it, test me</button>
      </div>
    </div>
  )
}

/** Scores digit by digit, in position, stopping credit at nothing: each correct position counts. */
export function NumbersRecall({ digits, note, onSubmit, onCheck, onExit, title = 'Type the number' }: { digits: string; note?: string; onSubmit: (score: number) => void; onCheck?: (score: number) => void; onExit: () => void; title?: string }) {
  const [answer, setAnswer] = useState('')
  const [checked, setChecked] = useState(false)
  const clean = answer.replace(/\D/g, '')
  const score = digits.split('').filter((d, k) => clean[k] === d).length

  return (
    <div className="stack">
      <h2>{title}</h2>
      <p className="muted">{digits.length} digits. Spaces are ignored.</p>
      {checked && <ScoreBanner score={score} total={digits.length} />}
      <Card>
        <input
          className="digits-input"
          inputMode="numeric"
          autoFocus
          disabled={checked}
          value={answer}
          onChange={(e) => setAnswer(e.target.value)}
          placeholder="84 19 32…"
        />
        {checked && (
          <div className="digits compare">
            {digits.split('').map((d, k) => (
              <span key={k} className={clean[k] === d ? 'ok' : 'miss'}>
                {d}
              </span>
            ))}
          </div>
        )}
        {checked && note && <p className="note">your story: {note}</p>}
      </Card>
      <div className="row">
        {!checked ? (
          <>
            <button className="ghost" onClick={onExit}>Quit</button>
            <button className="primary" onClick={() => { setChecked(true); onCheck?.(score) }}>Check</button>
          </>
        ) : (
          <button className="primary" onClick={() => onSubmit(score)}>Done</button>
        )}
      </div>
    </div>
  )
}
