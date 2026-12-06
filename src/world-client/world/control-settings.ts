export type ControlAction = "forward" | "back" | "left" | "right" | "attack" | "dash" | "interact"

export type ControlBindings = Record<ControlAction, string>

export const CONTROL_ACTIONS: readonly ControlAction[] = [
  "forward",
  "back",
  "left",
  "right",
  "attack",
  "dash",
  "interact",
]

export const DEFAULT_CONTROLS: ControlBindings = {
  forward: "w",
  back: "s",
  left: "a",
  right: "d",
  attack: "f",
  dash: "shift",
  interact: "e",
}

const STORAGE_KEY = "fun-city-controls-v1"
let current: ControlBindings = load()

function normalize(value: string): string {
  if (value === " ") return "space"
  return value.trim().toLowerCase()
}

export function normalizeKey(value: string): string {
  return normalize(value)
}

export function load(): ControlBindings {
  if (typeof window === "undefined") return { ...DEFAULT_CONTROLS }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return { ...DEFAULT_CONTROLS }
    const parsed = JSON.parse(raw) as Partial<ControlBindings>
    return {
      forward: normalize(parsed.forward ?? DEFAULT_CONTROLS.forward),
      back: normalize(parsed.back ?? DEFAULT_CONTROLS.back),
      left: normalize(parsed.left ?? DEFAULT_CONTROLS.left),
      right: normalize(parsed.right ?? DEFAULT_CONTROLS.right),
      attack: normalize(parsed.attack ?? DEFAULT_CONTROLS.attack),
      dash: normalize(parsed.dash ?? DEFAULT_CONTROLS.dash),
      interact: normalize(parsed.interact ?? DEFAULT_CONTROLS.interact),
    }
  } catch {
    return { ...DEFAULT_CONTROLS }
  }
}

export function getControls(): ControlBindings {
  return current
}

export function saveControls(next: ControlBindings): void {
  current = next
  if (typeof window === "undefined") return
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
  } catch {
    // Private mode or blocked storage: the in-memory bindings still apply.
  }
}

export function resetControls(): ControlBindings {
  const next = { ...DEFAULT_CONTROLS }
  saveControls(next)
  return next
}

export function keyLabel(key: string): string {
  const labels: Record<string, string> = {
    " ": "Space",
    space: "Space",
    shift: "Shift",
    control: "Ctrl",
    alt: "Alt",
    arrowup: "↑",
    arrowdown: "↓",
    arrowleft: "←",
    arrowright: "→",
    enter: "Enter",
    escape: "Esc",
  }
  return labels[key.toLowerCase()] ?? key.toUpperCase()
}
