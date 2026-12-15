import { useCallback, useEffect, useRef, useState } from 'react'
import type { NBackBlock, NBackChannel, SessionResult } from '../storage'
import { newId } from '../storage'
import { Card, Choice, Technique } from '../components/ui'

// Letters chosen to sound distinct when spoken (the set used in the original studies).
const LETTERS = ['C', 'H', 'K', 'L', 'Q', 'R', 'S', 'T']
const TRIAL_MS = 3000
const FLASH_MS = 600
const BASE_TRIALS = 20

export const WARMUP_BLOCKS = 2
const SESSION_BLOCKS = 5

interface Block {
  n: number
  pos: number[]
  snd: number[]
}

interface Response {
  pos: boolean
  snd: boolean
}

const rand = (k: number) => Math.floor(Math.random() * k)

function otherThan(avoid: number, k: number) {
  let v = rand(k - 1)
  if (v >= avoid) v += 1
  return v
}

/** 20 + n turns with 6 position and 6 sound matches, 2 of them on the same turn. */
export function makeBlock(n: number): Block {
  const len = BASE_TRIALS + n
  const slots = Array.from({ length: len - n }, (_, i) => i + n)
  for (let i = slots.length - 1; i > 0; i--) {
    const j = rand(i + 1)
    ;[slots[i], slots[j]] = [slots[j], slots[i]]
  }
  const both = slots.slice(0, 2)
  const posT = new Set([...both, ...slots.slice(2, 6)])
  const sndT = new Set([...both, ...slots.slice(6, 10)])
  const pos: number[] = []
  const snd: number[] = []
  for (let i = 0; i < len; i++) {
    if (i < n) {
      pos.push(rand(9))
      snd.push(rand(LETTERS.length))
      continue
    }
    pos.push(posT.has(i) ? pos[i - n] : otherThan(pos[i - n], 9))
    snd.push(sndT.has(i) ? snd[i - n] : otherThan(snd[i - n], LETTERS.length))
  }
  return { n, pos, snd }
}

function scoreChannel(stim: number[], n: number, said: boolean[]): NBackChannel {
  const c = { hits: 0, misses: 0, falseAlarms: 0 }
  for (let i = n; i < stim.length; i++) {
    const target = stim[i] === stim[i - n]
    if (target && said[i]) c.hits++
    else if (target) c.misses++
    else if (said[i]) c.falseAlarms++
  }
  return c
}

const errors = (c: NBackChannel) => c.misses + c.falseAlarms

/** Standard adaptive rule: under 3 errors on both channels moves up, over 5 on either moves down. */
export function nextLevel(b: NBackBlock): number {
  const pe = errors(b.position)
  const se = errors(b.sound)
  if (pe < 3 && se < 3) return b.n + 1
  if (pe > 5 || se > 5) return Math.max(1, b.n - 1)
  return b.n
}

function speak(letter: string) {
  try {
    const synth = window.speechSynthesis
    if (!synth) return
    synth.cancel()
    const u = new SpeechSynthesisUtterance(letter)
    u.rate = 1.1
    synth.speak(u)
  } catch {
    // No speech available; the letter is still shown if sound is off.
  }
}

interface Props {
  warmup?: boolean
  startN: number
  sound: boolean
  onSoundChange: (on: boolean) => void
  onDone: (r: SessionResult) => void
  onSkip?: () => void
  onExit: () => void
}

type Phase = 'intro' | 'countdown' | 'running' | 'between' | 'done'

