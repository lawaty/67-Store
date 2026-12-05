/** Decodes a route segment once; returns the input when it is not valid percent-encoding. */
export function decodePathSegment(value: string): string {
  try {
    return decodeURIComponent(value)
  } catch {
    return value
  }
}
