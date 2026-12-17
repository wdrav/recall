import { useEffect } from 'react'

/** Lets a game tell the app whether a round is under way, so Back only asks to confirm mid-round. */
export function useReportPlaying(active: boolean, report?: (active: boolean) => void) {
  useEffect(() => {
    report?.(active)
    return () => report?.(false)
  }, [active, report])
}
