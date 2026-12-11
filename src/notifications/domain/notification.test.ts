import { describe, expect, it } from "vitest"
import {
  assertNotSelfNotification,
  SelfNotificationError,
} from "./notification"

describe("assertNotSelfNotification", () => {
  it("throws SelfNotificationError when actor and recipient are the same", () => {
    expect(() => assertNotSelfNotification("client-1", "client-1")).toThrow(
      SelfNotificationError,
    )
  })

  it("does not throw when actor and recipient differ", () => {
    expect(() => assertNotSelfNotification("actor", "recipient")).not.toThrow()
  })

  it("does not throw when actor is null (system notification)", () => {
    expect(() => assertNotSelfNotification(null, "recipient")).not.toThrow()
  })
})

describe("SelfNotificationError", () => {
  it("has the expected name and is an Error", () => {
    const error = new SelfNotificationError()

    expect(error).toBeInstanceOf(Error)
    expect(error.name).toBe("SelfNotificationError")
  })
})
