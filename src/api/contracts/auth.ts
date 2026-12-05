/**
 * Defines API boundary shapes for authentication results, carrying session or
 * admin tokens issued to clients.
 */

export type AuthResultDto = {
  readonly token: string
  readonly maxAge: number
  readonly clientId: string
}

export type AdminAuthResultDto = {
  readonly token: string
}
