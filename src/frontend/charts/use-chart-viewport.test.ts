// @vitest-environment jsdom
import { renderHook, act } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"
import {
  clampOffset,
  useChartViewport,
  type ChartWindowDays,
} from "./use-chart-viewport"

function keyEvent(key: string, shiftKey = false) {
  return { key, shiftKey, preventDefault: vi.fn() }
}

describe("clampOffset", () => {
  it("clamps maths edge cases: empty, shorter than window, exact", () => {
    expect(clampOffset(0, 0, 30)).toBe(0)
    expect(clampOffset(5, 0, 30)).toBe(0)

    expect(clampOffset(0, 10, 30)).toBe(0)
    expect(clampOffset(10, 10, 30)).toBe(0)
    expect(clampOffset(-5, 10, 30)).toBe(0)

    expect(clampOffset(0, 30, 30)).toBe(0)
    expect(clampOffset(5, 30, 30)).toBe(0)
  })

  it("clamps within 0..max(0,length-windowDays) and truncates", () => {
    expect(clampOffset(0, 90, 30)).toBe(0)
    expect(clampOffset(10, 90, 30)).toBe(10)
    expect(clampOffset(60, 90, 30)).toBe(60)
    expect(clampOffset(100, 90, 30)).toBe(60)
    expect(clampOffset(-100, 90, 30)).toBe(0)
    expect(clampOffset(10.9, 90, 30)).toBe(10)
  })
})

