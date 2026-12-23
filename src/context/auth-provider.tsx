import React, { createContext, useContext, useEffect, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { type Session, type User } from '@supabase/supabase-js'
import { toast } from 'sonner'
import {
  clearSessionDeadline,
  getSessionDeadline,
  isSessionExpired,
  setSessionDeadline,
} from '@/lib/session-expiry'
import {
  REMEMBER_ME_KEY,
  REMEMBER_EMAIL_KEY,
  clearAllAuthStorage,
  hasRememberMeFlag,
  supabase,
} from '@/lib/supabase'
import { bpsEmail, otpCode, type Credentials } from '@/features/auth/access'

/** Seberapa sering sesi diperiksa saat aplikasi terbuka. */
const SESSION_CHECK_MS = 60 * 1000

type AuthProviderContextType = {
  session: Session | null
  user: User | null
  isLoading: boolean
  signIn: (credentials: Credentials, rememberMe: boolean) => Promise<void>
  sendOtp: (email: string) => Promise<void>
  signOut: () => Promise<void>
  resetPassword: (email: string) => Promise<{ error: Error | null }>
  updatePassword: (newPassword: string) => Promise<{ error: Error | null }>
}

const AuthProviderContext = createContext<AuthProviderContextType | undefined>(
  undefined
)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const cache = useQueryClient()
  const [session, setSession] = useState<Session | null>(null)
  const [user, setUser] = useState<User | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      // Sesi lama (sebelum batas umur ini ada) diberi batas mulai sekarang.
      if (session && getSessionDeadline() === null) {
        setSessionDeadline(hasRememberMeFlag())
      }

      setSession(session)
      setUser(session?.user ?? null)
      setIsLoading(false)
    })

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT') cache.clear()
      setSession(session)
      setUser(session?.user ?? null)
      setIsLoading(false)
    })

    return () => subscription.unsubscribe()
  }, [cache])

  // Keluar otomatis saat batas umur sesi habis atau JWT tidak bisa diperpanjang.
  useEffect(() => {
    let stopped = false
    let expiring = false

    const expire = async () => {
      if (stopped || expiring) return
      expiring = true

      try {
        await supabase.auth.signOut({ scope: 'local' }).catch(() => undefined)
        clearAllAuthStorage()
        clearSessionDeadline()
        toast.error('Sesi berakhir. Silakan masuk lagi.')
      } finally {
        expiring = false
      }
    }

    const check = async () => {
      if (stopped || expiring) return

      const { data } = await supabase.auth.getSession()
      if (stopped) return

      const current = data.session
      if (!current) {
        // Tidak ada sesi: batas umur yang tertinggal cukup dibersihkan.
        if (isSessionExpired()) clearSessionDeadline()
        return
      }

      if (isSessionExpired()) {
        await expire()
        return
      }

      // getSession() sudah mencoba memperpanjang token; kalau tetap lewat
      // masa berlakunya, sesi memang tidak bisa dipakai lagi.
      if (current.expires_at && current.expires_at * 1000 <= Date.now()) {
        await expire()
      }
    }

    void check()

    const interval = window.setInterval(check, SESSION_CHECK_MS)
    const onWake = () => void check()
    document.addEventListener('visibilitychange', onWake)
    window.addEventListener('focus', onWake)

    return () => {
      stopped = true
      window.clearInterval(interval)
      document.removeEventListener('visibilitychange', onWake)
      window.removeEventListener('focus', onWake)
    }
  }, [])

  const sendOtp = async (email: string) => {
    const { error } = await supabase.auth.signInWithOtp({
      email: bpsEmail.parse(email),
      options: { shouldCreateUser: false },
    })
    // Don't disclose whether the address has an account.
    if (error && error.code !== 'otp_disabled') throw error
  }

  const signIn = async (credentials: Credentials, rememberMe: boolean) => {
    const previous = localStorage.getItem(REMEMBER_ME_KEY)
    // Supabase saves the session before its sign-in promise resolves.
    localStorage.setItem(REMEMBER_ME_KEY, String(rememberMe))
    try {
      const { data, error } =
        credentials.method === 'password'
          ? await supabase.auth.signInWithPassword({
              email: credentials.email,
              password: credentials.password,
            })
          : credentials.method === 'otp'
            ? await supabase.auth.verifyOtp({
                type: 'email',
                email: bpsEmail.parse(credentials.email),
                token: otpCode.parse(credentials.token),
              })
            : await supabase.auth.signInWithPasskey()
      if (error) throw error
      if (!data?.session) throw new Error('Sesi tidak diterbitkan.')
      setSessionDeadline(rememberMe)
      if (rememberMe && data.session.user.email) {
        localStorage.setItem(REMEMBER_EMAIL_KEY, data.session.user.email)
      } else {
        localStorage.removeItem(REMEMBER_EMAIL_KEY)
      }
    } catch (error) {
      if (previous === null) localStorage.removeItem(REMEMBER_ME_KEY)
      else localStorage.setItem(REMEMBER_ME_KEY, previous)
      throw error
    }
  }

  const signOut = async () => {
    await supabase.auth.signOut()
    clearAllAuthStorage()
    clearSessionDeadline()
  }

  const resetPassword = async (email: string) => {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    })
    return { error: error ? new Error(error.message) : null }
  }

  const updatePassword = async (newPassword: string) => {
    const { error } = await supabase.auth.updateUser({
      password: newPassword,
    })
    return { error: error ? new Error(error.message) : null }
  }

  return (
    <AuthProviderContext.Provider
      value={{
        session,
        user,
        isLoading,
        signIn,
        sendOtp,
        signOut,
        resetPassword,
        updatePassword,
      }}
    >
      {children}
    </AuthProviderContext.Provider>
  )
}

export const useAuth = () => {
  const context = useContext(AuthProviderContext)
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}
