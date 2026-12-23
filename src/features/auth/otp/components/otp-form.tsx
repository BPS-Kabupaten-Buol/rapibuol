import { REGEXP_ONLY_DIGITS } from 'input-otp'
import { Button } from '@/components/ui/button'
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSlot,
} from '@/components/ui/input-otp'
import { Label } from '@/components/ui/label'

type Props = {
  email: string
  code: string
  setCode: (code: string) => void
  pending: boolean
  seconds: number
  resend: () => void
  changeEmail: () => void
}

export function OtpForm({
  email,
  code,
  setCode,
  pending,
  seconds,
  resend,
  changeEmail,
}: Props) {
  return (
    <div className='grid min-w-0 gap-3'>
      <p role='status' className='text-sm text-muted-foreground'>
        Jika akun terdaftar, kode dikirim ke{' '}
        <strong className='break-all text-foreground'>{email}</strong>. Periksa
        juga folder spam.
      </p>
      <Label htmlFor='otp'>Kode OTP 6 digit</Label>
      <InputOTP
        id='otp'
        autoFocus
        autoComplete='one-time-code'
        inputMode='numeric'
        maxLength={6}
        pattern={REGEXP_ONLY_DIGITS}
        disabled={pending}
        value={code}
        onChange={setCode}
        containerClassName='justify-center'
      >
        <InputOTPGroup>
          {Array.from({ length: 6 }, (_, index) => (
            <InputOTPSlot
              key={index}
              index={index}
              className='h-11 w-9 text-lg sm:w-11'
            />
          ))}
        </InputOTPGroup>
      </InputOTP>
      <div className='flex flex-wrap justify-between gap-1'>
        <Button
          type='button'
          variant='link'
          className='px-0'
          disabled={pending}
          onClick={changeEmail}
        >
          Ganti email
        </Button>
        <Button
          type='button'
          variant='link'
          className='px-0'
          disabled={pending || seconds > 0}
          onClick={resend}
        >
          Kirim ulang{seconds > 0 ? ` (${seconds} dtk)` : ''}
        </Button>
      </div>
    </div>
  )
}
