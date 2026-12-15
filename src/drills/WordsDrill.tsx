import { useMemo, useState } from 'react'
import { ABSTRACT_WORDS, CONCRETE_WORDS, looseMatch, sample } from '../data/words'
import type { Palace, SessionResult, Technique } from '../storage'
import { newId, withReviews } from '../storage'
import { Card, Choice, ScoreBanner, Technique as TechniqueBox, fmtTime, useElapsed } from '../components/ui'

type WordTech = Extract<Technique, 'none' | 'link' | 'palace'>

interface Props {
  palaces: Palace[]
  onDone: (r: SessionResult) => void
  onExit: () => void
}

export function WordsDrill({ palaces, onDone, onExit }: Props) {
  const [tech, setTech] = useState<WordTech>('link')
  const [count, setCount] = useState(10)
  const [abstract, setAbstract] = useState(false)
  const [palaceId, setPalaceId] = useState(palaces[0]?.id)
  const [words, setWords] = useState<string[] | null>(null)
  const palace = palaces.find((p) => p.id === palaceId) ?? palaces[0]
  const maxCount = tech === 'palace' ? Math.min(20, palace?.loci.length ?? 10) : 20

  if (!words) {
    return (
      <div className="stack">
        <h2>Word lists</h2>
        <TechniqueBox title={tech === 'palace' ? 'Memory palace' : tech === 'link' ? 'Story link' : 'Baseline'}>
          {tech === 'link' && (
            <>
              <p>Turn each word into a picture, then make each picture <b>crash into</b> the next one. A kite gets tangled in a cactus, the cactus pops a balloon, the balloon carries off a goat…</p>
              <p>Make every link <b>exaggerated</b>, <b>moving</b> and full of <b>senses</b> (sound, smell, texture). Boring images fade; ridiculous ones stick. To recall, start at the first picture and follow the chain.</p>
            </>
          )}
          {tech === 'palace' && (
            <>
              <p>Walk a route you already know well. At each stop (a <i>locus</i>), leave a vivid picture of the word <b>interacting</b> with that spot: a lobster snapping at your front door, honey oozing from your coat hooks.</p>
              <p>To recall, walk the route again in your mind and look at each spot. Your sense of place does the remembering. Edit your route under <b>Palaces</b> so the stops are places you can actually picture.</p>
            </>
          )}
          {tech === 'none' && <p>Memorize the list however you normally would. This gives you a baseline to compare the techniques against, so do it once or twice early on.</p>}
        </TechniqueBox>
        <Card>
          <label>Technique</label>
          <Choice<WordTech>
            value={tech}
            onChange={setTech}
            options={[
              { value: 'link', label: 'Story link' },
              { value: 'palace', label: 'Memory palace' },
              { value: 'none', label: 'Baseline' },
            ]}
          />
          {tech === 'palace' && palaces.length > 1 && (
            <>
              <label>Palace</label>
              <select value={palaceId} onChange={(e) => setPalaceId(e.target.value)}>
                {palaces.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.loci.length} stops)
                  </option>
                ))}
              </select>
            </>
          )}
          <label>How many words</label>
          <Choice
            value={Math.min(count, maxCount)}
            onChange={setCount}
            options={[5, 10, 15, 20].filter((n) => n <= maxCount).map((n) => ({ value: n, label: String(n) }))}
          />
          <label>Word type</label>
          <Choice
            value={abstract ? 'a' : 'c'}
            onChange={(v) => setAbstract(v === 'a')}
            options={[
              { value: 'c', label: 'Objects (easier)' },
              { value: 'a', label: 'Abstract (harder)' },
            ]}
          />
          <div className="row">
            <button className="ghost" onClick={onExit}>Back</button>
            <button className="primary" onClick={() => setWords(sample(abstract ? ABSTRACT_WORDS : CONCRETE_WORDS, Math.min(count, maxCount)))}>
              Start
            </button>
          </div>
        </Card>
      </div>
    )
  }

  return (
    <WordsSession
      words={words}
      technique={tech}
      loci={tech === 'palace' ? palace.loci : undefined}
      onFinish={(score, durationMs, notes) =>
        onDone(
          withReviews({
            id: newId(),
            drill: 'words',
            technique: tech,
            at: Date.now(),
            score,
            total: words.length,
            durationMs,
            notes,
            payload: { kind: 'words', words, technique: tech, palaceId: tech === 'palace' ? palace.id : undefined },
          }),
        )
      }
      onExit={onExit}
    />
  )
}