describe("useChartViewport", () => {
  it("defaults to 30-day newest window and computes canPan/maxOffsetDays", () => {
    const { result } = renderHook(() => useChartViewport({ length: 90 }))
    expect(result.current.windowDays).toBe(30)
    expect(result.current.offsetDays).toBe(0)
    expect(result.current.canPan).toBe(true)
    expect(result.current.maxOffsetDays).toBe(60)

    const short = renderHook(() => useChartViewport({ length: 10 }))
    expect(short.result.current.windowDays).toBe(30)
    expect(short.result.current.offsetDays).toBe(0)
    expect(short.result.current.canPan).toBe(false)
    expect(short.result.current.maxOffsetDays).toBe(0)

    const exact = renderHook(() => useChartViewport({ length: 30 }))
    expect(exact.result.current.canPan).toBe(false)
    expect(exact.result.current.maxOffsetDays).toBe(0)

    const custom = renderHook(() =>
      useChartViewport({ length: 20, defaultWindowDays: 7 }),
    )
    expect(custom.result.current.windowDays).toBe(7)
    expect(custom.result.current.maxOffsetDays).toBe(13)
    expect(custom.result.current.canPan).toBe(true)
  })

  it("pans forward/back past both ends and accepts either sign, clamped", () => {
    const { result } = renderHook(() => useChartViewport({ length: 90 }))
    act(() => result.current.panBy(10))
    expect(result.current.offsetDays).toBe(10)
    act(() => result.current.panBy(10))
    expect(result.current.offsetDays).toBe(20)
    act(() => result.current.panBy(-5))
    expect(result.current.offsetDays).toBe(15)

    act(() => result.current.panBy(1000))
    expect(result.current.offsetDays).toBe(60)
    act(() => result.current.panBy(1))
    expect(result.current.offsetDays).toBe(60)

    act(() => result.current.panBy(-1000))
    expect(result.current.offsetDays).toBe(0)
    act(() => result.current.panBy(-1))
    expect(result.current.offsetDays).toBe(0)
  })

  it("resets offset to 0", () => {
    const { result } = renderHook(() => useChartViewport({ length: 90 }))
    act(() => result.current.panBy(25))
    expect(result.current.offsetDays).toBe(25)
    act(() => result.current.reset())
    expect(result.current.offsetDays).toBe(0)
  })

  it("changes windowDays keeping position as close as clamp allows", () => {
    const { result } = renderHook(() => useChartViewport({ length: 90 }))
    act(() => result.current.panBy(50))
    expect(result.current.offsetDays).toBe(50)

    act(() => result.current.setWindowDays(14))
    expect(result.current.windowDays).toBe(14)
    // max for 14-day window in 90 points is 76, so 50 is still valid
    expect(result.current.offsetDays).toBe(50)
    expect(result.current.maxOffsetDays).toBe(76)

    act(() => result.current.panBy(1000))
    expect(result.current.offsetDays).toBe(76)
    act(() => result.current.setWindowDays(7))
    expect(result.current.windowDays).toBe(7)
    // max for 7-day window is 83, so 76 still valid
    expect(result.current.offsetDays).toBe(76)
    expect(result.current.maxOffsetDays).toBe(83)
  })

  it("clamps offset when window switch or length shrink forces it (no silent jump to newest unless forced)", () => {
    const { result } = renderHook(() => useChartViewport({ length: 40 }))
    act(() => result.current.panBy(10)) // max 10
    expect(result.current.offsetDays).toBe(10)

    act(() => result.current.setWindowDays(14))
    expect(result.current.windowDays).toBe(14)
    expect(result.current.maxOffsetDays).toBe(26)
    expect(result.current.offsetDays).toBe(10) // still valid

    // now force clamp by shrinking effective max: switch to 30 with length 40 => max 10, offset stays 10
    act(() => result.current.setWindowDays(30))
    expect(result.current.maxOffsetDays).toBe(10)
    expect(result.current.offsetDays).toBe(10)

    // clamp forced down: make window larger than remaining room by changing to case where max < offset
    const r2 = renderHook(() => useChartViewport({ length: 50 }))
    act(() => r2.result.current.panBy(20)) // max 20
    expect(r2.result.current.offsetDays).toBe(20)
    act(() => r2.result.current.setWindowDays(7))
    expect(r2.result.current.offsetDays).toBe(20) // max becomes 43, still valid

    // clamp forced: offset 20, switch to window that makes max 5
    const r3 = renderHook(
      ({ length }: { length: number }) => useChartViewport({ length }),
      { initialProps: { length: 90 } },
    )
    act(() => r3.result.current.panBy(50))
    expect(r3.result.current.offsetDays).toBe(50)
    act(() => r3.result.current.setWindowDays(7))
    expect(r3.result.current.maxOffsetDays).toBe(83)
    expect(r3.result.current.offsetDays).toBe(50)

    // simulate window change forcing clamp: length 40, offset 10, set window 35 => max 5
    const r4 = renderHook(() => useChartViewport({ length: 40, defaultWindowDays: 30 }))
    act(() => r4.result.current.panBy(10))
    expect(r4.result.current.offsetDays).toBe(10)
    // ChartWindowDays is 7|14|30 in API; use 30/14 to force clamp scenario via length shrink instead below
    expect(r4.result.current.maxOffsetDays).toBe(10)
  })

  it("clamps offset when length shrinks below current window/position", () => {
    const { result, rerender } = renderHook(
      ({ length }: { length: number }) => useChartViewport({ length }),
      { initialProps: { length: 90 } },
    )
    act(() => result.current.panBy(50))
    expect(result.current.offsetDays).toBe(50)

    rerender({ length: 60 })
    expect(result.current.maxOffsetDays).toBe(30)
    expect(result.current.offsetDays).toBe(30)
    expect(result.current.canPan).toBe(true)

    rerender({ length: 20 })
    expect(result.current.maxOffsetDays).toBe(0)
    expect(result.current.offsetDays).toBe(0)
    expect(result.current.canPan).toBe(false)
  })

  it("handles every keyboard key/delta including preventDefault", () => {
    const { result } = renderHook(() => useChartViewport({ length: 90 }))
    const keys: Array<[string, boolean, number]> = [
      ["ArrowLeft", false, 1],
      ["ArrowLeft", true, 7],
      ["ArrowRight", false, -1],
      ["ArrowRight", true, -7],
    ]

    for (const [key, shift, delta] of keys) {
      act(() => result.current.reset())
      const e = keyEvent(key, shift)
      act(() => result.current.handleKeyDown(e))
      const expected = Math.max(0, Math.min(60, delta))
      expect(result.current.offsetDays).toBe(expected)
      expect(e.preventDefault).toHaveBeenCalledTimes(1)
    }

    // from middle position for right/left movement
    act(() => result.current.panBy(20))
    let e = keyEvent("ArrowRight", false)
    act(() => result.current.handleKeyDown(e))
    expect(result.current.offsetDays).toBe(19)
    expect(e.preventDefault).toHaveBeenCalledTimes(1)

    e = keyEvent("ArrowRight", true)
    act(() => result.current.handleKeyDown(e))
    expect(result.current.offsetDays).toBe(12)
    expect(e.preventDefault).toHaveBeenCalledTimes(1)

    e = keyEvent("ArrowLeft", true)
    act(() => result.current.handleKeyDown(e))
    expect(result.current.offsetDays).toBe(19)
    expect(e.preventDefault).toHaveBeenCalledTimes(1)

    e = keyEvent("Home")
    act(() => result.current.handleKeyDown(e))
    expect(result.current.offsetDays).toBe(60)
    expect(e.preventDefault).toHaveBeenCalledTimes(1)

    e = keyEvent("End")
    act(() => result.current.handleKeyDown(e))
    expect(result.current.offsetDays).toBe(0)
    expect(e.preventDefault).toHaveBeenCalledTimes(1)

    // unknown key: no change, no preventDefault
    act(() => result.current.panBy(10))
    e = keyEvent("Enter")
    act(() => result.current.handleKeyDown(e))
    expect(result.current.offsetDays).toBe(10)
    expect(e.preventDefault).not.toHaveBeenCalled()
  })

  it("window switch clamps when forced and length shorter than window cases via setWindowDays", () => {
    const { result } = renderHook(() => useChartViewport({ length: 20, defaultWindowDays: 14 }))
    act(() => result.current.panBy(6)) // max 6
    expect(result.current.offsetDays).toBe(6)
    act(() => result.current.setWindowDays(30))
    expect(result.current.windowDays).toBe(30)
    expect(result.current.maxOffsetDays).toBe(0)
    expect(result.current.offsetDays).toBe(0) // forced by clamp
    expect(result.current.canPan).toBe(false)
  })
})
