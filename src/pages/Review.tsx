import type { Palace, SessionResult } from '../storage'
import { WordsRecall } from '../drills/WordsDrill'
import { NamesRecall } from '../drills/NamesDrill'
import { NumbersRecall } from '../drills/NumbersDrill'

/** A delayed recall test: no study phase, just "what's still there?" */
export function Review({
  session,
  index,
  palaces,
  onDone,
  onCheck,
  onExit,
}: {
  session: SessionResult
  index: number
  palaces: Palace[]
  onDone: (score: number) => void
  onCheck: (score: number) => void
  onExit: () => void
}) {
  const p = session.payload
  const label = session.reviews?.[index].label
  const title = `${label} check`
  if (!p) return null
  if (p.kind === 'words') {
    const palace = palaces.find((x) => x.id === p.palaceId)
    return (
      <WordsRecall
        title={title}
        words={p.words}
        loci={p.technique === 'palace' ? palace?.loci.slice(0, p.words.length) : undefined}
        ordered={p.technique !== 'none'}
        notes={session.notes}
        onSubmit={onDone}
        onCheck={onCheck}
        onExit={onExit}
      />
    )
  }
  if (p.kind === 'names') return <NamesRecall title={title} people={p.people} notes={session.notes} onSubmit={(s) => onDone(s)} onCheck={(s) => onCheck(s)} onExit={onExit} />
  return <NumbersRecall title={title} digits={p.digits} note={session.notes?.[0]} onSubmit={onDone} onCheck={onCheck} onExit={onExit} />
}