function WordsSession({
  words,
  technique,
  loci,
  onFinish,
  onExit,
}: {
  words: string[]
  technique: WordTech
  loci?: string[]
  onFinish: (score: number, ms: number, notes: string[]) => void
  onExit: () => void
}) {
  const [i, setI] = useState(0)
  const [notes, setNotes] = useState<string[]>(() => words.map(() => ''))
  const [phase, setPhase] = useState<'study' | 'recall'>('study')
  const elapsed = useElapsed(phase === 'study')
  const [studyMs, setStudyMs] = useState(0)

  if (phase === 'recall') {
    return (
      <WordsRecall
        words={words}
        loci={loci}
        ordered={technique !== 'none'}
        onSubmit={(score) => onFinish(score, studyMs, notes)}
        onExit={onExit}
        notes={notes}
      />
    )
  }

  const word = words[i]
  return (
    <div className="stack">
      <div className="progress-row">
        <span>Study {i + 1} / {words.length}</span>
        <span>{fmtTime(elapsed)}</span>
      </div>
      <Card className="study">
        {loci && <div className="locus">Stop {i + 1}: {loci[i]}</div>}
        <div className="big-word">{word}</div>
        {technique !== 'none' && (
          <>
            <label htmlFor="img">
              {technique === 'palace' ? `Your image of "${word}" at ${loci?.[i]}` : i === 0 ? `Your opening image for "${word}"` : `How does "${words[i - 1]}" crash into "${word}"?`}
            </label>
            <textarea
              id="img"
              rows={2}
              placeholder="Optional, but writing it makes you commit to a picture"
              value={notes[i]}
              onChange={(e) => setNotes(notes.map((n, k) => (k === i ? e.target.value : n)))}
            />
          </>
        )}
      </Card>
      <div className="row">
        <button className="ghost" disabled={i === 0} onClick={() => setI(i - 1)}>Previous</button>
        {i < words.length - 1 ? (
          <button className="primary" onClick={() => setI(i + 1)}>Next</button>
        ) : (
          <button
            className="primary"
            onClick={() => {
              setStudyMs(elapsed)
              setPhase('recall')
            }}
          >
            I'm ready, test me
          </button>
        )}
      </div>
    </div>
  )
}

export function WordsRecall({
  words,
  loci,
  ordered,
  notes,
  onSubmit,
  onExit,
  title = 'Recall',
}: {
  words: string[]
  loci?: string[]
  ordered: boolean
  notes?: string[]
  onSubmit: (score: number) => void
  onExit: () => void
  title?: string
}) {
  const [answers, setAnswers] = useState<string[]>(() => words.map(() => ''))
  const [checked, setChecked] = useState(false)

  const results = useMemo(() => {
    if (ordered) return words.map((w, k) => looseMatch(answers[k], w))
    // Free recall: any order, each target counted once.
    const used = new Set<number>()
    const hit = words.map(() => false)
    answers.forEach((a) => {
      const k = words.findIndex((w, idx) => !used.has(idx) && looseMatch(a, w))
      if (k >= 0) {
        used.add(k)
        hit[k] = true
      }
    })
    return hit
  }, [answers, words, ordered])
  const score = results.filter(Boolean).length

  return (
    <div className="stack">
      <h2>{title}</h2>
      <p className="muted">
        {loci ? 'Walk your route. What did you leave at each stop?' : ordered ? 'Follow your story from the start. Order counts.' : 'Write every word you remember, in any order.'}
      </p>
      {checked && <ScoreBanner score={score} total={words.length} />}
      <Card>
        <ol className="recall-list">
          {words.map((w, k) => (
            <li key={k} className={checked ? (results[k] ? 'ok' : 'miss') : ''}>
              {loci && <span className="locus-sm">{loci[k]}</span>}
              <input
                autoCapitalize="off"
                autoCorrect="off"
                autoComplete="off"
                spellCheck={false}
                autoFocus={k === 0}
                disabled={checked}
                value={answers[k]}
                onChange={(e) => setAnswers(answers.map((a, j) => (j === k ? e.target.value : a)))}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    const next = (e.currentTarget.closest('li')?.nextElementSibling?.querySelector('input')) as HTMLInputElement | null
                    next?.focus()
                  }
                }}
              />
              {checked && ordered && !results[k] && <span className="answer">{w}</span>}
              {checked && notes?.[k] && <span className="note">your image: {notes[k]}</span>}
            </li>
          ))}
        </ol>
        {checked && !ordered && (
          <p className="muted">Missed: {words.filter((_, k) => !results[k]).join(', ') || 'nothing!'}</p>
        )}
      </Card>
      <div className="row">
        {!checked ? (
          <>
            <button className="ghost" onClick={onExit}>Quit</button>
            <button className="primary" onClick={() => setChecked(true)}>Check answers</button>
          </>
        ) : (
          <button className="primary" onClick={() => onSubmit(score)}>Save result</button>
        )}
      </div>
    </div>
  )
}
