/**
 * Provides a cached application container for API handlers, wiring Prisma and
 * environment configuration once per process.
 */

import { prisma } from "@/infrastructure/prisma/client"
import { readEnv } from "@/env"
import { createContainer, type Container } from "@/container"
import { readP2pTodaySnapshot } from "@/treasury"
import { createProfilesApi } from "./profiles"
import { createGraphApi } from "./graph"
import { createNotificationsApi } from "./notifications"
import { createModerationApi } from "./moderation"
import { createContentApi } from "./content"
import { notificationStreams } from "@/notifications"
import { blockedBetween as graphBlockedBetween, hiddenAuthorIds } from "@/graph"

let cached: Container | undefined

export function getContainer(): Container {
  if (!cached) cached = createContainer(readEnv(process.env as Record<string, string | undefined>), prisma)
  return cached
}

export function getProfilesApi() {
  const c = getContainer()
  return createProfilesApi({ repo: c.socialProfileRepository })
}

export function getGraphApi() {
  const c = getContainer()
  return createGraphApi({
    repo: c.graphRepository,
    profiles: c.socialProfileRepository,
    notify: {
      createNotification: (input) =>
        (async () => {
          const { createNotification } = await import("@/notifications")
          return createNotification(
            {
              repo: c.notificationRepository,
              blockedBetween: (a, b) => graphBlockedBetween({ repo: c.graphRepository }, a, b),
              publish: notificationStreams().publish,
            },
            input,
          )
        })(),
    },
  })
}

export function getNotificationsApi() {
  const c = getContainer()
  return createNotificationsApi({
    repo: c.notificationRepository,
    streams: notificationStreams(),
  })
}

export function getModerationApi() {
  const c = getContainer()
  return createModerationApi({ repo: c.moderationRepository, content: c.contentRepository })
}

export function getContentApi() {
  const c = getContainer()
  return createContentApi({
    repo: c.contentRepository,
    graph: {
      followingOf: (clientId) => c.graphRepository.followingOf(clientId),
      hiddenAuthorIds: (clientId) => hiddenAuthorIds({ repo: c.graphRepository }, clientId),
    },
    profiles: c.socialProfileRepository,
  })
}

export function readP2pToday(now: string) {
  return readP2pTodaySnapshot(getContainer().settings, now)
}