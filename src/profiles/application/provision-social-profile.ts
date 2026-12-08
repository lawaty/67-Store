/**
 * Provisions a social profile for a client, allocating a unique handle.
 */
import { deriveHandle } from "../domain/handle"
import type { SocialProfile } from "../domain/social-profile"
import {
  ClientProfileExistsError,
  HandleTakenError,
  type SocialProfileRepository,
} from "../ports/social-profile-repository"

const HANDLE_MAX_LENGTH = 64

function stripEdgeDashes(value: string): string {
  let start = 0
  let end = value.length
  while (start < end && value[start] === "-") start++
  while (end > start && value[end - 1] === "-") end--
  return value.slice(start, end)
}

function isHandleTakenError(error: unknown): boolean {
  return (
    error instanceof HandleTakenError ||
    (typeof error === "object" && error !== null && (error as { name?: unknown }).name === "HandleTakenError")
  )
}

function isClientProfileExistsError(error: unknown): boolean {
  return (
    error instanceof ClientProfileExistsError ||
    (typeof error === "object" && error !== null && (error as { name?: unknown }).name === "ClientProfileExistsError")
  )
}

export async function provisionSocialProfile(
  deps: { repo: SocialProfileRepository },
  input: { clientId: string; username: string },
): Promise<SocialProfile> {
  const existing = await deps.repo.findByClientId(input.clientId)
  if (existing !== null) {
    return existing
  }

  const base = deriveHandle({
    username: input.username,
    fallbackSeed: input.clientId,
    isTaken: () => false,
  })

  for (let attempt = 0; attempt < 20; attempt++) {
    let candidate: string
    if (attempt === 0) {
      candidate = base
    } else {
      const n = attempt + 1
      const suffix = `-${n}`
      const trimmed = stripEdgeDashes(base.slice(0, HANDLE_MAX_LENGTH - suffix.length))
      candidate = `${trimmed}${suffix}`
    }

    try {
      return await deps.repo.create({
        clientId: input.clientId,
        handle: candidate,
        displayName: input.username.trim() || candidate,
      })
    } catch (error) {
      if (isHandleTakenError(error)) {
        continue
      }
      if (isClientProfileExistsError(error)) {
        const reread = await deps.repo.findByClientId(input.clientId)
        if (reread !== null) {
          return reread
        }
        throw error
      }
      throw error
    }
  }

  throw new Error("could not allocate a unique handle")
}
