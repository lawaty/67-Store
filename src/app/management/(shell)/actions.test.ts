import { beforeEach, describe, expect, it, vi } from "vitest"
import { ApiError } from "@/frontend/api"

const { post, patch, redirect, revalidatePath } = vi.hoisted(() => ({
  post: vi.fn(),
  patch: vi.fn(),
  redirect: vi.fn((url: string) => {
    throw new Error("redirect:" + url)
  }),
  revalidatePath: vi.fn(),
}))

vi.mock("@/frontend/server", () => ({
  serverApi: async () => ({ post, patch }),
}))
vi.mock("next/navigation", () => ({ redirect }))
vi.mock("next/cache", () => ({ revalidatePath }))

import { priceAllCatalogue, refreshCatalogue, saveWorkerSettings } from "./actions"

beforeEach(() => {
  post.mockReset()
  patch.mockReset()
  redirect.mockClear()
  revalidatePath.mockClear()
})

describe("priceAllCatalogue", () => {
  it("posts to price-all endpoint and redirects with ok", async () => {
    post.mockResolvedValueOnce({ products: 2, levels: 4, skipped: 1 })
    await expect(priceAllCatalogue()).rejects.toThrow("redirect:/management/products?ok=priced-all&count=2")
    expect(post).toHaveBeenCalledWith("/api/admin/products/sell-prices/price-all")
    expect(revalidatePath).toHaveBeenCalledWith("/management/products")
  })

  it("redirects to login on 401", async () => {
    post.mockRejectedValueOnce(new ApiError(401, "unauthorized"))
    await expect(priceAllCatalogue()).rejects.toThrow("redirect:/management/login")
  })

  it("redirects with error on failure", async () => {
    post.mockRejectedValueOnce(new ApiError(500, "priced-all"))
    await expect(priceAllCatalogue()).rejects.toThrow("redirect:/management/products?error=priced-all")
  })
})

describe("refreshCatalogue", () => {
  it("posts to the admin sync endpoint, revalidates products, and redirects", async () => {
    post.mockResolvedValueOnce({})
    await expect(refreshCatalogue()).rejects.toThrow("redirect:/management/products")
    expect(post).toHaveBeenCalledWith("/api/admin/sync")
    expect(revalidatePath).toHaveBeenCalledWith("/management/products")
  })

  it("redirects to login on 401", async () => {
    post.mockRejectedValueOnce(new ApiError(401, "unauthorized"))
    await expect(refreshCatalogue()).rejects.toThrow("redirect:/management/login")
  })
})


describe("saveWorkerSettings", () => {
  it("patches payload, revalidates, and redirects", async () => {
    patch.mockResolvedValueOnce({})
    const fd = new FormData()
    fd.set("key", "p2p:usdt")
    fd.set("intervalSeconds", "300")
    fd.set("enabled", "on")
    fd.set("windowSeconds", "86400")
    fd.set("retentionSeconds", "604800")

    await expect(saveWorkerSettings(fd)).rejects.toThrow("redirect:/management/workers/p2p:usdt")
    expect(patch).toHaveBeenCalledWith("/api/admin/workers/p2p%3Ausdt", {
      intervalSeconds: 300,
      enabled: true,
      windowSeconds: 86400,
      retentionSeconds: 604800,
    })
    expect(revalidatePath).toHaveBeenCalledWith("/management/workers")
    expect(revalidatePath).toHaveBeenCalledWith("/management/workers/p2p:usdt")
  })

  it("redirects to login on 401", async () => {
    patch.mockRejectedValueOnce(new ApiError(401, "unauthorized"))
    const fd = new FormData()
    fd.set("key", "p2p")
    fd.set("intervalSeconds", "60")
    await expect(saveWorkerSettings(fd)).rejects.toThrow("redirect:/management/login")
  })
})
