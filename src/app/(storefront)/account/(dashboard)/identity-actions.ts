"use server"

import { revalidatePath } from "next/cache"
import { ApiError } from "@/frontend/api"
import { serverApi } from "@/frontend/server"

export type IdentityFormState = {
  readonly status: "idle" | "saved" | "error"
  readonly error?: "invalid_username" | "username_taken" | "invalid_avatar" | "unknown"
}

export async function updateIdentity(
  _previous: IdentityFormState,
  formData: FormData,
): Promise<IdentityFormState> {
  const username = String(formData.get("username") ?? "")
  const avatarRaw = String(formData.get("avatar") ?? "")
  const avatar = avatarRaw === "" ? null : avatarRaw

  try {
    await (await serverApi()).patch("/api/account", { username, avatar })
  } catch (error) {
    if (error instanceof ApiError && error.status === 400) {
      const code = error.code
      if (code === "invalid_username" || code === "username_taken" || code === "invalid_avatar") {
        return { status: "error", error: code }
      }
      return { status: "error", error: "unknown" }
    }
    return { status: "error", error: "unknown" }
  }

  revalidatePath("/account")
  return { status: "saved" }
}
