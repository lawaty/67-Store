/** Shared, mutable input bridge between the DOM joystick and the R3F player. */
export const touchInput = {
  x: 0,
  z: 0,
  dashRequested: false,
  dashRequestedAt: 0,
}

export function setJoystick(x: number, z: number) {
  touchInput.x = x
  touchInput.z = z
}

export function requestDash() {
  touchInput.dashRequested = true
  touchInput.dashRequestedAt = performance.now()
}

export function consumeDash(): boolean {
  if (!touchInput.dashRequested) return false
  touchInput.dashRequested = false
  return true
}
