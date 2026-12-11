import { useState } from 'react'
import type { Palace } from '../storage'
import { newId } from '../storage'
import { Card, Technique } from '../components/ui'

export function Palaces({ palaces, onChange, onExit }: { palaces: Palace[]; onChange: (p: Palace[]) => void; onExit: () => void }) {
  const [editing, setEditing] = useState<string | null>(null)
  const current = palaces.find((p) => p.id === editing)

  if (current) {
    const update = (patch: Partial<Palace>) => onChange(palaces.map((p) => (p.id === current.id ? { ...p, ...patch } : p)))
    return (
      <div className="stack">
        <h2>Edit palace</h2>
        <Card>
          <label htmlFor="pname">Name</label>
          <input id="pname" value={current.name} onChange={(e) => update({ name: e.target.value })} />
          <label>Stops, in walking order ({current.loci.length})</label>
          <ol className="loci-edit">
            {current.loci.map((l, k) => (
              <li key={k}>
                <input value={l} onChange={(e) => update({ loci: current.loci.map((x, j) => (j === k ? e.target.value : x)) })} />
                <button className="ghost small" aria-label="Remove stop" onClick={() => update({ loci: current.loci.filter((_, j) => j !== k) })}>✕</button>
              </li>
            ))}
          </ol>
          <div className="row">
            <button className="ghost" onClick={() => update({ loci: [...current.loci, ''] })}>+ Add stop</button>
            <button className="primary" onClick={() => { update({ loci: current.loci.filter((l) => l.trim()) }); setEditing(null) }}>Done</button>
          </div>
          {palaces.length > 1 && (
            <button className="danger link" onClick={() => { onChange(palaces.filter((p) => p.id !== current.id)); setEditing(null) }}>
              Delete this palace
            </button>
          )}
        </Card>
      </div>
    )
  }

  return (
    <div className="stack">
      <h2>Your memory palaces</h2>
      <Technique title="Building a good palace">
        <p>Pick a place you can walk through in your head without effort: your home, your commute, your office, a childhood house.</p>
        <p>Choose stops that are <b>distinct</b> (not three identical chairs), in a <b>fixed order</b>, and a few steps apart. Walk it in your mind twice before you use it. Start with 10 stops; add more once it feels solid.</p>
        <p>You can reuse a palace. Older images fade in a day or two, so wait a bit between lists, or build a second palace for the 1-day and 7-day re-tests.</p>
      </Technique>
      {palaces.map((p) => (
        <Card key={p.id}>
          <div className="row spread">
            <div>
              <b>{p.name}</b>
              <div className="muted small">{p.loci.slice(0, 5).join(' → ')}{p.loci.length > 5 ? ' → …' : ''}</div>
            </div>
            <button className="ghost" onClick={() => setEditing(p.id)}>Edit</button>
          </div>
        </Card>
      ))}
      <div className="row">
        <button className="ghost" onClick={onExit}>Back</button>
        <button
          className="primary"
          onClick={() => {
            const p: Palace = { id: newId(), name: 'New palace', loci: Array(10).fill('') }
            onChange([...palaces, p])
            setEditing(p.id)
          }}
        >
          + New palace
        </button>
      </div>
    </div>
  )
}
