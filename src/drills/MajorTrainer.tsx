import { useState } from 'react'
import { MAJOR_CODE, PEGS, encodeWord } from '../data/major'
import type { SessionResult } from '../storage'
import { newId } from '../storage'
import { Card, Choice, ScoreBanner, Technique, useElapsed, fmtTime } from '../components/ui'

type Mode = 'digit-sound' | 'word-number' | 'number-word'
const ROUNDS = 15

const twoDigit = () => String(Math.floor(Math.random() * 100)).padStart(2, '0')

interface Q {
  prompt: string
  sub?: string
  check: (a: string) => boolean
  answer: string
}

function makeQuestion(mode: Mode): Q {
  if (mode === 'digit-sound') {
    const c = MAJOR_CODE[Math.floor(Math.random() * 10)]
    const accepted = c.sounds.split(',').map((s) => s.trim().replace(/^(soft|hard) /, ''))
    return {
      prompt: String(c.digit),
      sub: 'Type one of its sounds',
      check: (a) => accepted.includes(a.trim().toLowerCase()),
      answer: `${c.sounds} (${c.hint})`,
    }
  }
  if (mode === 'word-number') {
    const n = twoDigit()
    return { prompt: PEGS[n], sub: 'What number is this?', check: (a) => a.replace(/\D/g, '') === n, answer: n }
  }
  const n = twoDigit()
  return {
    prompt: n,
    sub: 'Type ANY word that encodes it (vowels, w, h, y are free)',
    check: (a) => /[a-z]/i.test(a) && encodeWord(a) === n,
    answer: `e.g. ${PEGS[n]}`,
  }
}

export function MajorTrainer({ onDone, onExit }: { onDone: (r: SessionResult) => void; onExit: () => void }) {
  const [mode, setMode] = useState<Mode | null>(null)
  const [pick, setPick] = useState<Mode>('digit-sound')

  if (!mode) {
    return (
      <div className="stack">
        <h2>Major system: numbers as sounds</h2>
        <Technique title="The code">
          <p>Each digit is a consonant <b>sound</b>. Vowels and w, h, y are free, so you can build a word around any number. 32 = m + n → <i>moon</i>. 941 = b + r + d → <i>bird</i>.</p>
          <p>It goes by <b>sound, not spelling</b>: "knife" is n-f = 28 (the k is silent), "phone" is f-n = 82.</p>
        </Technique>
        <Card>
          <table className="code-table">
            <tbody>
              {MAJOR_CODE.map((c) => (
                <tr key={c.digit}>
                  <td className="digit">{c.digit}</td>
                  <td>{c.sounds}</td>
                  <td className="muted">{c.hint}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
        <Card>
          <label>Drill</label>
          <Choice<Mode>
            value={pick}
            onChange={setPick}
            options={[
              { value: 'digit-sound', label: '1. Digit → sound' },
              { value: 'word-number', label: '2. Peg word → number' },
              { value: 'number-word', label: '3. Number → your word' },
            ]}
          />
          <p className="muted small">Work up the levels. Level 3 checks your word with a spelling-based approximation of how it sounds, so an odd word may be marked wrong when it's right.</p>
          <div className="row">
            <button className="ghost" onClick={onExit}>Back</button>
            <button className="primary" onClick={() => setMode(pick)}>Start {ROUNDS} rounds</button>
          </div>
        </Card>
        <details className="card">
          <summary>All 100 peg words (00–99)</summary>
          <div className="peg-grid">
            {Object.entries(PEGS).map(([n, w]) => (
              <span key={n}>
                <b>{n}</b> {w}
              </span>
            ))}
          </div>
        </details>
      </div>
    )
  }

  return <MajorRounds mode={mode} onDone={onDone} onExit={onExit} />
}

function MajorRounds({ mode, onDone, onExit }: { mode: Mode; onDone: (r: SessionResult) => void; onExit: () => void }) {
  const [round, setRound] = useState(0)
  const [q, setQ] = useState(() => makeQuestion(mode))
  const [answer, setAnswer] = useState('')
  const [feedback, setFeedback] = useState<null | { ok: boolean; answer: string }>(null)
  const [score, setScore] = useState(0)
  const [misses, setMisses] = useState<string[]>([])
  const done = round >= ROUNDS
  const elapsed = useElapsed(!done)
  const [finalMs, setFinalMs] = useState(0)

  if (done) {
    return (
      <div className="stack">
        <h2>Code drill done</h2>
        <ScoreBanner score={score} total={ROUNDS} durationMs={finalMs}>
          <p className="muted">{(finalMs / ROUNDS / 1000).toFixed(1)} s per answer. Speed matters here: the code needs to become automatic.</p>
        </ScoreBanner>
        {misses.length > 0 && (
          <Card>
            <b>Practise these:</b>
            <ul>{misses.map((m, k) => <li key={k}>{m}</li>)}</ul>
          </Card>
        )}
        <button
          className="primary"
          onClick={() =>
            onDone({ id: newId(), drill: 'major', technique: 'code', at: Date.now(), score, total: ROUNDS, durationMs: finalMs, notes: [mode] })
          }
        >
          Save result
        </button>
      </div>
    )
  }

  const submit = () => {
    if (feedback) {
      const next = round + 1
      setRound(next)
      if (next >= ROUNDS) setFinalMs(elapsed)
      setQ(makeQuestion(mode))
      setAnswer('')
      setFeedback(null)
      return
    }
    const ok = q.check(answer)
    if (ok) setScore(score + 1)
    else setMisses([...misses, `${q.prompt} → ${q.answer}`])
    setFeedback({ ok, answer: q.answer })
  }

  return (
    <div className="stack">
      <div className="progress-row">
        <span>Round {round + 1} / {ROUNDS}</span>
        <span>{fmtTime(elapsed)}</span>
      </div>
      <Card className="study center">
        <div className="big-word">{q.prompt}</div>
        <div className="muted">{q.sub}</div>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            submit()
          }}
        >
          <input
            autoFocus
            autoCapitalize="off"
            autoCorrect="off"
            autoComplete="off"
            inputMode={mode === 'word-number' ? 'numeric' : 'text'}
            value={answer}
            readOnly={!!feedback}
            onChange={(e) => setAnswer(e.target.value)}
          />
        </form>
        {feedback && (
          <div className={feedback.ok ? 'feedback ok' : 'feedback miss'}>
            {feedback.ok ? 'Correct' : 'Not quite'}: {feedback.answer}
            {mode === 'number-word' && answer && !feedback.ok && <div className="small">"{answer}" reads as {encodeWord(answer) || 'no digits'}</div>}
          </div>
        )}
      </Card>
      <div className="row">
        <button className="ghost" onClick={onExit}>Quit</button>
        <button className="primary" onClick={submit}>{feedback ? 'Next' : 'Check'}</button>
      </div>
    </div>
  )
}
