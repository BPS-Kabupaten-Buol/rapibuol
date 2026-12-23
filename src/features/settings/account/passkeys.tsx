import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { type PasskeyListItem } from '@supabase/supabase-js'
import { Fingerprint, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/auth-provider'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/confirm-dialog'
import {
  loginError,
  passkeyAccess,
  passkeyOrigin,
} from '@/features/auth/access'

export function Passkeys() {
  const { user } = useAuth()
  const access = passkeyAccess(location.origin, !!window.PublicKeyCredential)
  const [selected, setSelected] = useState<PasskeyListItem | null>(null)
  const cache = useQueryClient()
  const queryKey = ['passkeys', user?.id]
  const keys = useQuery({
    queryKey,
    enabled: !!user && access === 'available',
    retry: false,
    queryFn: async () => {
      const { data, error } = await supabase.auth.passkey.list()
      return error
        ? { error: loginError(error, 'Daftar passkey belum bisa dimuat.') }
        : { items: data }
    },
  })
  const change = useMutation({
    mutationFn: async (remove: PasskeyListItem | null) => {
      const { error } = remove
        ? await supabase.auth.passkey.delete({ passkeyId: remove.id })
        : await supabase.auth.registerPasskey()
      return error
    },
    onSuccess: async (error, remove) => {
      if (error) {
        toast.error(
          loginError(
            error,
            'Passkey tidak dapat diubah. Silakan masuk kembali dan coba lagi.'
          )
        )
        return
      }
      setSelected(null)
      toast.success(
        remove
          ? 'Passkey dihapus dari akun.'
          : 'Passkey terdaftar. Gunakan saat masuk berikutnya.'
      )
      await cache.invalidateQueries({ queryKey })
    },
  })
  return (
    <section className='grid gap-3 border-t pt-5' aria-labelledby='passkeys'>
      <h4 id='passkeys' className='flex items-center gap-2 font-semibold'>
        <Fingerprint className='size-5' />
        Passkey
      </h4>
      {access === 'other-domain' ? (
        <a
          className='text-sm text-primary underline'
          href={`${passkeyOrigin}/settings/account`}
        >
          Kelola passkey di rapi.bpsbuol.web.id
        </a>
      ) : access === 'unsupported' ? (
        <p className='text-sm'>
          Gunakan browser yang mendukung passkey pada perangkat pribadi.
        </p>
      ) : (
        <>
          <p className='text-sm text-muted-foreground'>
            Masuk dengan sidik jari, wajah, PIN perangkat, atau kunci keamanan.
            Daftarkan hanya di perangkat pribadi.
          </p>
          {keys.isPending ? (
            <p role='status'>Memuat passkey…</p>
          ) : keys.data?.items ? (
            <>
              {keys.data.items.length > 0 && (
                <ul className='divide-y rounded-lg border px-3'>
                  {keys.data.items.map((key, index) => (
                    <li
                      key={key.id}
                      className='flex items-center justify-between gap-2 py-3'
                    >
                      <div className='min-w-0'>
                        <p className='text-sm font-medium break-words'>
                          {key.friendly_name || `Passkey ${index + 1}`}
                        </p>
                        <p className='text-xs text-muted-foreground'>
                          Ditambahkan{' '}
                          {new Date(key.created_at).toLocaleString('id-ID', {
                            dateStyle: 'medium',
                            timeStyle: 'short',
                          })}
                        </p>
                      </div>
                      <Button
                        type='button'
                        size='icon'
                        variant='ghost'
                        aria-label={`Hapus ${key.friendly_name || 'passkey'} (${index + 1})`}
                        disabled={change.isPending}
                        onClick={() => setSelected(key)}
                      >
                        <Trash2 className='text-destructive' />
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
              <Button
                type='button'
                variant='outline'
                className='justify-self-start'
                disabled={change.isPending}
                onClick={() => change.mutate(null)}
              >
                {change.isPending && !selected
                  ? 'Menunggu verifikasi…'
                  : 'Daftarkan passkey'}
              </Button>
            </>
          ) : (
            <div className='text-sm' role='alert'>
              {keys.data?.error ?? 'Gagal memuat passkey.'}{' '}
              <Button
                type='button'
                variant='link'
                disabled={keys.isFetching}
                onClick={() => void keys.refetch()}
              >
                Coba lagi
              </Button>
            </div>
          )}
          {selected && (
            <ConfirmDialog
              open
              onOpenChange={(open) => {
                if (!open && !change.isPending) setSelected(null)
              }}
              title='Hapus passkey dari akun?'
              desc={`${selected.friendly_name || 'Passkey ini'} tidak bisa lagi digunakan untuk masuk. Pastikan Anda masih bisa masuk dengan cara lain.`}
              cancelBtnText='Batal'
              confirmText='Hapus passkey'
              destructive
              isLoading={change.isPending}
              handleConfirm={() => change.mutate(selected)}
            />
          )}
        </>
      )}
    </section>
  )
}
