// All data lives in this browser (localStorage). Export/import lets you back it up or move devices.

export type DrillKind = 'words' | 'names' | 'numbers' | 'major' | 'nback'
export type Technique = 'none' | 'link' | 'palace' | 'face-image' | 'major' | 'code' | 'nback'

/** What gets re-tested at 1 day and 7 days: enough to rebuild the recall screen. */
export type ReviewPayload =
  | { kind: 'words'; words: string[]; technique: Technique; palaceId?: string }
  | { kind: 'names'; people: Person[] }
  | { kind: 'numbers'; digits: string }

export interface Person {
  seed: number
  /** Index into the realistic face atlas. Absent on older sessions, which used drawn faces. */
  photo?: number
  first: string
  last?: string
  job?: string
}

export interface ReviewCheck {
  label: '1 day' | '7 days'
  dueAt: number
  doneAt?: number
  score?: number
}

export interface NBackChannel {
  hits: number
  misses: number
  falseAlarms: number
}

export interface NBackBlock {
  n: number
  position: NBackChannel
  sound: NBackChannel
}

export interface NBackStats {
  blocks: NBackBlock[]
  maxN: number
  avgN: number
  /** Level to start at next time, after the last block's adjustment. */
  nextN: number
}

export interface SessionResult {
  id: string
  drill: DrillKind
  technique: Technique
  at: number
  score: number
  total: number
  durationMs: number
  /** Notes the person wrote during study, e.g. the images they made. */
  notes?: string[]
  payload?: ReviewPayload
  reviews?: ReviewCheck[]
  nback?: NBackStats
}

export interface Palace {
  id: string
  name: string
  loci: string[]
}

export interface Settings {
  /** Speak the n-back letters aloud (otherwise show them). */
  nbackSound?: boolean
}

export interface AppData {
  version: 1
  sessions: SessionResult[]
  palaces: Palace[]
  settings?: Settings
}

const KEY = 'recall-data-v1'
const DAY = 24 * 60 * 60 * 1000

export const DEFAULT_PALACE: Palace = {
  id: 'home',
  name: 'My home (edit me!)',
  loci: [
    'Front door', 'Doormat', 'Coat hooks', 'Couch', 'TV', 'Kitchen sink', 'Fridge', 'Stove',
    'Bathroom mirror', 'Shower', 'Bed', 'Closet', 'Desk', 'Window', 'Garage door',
    'Mailbox', 'Driveway', 'Car', 'Street sign', 'Neighbour\'s fence',
  ],
}

function empty(): AppData {
  return { version: 1, sessions: [], palaces: [DEFAULT_PALACE] }
}

export function load(): AppData {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return empty()
    const data = JSON.parse(raw) as AppData
    if (!data.palaces?.length) data.palaces = [DEFAULT_PALACE]
    data.sessions ??= []
    return data
  } catch {
    return empty()
  }
}

export function save(data: AppData): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(data))
  } catch {
    // Storage blocked (private mode etc.). The app still works for this visit.
  }
}

export function newId(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36)
}

export function withReviews(r: Omit<SessionResult, 'reviews'>): SessionResult {
  if (!r.payload) return r
  return {
    ...r,
    reviews: [
      { label: '1 day', dueAt: r.at + DAY },
      { label: '7 days', dueAt: r.at + 7 * DAY },
    ],
  }
}

export interface DueReview {
  session: SessionResult
  index: number
}

export function dueReviews(data: AppData, now = Date.now()): DueReview[] {
  const out: DueReview[] = []
  for (const s of data.sessions) {
    s.reviews?.forEach((r, index) => {
      // Only offer the 7-day check once the 1-day one is done or long past.
      if (r.doneAt || r.dueAt > now) return
      if (index === 1 && !s.reviews![0].doneAt && now - s.reviews![0].dueAt < 3 * DAY) return
      out.push({ session: s, index })
    })
  }
  return out.sort((a, b) => a.session.reviews![a.index].dueAt - b.session.reviews![b.index].dueAt)
}

export function nextReviewAt(data: AppData): number | undefined {
  let min: number | undefined
  for (const s of data.sessions)
    for (const r of s.reviews ?? []) if (!r.doneAt && (min === undefined || r.dueAt < min)) min = r.dueAt
  return min
}

export const DRILL_LABEL: Record<DrillKind, string> = {
  words: 'Word lists',
  names: 'Names & faces',
  numbers: 'Numbers',
  major: 'Major system code',
  nback: 'Dual n-back',
}

export const TECHNIQUE_LABEL: Record<Technique, string> = {
  none: 'No technique (baseline)',
  link: 'Story link',
  palace: 'Memory palace',
  'face-image': 'Name → image on face',
  major: 'Major system',
  code: 'Code drill',
  nback: 'Focus training',
}

/** Combine two copies of the data (this browser + the account) without losing anything. */
export function mergeData(local: AppData, cloud: AppData): AppData {
  const sessions = new Map<string, SessionResult>()
  for (const s of [...local.sessions, ...cloud.sessions]) {
    const prev = sessions.get(s.id)
    // Keep the copy with more finished memory checks.
    const done = (x?: SessionResult) => x?.reviews?.filter((r) => r.doneAt).length ?? 0
    if (!prev || done(s) > done(prev)) sessions.set(s.id, s)
  }
  const palaces = new Map<string, Palace>()
  for (const p of [...local.palaces, ...cloud.palaces]) palaces.set(p.id, p)
  return {
    version: 1,
    sessions: [...sessions.values()].sort((a, b) => a.at - b.at),
    palaces: [...palaces.values()],
    settings: { ...local.settings, ...cloud.settings },
  }
}
