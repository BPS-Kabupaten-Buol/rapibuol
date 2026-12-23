import { useEffect } from 'react'
import { Download, Puzzle } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { useExtension } from './use-extension'

export function ExtensionNotice() {
  const { installed, catalog, outdated } = useExtension()
  useEffect(() => {
    if (!outdated || !catalog) return
    const key = 'rapibuol:kipapp-snooze'
    const { latest, url } = catalog
    try {
      if (sessionStorage.getItem(key) === latest) return
    } catch {
      /* Mode privat: tunda selama halaman terbuka. */
    }

    const id = toast.custom(
      (t) => (
        <div className='max-w-sm space-y-3 rounded-xl border bg-popover p-4 text-sm text-popover-foreground shadow-lg'>
          <div className='flex items-center gap-2 font-semibold'>
            <Puzzle className='size-5 text-primary' /> Pembaruan ekstensi
            tersedia
          </div>
          <p>
            RapiBuol untuk KiPApp {installed && `v${installed} → `}v{latest}.
            Ekstrak ZIP ke folder lama, lalu klik Reload di halaman ekstensi.
          </p>
          <div className='flex flex-wrap gap-2'>
            <Button size='sm' asChild>
              <a href={url} download onClick={() => toast.dismiss(t)}>
                <Download /> Unduh pembaruan
              </a>
            </Button>
            <Button
              size='sm'
              variant='outline'
              onClick={() => {
                try {
                  sessionStorage.setItem(key, latest)
                } catch {
                  /* Penyimpanan dibatasi. */
                }
                toast.dismiss(t)
              }}
            >
              Nanti saja
            </Button>
          </div>
        </div>
      ),
      { id: 'kipapp-update', duration: Infinity }
    )
    return () => {
      toast.dismiss(id)
    }
  }, [catalog, installed, outdated])
  return null
}
