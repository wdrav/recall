// Arrow keys move focus to the nearest box in that direction (spatial navigation).
// Enter / Space then activate it, as browsers already do for buttons.

const SELECTOR = [
  'header button',
  'header a',
  'main button:not(:disabled)',
  'main summary',
  'main select',
].join(',')

const TEXT_TYPES = new Set(['text', 'search', 'email', 'number', 'tel', 'url', 'password', ''])

function isTyping(el: Element | null): boolean {
  if (!el) return false
  if (el instanceof HTMLTextAreaElement) return true
  if (el instanceof HTMLSelectElement) return true
  if (el instanceof HTMLInputElement) return TEXT_TYPES.has(el.type) && !el.readOnly
  return (el as HTMLElement).isContentEditable
}

function visible(el: HTMLElement): boolean {
  if (el.closest('[hidden]')) return false
  const r = el.getBoundingClientRect()
  return r.width > 0 && r.height > 0
}

/** Left/Right only move within the same row: boxes must overlap vertically. */
function sameRow(a: DOMRect, b: DOMRect): boolean {
  return a.top < b.bottom - 4 && a.bottom > b.top + 4
}

/** Distance between two spans; 0 when they overlap (so a wide box directly below counts as straight ahead). */
function gap(a1: number, a2: number, b1: number, b2: number): number {
  return Math.max(0, a1 - b2, b1 - a2)
}

type Dir = 'ArrowUp' | 'ArrowDown' | 'ArrowLeft' | 'ArrowRight'

function pick(from: DOMRect, dir: Dir, candidates: HTMLElement[]): HTMLElement | undefined {
  const cx = from.left + from.width / 2
  const cy = from.top + from.height / 2
  let best: HTMLElement | undefined
  let bestScore = Infinity
  for (const el of candidates) {
    const r = el.getBoundingClientRect()
    const x = r.left + r.width / 2
    const y = r.top + r.height / 2
    let primary: number
    let cross: number
    switch (dir) {
      case 'ArrowRight':
        primary = r.left - from.right
        cross = gap(r.top, r.bottom, from.top, from.bottom)
        if (x <= cx + 1 || !sameRow(r, from)) continue
        break
      case 'ArrowLeft':
        primary = from.left - r.right
        cross = gap(r.top, r.bottom, from.top, from.bottom)
        if (x >= cx - 1 || !sameRow(r, from)) continue
        break
      case 'ArrowDown':
        primary = r.top - from.bottom
        cross = gap(r.left, r.right, from.left, from.right)
        if (y <= cy + 1) continue
        break
      case 'ArrowUp':
        primary = from.top - r.bottom
        cross = gap(r.left, r.right, from.left, from.right)
        if (y >= cy - 1) continue
        break
    }
    // Prefer boxes straight ahead; sideways distance counts double.
    const score = Math.max(0, primary) + cross * 2
    if (score < bestScore) {
      bestScore = score
      best = el
    }
  }
  return best
}

export function installArrowNav(): () => void {
  const onKey = (e: KeyboardEvent) => {
    if (!['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) return
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return
    const active = document.activeElement as HTMLElement | null
    if (isTyping(active)) return
    const candidates = [...document.querySelectorAll<HTMLElement>(SELECTOR)].filter(visible)
    if (!candidates.length) return
    e.preventDefault()
    const current = active && candidates.includes(active) ? active : null
    const target = current ? pick(current.getBoundingClientRect(), e.key as Dir, candidates.filter((c) => c !== current)) : candidates.find((c) => !c.closest('header')) ?? candidates[0]
    if (!target) return
    target.focus()
    target.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }
  window.addEventListener('keydown', onKey)
  return () => window.removeEventListener('keydown', onKey)
}
