import { useCallback, useEffect, useMemo, useState } from "react"

export type ChartWindowDays = 7 | 14 | 30

export function clampOffset(offsetDays: number, length: number, windowDays: number): number {
  const max = Math.max(0, Math.trunc(length) - Math.trunc(windowDays))
  const v = Math.trunc(offsetDays)
  if (v <= 0) return 0
  if (v >= max) return max
  return v
}

export function useChartViewport(input: {
  readonly length: number
  readonly defaultWindowDays?: ChartWindowDays
}): {
  windowDays: ChartWindowDays
  offsetDays: number
  setWindowDays(days: ChartWindowDays): void
  panBy(days: number): void
  reset(): void
  canPan: boolean
  maxOffsetDays: number
  handleKeyDown(event: Pick<KeyboardEvent, "key" | "shiftKey" | "preventDefault">): void
} {
  const { length, defaultWindowDays = 30 } = input
  const [windowDays, setWindowDaysState] = useState<ChartWindowDays>(defaultWindowDays)
  const [offsetDays, setOffsetDays] = useState(0)

  const maxOffsetDays = Math.max(0, Math.trunc(length) - windowDays)
  const canPan = Math.trunc(length) > windowDays

  useEffect(() => {
    setOffsetDays((current) => clampOffset(current, length, windowDays))
  }, [length, windowDays])

  const setWindowDays = useCallback(
    (days: ChartWindowDays) => {
      setWindowDaysState(days)
      // keep window as close to current position as clamp allows
      setOffsetDays((current) => clampOffset(current, length, days))
    },
    [length],
  )

  const panBy = useCallback(
    (days: number) => {
      setOffsetDays((current) => clampOffset(current + days, length, windowDays))
    },
    [length, windowDays],
  )

  const reset = useCallback(() => {
    setOffsetDays(0)
  }, [])

  const handleKeyDown = useCallback(
    (event: Pick<KeyboardEvent, "key" | "shiftKey" | "preventDefault">) => {
      const max = Math.max(0, Math.trunc(length) - windowDays)
      switch (event.key) {
        case "ArrowLeft": {
          event.preventDefault()
          setOffsetDays((current) => clampOffset(current + (event.shiftKey ? 7 : 1), length, windowDays))
          return
        }
        case "ArrowRight": {
          event.preventDefault()
          setOffsetDays((current) => clampOffset(current - (event.shiftKey ? 7 : 1), length, windowDays))
          return
        }
        case "Home": {
          event.preventDefault()
          setOffsetDays(max)
          return
        }
        case "End": {
          event.preventDefault()
          setOffsetDays(0)
          return
        }
        default:
          return
      }
    },
    [length, windowDays],
  )

  return useMemo(
    () => ({
      windowDays,
      offsetDays,
      setWindowDays,
      panBy,
      reset,
      canPan,
      maxOffsetDays,
      handleKeyDown,
    }),
    [windowDays, offsetDays, setWindowDays, panBy, reset, canPan, maxOffsetDays, handleKeyDown],
  )
}
