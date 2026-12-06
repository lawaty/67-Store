import type { StorefrontDto } from "@/api/contracts"

/** Same-origin API reads for the independent world client. */
export async function fetchWorldStorefront(signal?: AbortSignal): Promise<StorefrontDto> {
  const response = await fetch("/api/storefront?audience=client", {
    credentials: "same-origin",
    signal,
  })
  if (!response.ok) throw new Error(`storefront ${response.status}`)
  return (await response.json()) as StorefrontDto
}