export function NBackDrill({ warmup = false, startN, sound, onSoundChange, onDone, onSkip, onExit }: Props) {
  const totalBlocks = warmup ? WARMUP_BLOCKS : SESSION_BLOCKS
  const [n, setN] = useState(startN)
  const [phase, setPhase] = useState<Phase>('intro')
  const [count, setCount] = useState(3)
  const [block, setBlock] = useState<Block>(() => makeBlock(startN))
  const [t, setT] = useState(0)
  const [lit, setLit] = useState(false)
  const [flash, setFlash] = useState<{ pos?: 'ok' | 'miss'; snd?: 'ok' | 'miss' }>({})
  const [results, setResults] = useState<NBackBlock[]>([])
  const responses = useRef<Response[]>([])

  const begin = () => {
    responses.current = block.pos.map(() => ({ pos: false, snd: false }))
    setT(0)
    setCount(3)
    setPhase('countdown')
  }

  // 3-2-1 before each block.
  useEffect(() => {
    if (phase !== 'countdown') return
    if (count === 0) {
      setPhase('running')
      return
    }
    const id = setTimeout(() => setCount(count - 1), 700)
    return () => clearTimeout(id)
  }, [phase, count])

  // One turn: light a square, say a letter, wait, move on.
  useEffect(() => {
    if (phase !== 'running') return
    setLit(true)
    setFlash({})
    if (sound) speak(LETTERS[block.snd[t]])
    const off = setTimeout(() => setLit(false), FLASH_MS)
    const next = setTimeout(() => {
      if (t + 1 < block.pos.length) {
        setT(t + 1)
        return
      }
      const said = responses.current
      const r: NBackBlock = {
        n: block.n,
        position: scoreChannel(block.pos, block.n, said.map((x) => x.pos)),
        sound: scoreChannel(block.snd, block.n, said.map((x) => x.snd)),
      }
      const all = [...results, r]
      setResults(all)
      const nn = nextLevel(r)
      setN(nn)
      setBlock(makeBlock(nn))
      setPhase(all.length >= totalBlocks ? 'done' : 'between')
    }, TRIAL_MS)
    return () => {
      clearTimeout(off)
      clearTimeout(next)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, t])

  const press = useCallback(
    (which: 'pos' | 'snd') => {
      if (phase !== 'running') return
      const r = responses.current[t]
      if (!r || r[which]) return
      r[which] = true
      if (t < block.n) return
      const stim = which === 'pos' ? block.pos : block.snd
      const ok = stim[t] === stim[t - block.n]
      setFlash((f) => ({ ...f, [which]: ok ? 'ok' : 'miss' }))
    },
    [phase, t, block],
  )

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat) return
      const k = e.key.toLowerCase()
      if (k === 'a') press('pos')
      if (k === 'l') press('snd')
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [press])

  const finish = () => {
    const hits = results.reduce((s, b) => s + b.position.hits + b.sound.hits, 0)
    const targets = results.reduce((s, b) => s + b.position.hits + b.position.misses + b.sound.hits + b.sound.misses, 0)
    const fa = results.reduce((s, b) => s + b.position.falseAlarms + b.sound.falseAlarms, 0)
    onDone({
      id: newId(),
      drill: 'nback',
      technique: 'nback',
      at: Date.now(),
      score: hits,
      total: targets + fa,
      durationMs: results.reduce((s, b) => s + (BASE_TRIALS + b.n) * TRIAL_MS, 0),
      notes: warmup ? ['warm-up'] : undefined,
      nback: {
        blocks: results,
        maxN: Math.max(...results.map((b) => b.n)),
        avgN: Math.round((results.reduce((s, b) => s + b.n, 0) / results.length) * 10) / 10,
        nextN: n,
        warmup,
      },
    })
  }

  if (phase === 'intro') {
    return (
      <div className="stack">
        <h2>{warmup ? 'Warm-up: dual n-back' : 'Dual n-back'}</h2>
        {warmup && <p className="muted">About 2 minutes of focus training before your drill.</p>}
        {!warmup && (
          <Technique title="Dual n-back">
            <p>Every 3 seconds a square lights up and a letter is spoken. Tap <b>Position</b> when the square is where it was <b>{n} turns ago</b>, and <b>Sound</b> when the letter is the one from {n} turns ago. Sometimes both match.</p>
            <p>The level adjusts after each block: few mistakes moves you up, many move you down. On a keyboard, use <b>A</b> for position and <b>L</b> for sound.</p>
            <p className="small muted">This trains holding things in mind for a few seconds (working memory and focus). Research finds the gains mostly stay in n-back itself rather than improving memory in general, so treat it as a concentration workout. The warm-up switch on Home lets you test whether it helps your other drills.</p>
          </Technique>
        )}
        <Card>
          <label>Letters</label>
          <Choice
            value={sound ? 'on' : 'off'}
            onChange={(v) => onSoundChange(v === 'on')}
            options={[
              { value: 'on', label: '🔊 Spoken' },
              { value: 'off', label: 'Shown on screen' },
            ]}
          />
          <p className="small muted">
            Starting at <b>{n}-back</b>, {totalBlocks} blocks of about {Math.round(((BASE_TRIALS + n) * TRIAL_MS) / 1000)} seconds.
          </p>
          <div className="row">
            {warmup && onSkip ? (
              <button className="ghost" onClick={onSkip}>Skip warm-up</button>
            ) : (
              <button className="ghost" onClick={onExit}>Back</button>
            )}
            <button className="primary" onClick={begin}>Start</button>
          </div>
        </Card>
      </div>
    )
  }

  if (phase === 'between' || phase === 'done') {
    const last = results[results.length - 1]
    const moved = n > last.n ? `Up to ${n}-back` : n < last.n ? `Down to ${n}-back` : `Staying at ${n}-back`
    return (
      <div className="stack">
        <h2>
          Block {results.length} of {totalBlocks}
        </h2>
        <Card>
          <p>
            <b>{last.n}-back</b> · {moved}
          </p>
          <ChannelRow label="Position" c={last.position} />
          <ChannelRow label="Sound" c={last.sound} />
        </Card>
        {phase === 'between' ? (
          <div className="row">
            <button className="primary" onClick={begin}>Next block</button>
          </div>
        ) : (
          <>
            <Card>
              <p>
                Highest level: <b>{Math.max(...results.map((b) => b.n))}-back</b>
                {results.length > 1 && <> · average {(results.reduce((s, b) => s + b.n, 0) / results.length).toFixed(1)}</>}
              </p>
              {warmup && <p className="small muted">Warmed up. Your drill starts next.</p>}
            </Card>
            <button className="primary" onClick={finish}>{warmup ? 'Go to my drill' : 'Save result'}</button>
          </>
        )}
      </div>
    )
  }

  const letter = LETTERS[block.snd[t]]
  return (
    <div className="stack">
      <div className="progress-row">
        <span>
          {block.n}-back · block {results.length + 1}/{totalBlocks}
        </span>
        <span>
          {phase === 'running' ? `${t + 1} / ${block.pos.length}` : ''}
        </span>
      </div>
      <div className="nback-grid" aria-label="3 by 3 grid">
        {Array.from({ length: 9 }, (_, i) => (
          <div key={i} className={`cell${phase === 'running' && lit && block.pos[t] === i ? ' lit' : ''}${i === 4 ? ' mid' : ''}`}>
            {i === 4 && phase === 'countdown' && <span className="count">{count || 'Go'}</span>}
          </div>
        ))}
      </div>
      <div className="nback-letter" aria-live="off">
        {!sound && phase === 'running' && lit ? letter : ' '}
      </div>
      <div className="nback-buttons">
        <button className={`nb ${flash.pos ?? ''}`} onPointerDown={(e) => { e.preventDefault(); press('pos') }} onClick={(e) => e.detail === 0 && press('pos')}>
          Position
          <small>A</small>
        </button>
        <button className={`nb ${flash.snd ?? ''}`} onPointerDown={(e) => { e.preventDefault(); press('snd') }} onClick={(e) => e.detail === 0 && press('snd')}>
          Sound
          <small>L</small>
        </button>
      </div>
      <p className="small muted center-text">Tap when it matches {block.n} turn{block.n === 1 ? '' : 's'} ago. The first {block.n} turn{block.n === 1 ? '' : 's'} can't match.</p>
    </div>
  )
}

function ChannelRow({ label, c }: { label: string; c: NBackChannel }) {
  return (
    <div className="nb-stats">
      <b>{label}</b>
      <span className="ok-text">{c.hits} caught</span>
      <span className={c.misses ? 'miss-text' : 'muted'}>{c.misses} missed</span>
      <span className={c.falseAlarms ? 'miss-text' : 'muted'}>{c.falseAlarms} false</span>
    </div>
  )
}
