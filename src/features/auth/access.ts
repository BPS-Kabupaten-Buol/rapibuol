import { z } from 'zod'

export type Credentials =
  | { method: 'password'; email: string; password: string }
  | { method: 'otp'; email: string; token: string }
  | { method: 'passkey' }

export const bpsEmail = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email())
  .refine((email) => email.endsWith('@bps.go.id'))
export const otpCode = z.string().regex(/^\d{6}$/)
export const passkeyOrigin = 'https://rapi.bpsbuol.web.id'

export function passkeyAccess(origin: string, supported: boolean) {
  if (origin !== passkeyOrigin && new URL(origin).hostname !== 'localhost')
    return 'other-domain'
  return supported ? 'available' : 'unsupported'
}

export function loginDestination(redirect: string | undefined, origin: string) {
  if (
    !redirect ||
    !(redirect.startsWith('/') || redirect.startsWith(origin + '/'))
  )
    return '/'
  let url: URL
  try {
    url = new URL(redirect, origin)
  } catch {
    return '/'
  }
  if (
    url.origin !== origin ||
    !url.pathname.startsWith('/') ||
    url.pathname.startsWith('//') ||
    ['/sign-in', '/otp'].includes(url.pathname)
  )
    return '/'
  return url.pathname + url.search + url.hash
}

export function loginError(error: unknown, fallback: string) {
  const code =
    error instanceof Error && 'code' in error ? error.code : undefined
  switch (code) {
    case 'invalid_credentials':
      return 'Email atau kata sandi salah.'
    case 'email_not_confirmed':
      return 'Email belum dikonfirmasi. Hubungi pengelola akun.'
    case 'otp_expired':
      return 'Kode salah atau sudah kedaluwarsa. Gunakan kode terbaru.'
    case 'over_email_send_rate_limit':
    case 'over_request_rate_limit':
      return 'Terlalu banyak permintaan. Tunggu sebentar sebelum mencoba lagi.'
    case 'passkey_disabled':
      return 'Passkey belum diaktifkan oleh pengelola RapiBuol.'
    case 'ERROR_AUTHENTICATOR_PREVIOUSLY_REGISTERED':
      return 'Passkey ini sudah terdaftar.'
    case 'reauthentication_needed':
      return 'Silakan masuk kembali sebelum mengelola passkey.'
  }
  if (
    error instanceof Error &&
    ['AbortError', 'NotAllowedError'].includes(error.name)
  )
    return 'Verifikasi passkey dibatalkan atau waktunya habis.'
  return fallback
}
