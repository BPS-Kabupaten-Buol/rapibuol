import { useEffect, useState } from 'react'
import { Link, useNavigate } from '@tanstack/react-router'
import { Fingerprint, Loader2, LogIn, Mail } from 'lucide-react'
import { toast } from 'sonner'
import { REMEMBER_EMAIL_KEY } from '@/lib/supabase'
import { useAuth } from '@/context/auth-provider'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { PasswordInput } from '@/components/password-input'
import {
  bpsEmail,
  loginDestination,
  loginError,
  otpCode,
  passkeyAccess,
  passkeyOrigin,
  type Credentials,
} from '../../access'
import { OtpForm } from '../../otp/components/otp-form'

type Props = { redirectTo?: string; initialMethod?: 'otp' }

export function UserAuthForm({ redirectTo, initialMethod }: Props) {
  const [method, setMethod] = useState<string>(initialMethod ?? 'password')
  const [email, setEmail] = useState(
    () => localStorage.getItem(REMEMBER_EMAIL_KEY) ?? ''
  )
  const [remember, setRemember] = useState(
    () => localStorage.getItem(REMEMBER_EMAIL_KEY) !== null
  )
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [recipient, setRecipient] = useState('')
  const [seconds, setSeconds] = useState(0)
  const [code, setCode] = useState('')
  const navigate = useNavigate()
  const { signIn, sendOtp } = useAuth()
  const access = passkeyAccess(location.origin, !!window.PublicKeyCredential)
  const enteringCode = method === 'otp' && !!recipient

  useEffect(() => {
    if (!seconds) return
    const timer = window.setTimeout(() => setSeconds(seconds - 1), 1000)
    return () => window.clearTimeout(timer)
  }, [seconds])

  async function requestOtp() {
    const parsed = bpsEmail.safeParse(email)
    if (!parsed.success) {
      setError('Gunakan alamat email @bps.go.id yang terdaftar di RapiBuol.')
      return
    }
    setError('')
    setPending(true)
    try {
      await sendOtp(parsed.data)
      setCode('')
      setRecipient(parsed.data)
      setSeconds(60)
      if (recipient) toast.success('Periksa email untuk kode terbaru.')
    } catch (err) {
      setError(
        loginError(
          err,
          'Kode belum bisa dikirim. Periksa koneksi atau gunakan kata sandi.'
        )
      )
    } finally {
      setPending(false)
    }
  }

  async function login(credentials: Credentials) {
    setError('')
    setPending(true)
    try {
      await signIn(credentials, remember)
    } catch (err) {
      setError(
        loginError(
          err,
          credentials.method === 'passkey'
            ? 'Passkey tidak dapat digunakan. Masuk dengan kata sandi atau OTP, lalu periksa Settings → Account.'
            : 'Tidak bisa masuk. Periksa koneksi dan coba lagi.'
        )
      )
      return
    } finally {
      setPending(false)
    }
    const target = loginDestination(redirectTo, location.origin)
    await navigate({ href: target, replace: true })
    if (credentials.method === 'otp' && access === 'available') {
      toast.success('Berhasil masuk. Ingin memakai passkey lain kali?', {
        action: {
          label: 'Atur passkey',
          onClick: () => void navigate({ to: '/settings/account' }),
        },
      })
    }
  }

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending) return
    if (method === 'password') {
      const password = new FormData(event.currentTarget).get('password')
      if (typeof password === 'string')
        void login({ method, email: email.trim(), password })
    } else if (!recipient) {
      void requestOtp()
    } else if (otpCode.safeParse(code).success) {
      void login({ method: 'otp', email: recipient, token: code })
    }
  }

  return (
    <form className='grid min-w-0 gap-4' onSubmit={submit} aria-busy={pending}>
      <Tabs
        value={method}
        onValueChange={(value) => {
          setMethod(value)
          setError('')
          setCode('')
          if (value === 'otp' && email.trim().toLowerCase() !== recipient)
            setRecipient('')
        }}
        className='min-w-0 gap-4'
      >
        <TabsList className='h-11 w-full' aria-label='Metode masuk'>
          <TabsTrigger value='password' disabled={pending}>
            Kata sandi
          </TabsTrigger>
          <TabsTrigger value='otp' disabled={pending}>
            OTP email BPS
          </TabsTrigger>
        </TabsList>
        {!enteringCode && (
          <div className='grid gap-2'>
            <Label htmlFor='email'>
              {method === 'otp' ? 'Email BPS' : 'Email'}
            </Label>
            <Input
              id='email'
              name='email'
              type='email'
              autoComplete='username'
              autoCapitalize='none'
              placeholder={method === 'otp' ? 'nama@bps.go.id' : 'Alamat email'}
              required
              disabled={pending}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
        )}
        <TabsContent value='password' className='grid gap-2'>
          <div className='flex items-center justify-between gap-1'>
            <Label htmlFor='password'>Kata sandi</Label>
            <Link
              to='/forgot-password'
              className='text-sm font-medium text-primary hover:underline'
            >
              Lupa kata sandi?
            </Link>
          </div>
          <PasswordInput
            id='password'
            name='password'
            autoComplete='current-password'
            required
            disabled={pending}
          />
        </TabsContent>
        <TabsContent value='otp'>
          {enteringCode ? (
            <OtpForm
              email={recipient}
              code={code}
              setCode={setCode}
              pending={pending}
              seconds={seconds}
              resend={requestOtp}
              changeEmail={() => {
                setRecipient('')
                setCode('')
                setError('')
              }}
            />
          ) : (
            <p className='text-sm text-muted-foreground'>
              Kode 6 digit akan dikirim ke email BPS Anda di Zimbra.
            </p>
          )}
        </TabsContent>
      </Tabs>
      <div className='flex items-center gap-2'>
        <Checkbox
          id='remember-me'
          disabled={pending}
          checked={remember}
          onCheckedChange={(value) => setRemember(value === true)}
        />
        <Label htmlFor='remember-me' className='leading-5'>
          Ingat saya selama 30 hari
        </Label>
      </div>
      {error && (
        <p role='alert' className='text-sm text-destructive'>
          {error}
        </p>
      )}
      <Button
        type='submit'
        size='lg'
        disabled={pending || (enteringCode && !otpCode.safeParse(code).success)}
      >
        {pending ? (
          <Loader2 className='animate-spin' />
        ) : method === 'otp' && !recipient ? (
          <Mail />
        ) : (
          <LogIn />
        )}
        {method === 'password'
          ? 'Masuk'
          : enteringCode
            ? 'Verifikasi dan masuk'
            : 'Kirim kode OTP'}
      </Button>
      <div className='flex items-center gap-3 text-xs text-muted-foreground before:h-px before:flex-1 before:bg-border after:h-px after:flex-1 after:bg-border'>
        atau
      </div>
      {access === 'other-domain' ? (
        <Button asChild variant='outline' size='lg'>
          <a href={`${passkeyOrigin}/sign-in`}>
            <Fingerprint />
            Passkey di situs utama
          </a>
        </Button>
      ) : access === 'unsupported' ? (
        <p className='text-center text-sm text-muted-foreground'>
          Browser ini tidak mendukung passkey.
        </p>
      ) : (
        <Button
          type='button'
          variant='outline'
          size='lg'
          disabled={pending}
          onClick={() => void login({ method: 'passkey' })}
        >
          <Fingerprint />
          Masuk dengan passkey
        </Button>
      )}
    </form>
  )
}
