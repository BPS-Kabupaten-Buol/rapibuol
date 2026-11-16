import { useState } from 'react'
import { RefreshCw } from 'lucide-react'
import { checkPWAUpdate } from '@/lib/check-pwa-update'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'

export function PWAUpdateButton() {
  const [checking, setChecking] = useState(false)
  const [available, setAvailable] = useState(false)
  const [message, setMessage] = useState('')

  const check = async () => {
    setChecking(true)
    setMessage('Sedang memeriksa pembaruan…')
    try {
      if (!navigator.onLine) {
        setMessage('Anda sedang offline. Hubungkan internet lalu coba lagi.')
        return
      }
      const registration =
        'serviceWorker' in navigator
          ? await navigator.serviceWorker.getRegistration()
          : undefined
      if (!registration) {
        setMessage('Pemeriksaan update belum tersedia di browser ini.')
        return
      }
      const updated = await checkPWAUpdate(registration)
      setAvailable(updated)
      setMessage(
        updated
          ? 'Pembaruan tersedia. Muat ulang setelah pekerjaan Anda tersimpan.'
          : 'Tidak ada pembaruan baru.'
      )
    } catch {
      setMessage('Gagal memeriksa update. Periksa koneksi lalu coba lagi.')
    } finally {
      setChecking(false)
    }
  }

  return (
    <div className='space-y-2'>
      <Button
        type='button'
        variant='outline'
        className='min-h-11 w-full'
        disabled={checking}
        onClick={available ? () => window.location.reload() : check}
      >
        <RefreshCw
          aria-hidden='true'
          className={cn(checking && 'animate-spin motion-reduce:animate-none')}
        />
        {checking
          ? 'Memeriksa update…'
          : available
            ? 'Muat ulang aplikasi'
            : 'Periksa update'}
      </Button>
      <p role='status' className='text-sm text-muted-foreground'>
        {message}
      </p>
    </div>
  )
}
