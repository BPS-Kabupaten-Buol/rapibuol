import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { Download, Puzzle, RefreshCw } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { KipConnection } from '@/features/kipapp/components/kip-connection'
import { useExtension } from '@/features/kipapp/components/use-extension'
import { ContentSection } from './components/content-section'

export function SettingsExtension() {
  const {
    installed,
    catalog,
    outdated,
    incompatible,
    isFetching,
    refetch,
    dataUpdatedAt,
  } = useExtension()
  const [detected, setDetected] = useState(false)
  const legacy = !installed && detected
  const available = installed || detected
  const update = outdated || legacy
  return (
    <ContentSection
      title='Ekstensi KiPApp'
      desc='Periksa ekstensi di profil browser yang sedang digunakan.'
    >
      <div className='space-y-6 text-sm'>
        <section className='space-y-4 rounded-xl border bg-card p-4'>
          <div className='flex flex-wrap items-center justify-between gap-2'>
            <h4 className='flex items-center gap-2 font-semibold'>
              <Puzzle className='size-5 text-primary' />
              RapiBuol untuk KiPApp
            </h4>
            <Badge variant={available ? 'default' : 'secondary'}>
              {available
                ? 'Terpasang'
                : isFetching
                  ? 'Memeriksa…'
                  : 'Tidak terdeteksi'}
            </Badge>
          </div>
          <dl className='grid grid-cols-2 gap-2 border-y py-3'>
            <div>
              <dt className='text-muted-foreground'>Versi terpasang</dt>
              <dd className='font-semibold'>
                {installed ? `v${installed}` : 'Tidak terbaca'}
              </dd>
            </div>
            <div>
              <dt className='text-muted-foreground'>Versi terbaru</dt>
              <dd className='font-semibold'>
                {catalog ? `v${catalog.latest}` : 'Belum diketahui'}
              </dd>
            </div>
          </dl>
          <div role='status' className='space-y-1'>
            {isFetching ? (
              <p>Memeriksa pembaruan…</p>
            ) : !catalog ? (
              <p>
                Daftar versi tidak dapat dimuat. Periksa internet, lalu coba
                lagi.
              </p>
            ) : incompatible ? (
              <p className='font-medium text-destructive'>
                Perbarui sebelum sinkronisasi. Minimum v{catalog.minimum}.
              </p>
            ) : legacy ? (
              <p>
                Ekstensi merespons tanpa nomor versi. Perbarui sekali agar
                pemeriksaan otomatis aktif.
              </p>
            ) : outdated ? (
              <p className='font-medium text-primary'>
                Pembaruan tersedia. Unduh ZIP lalu ganti berkas di folder lama.
              </p>
            ) : installed ? (
              <p>Tidak ada pembaruan yang diperlukan.</p>
            ) : (
              <p>
                Periksa apakah ekstensi aktif di profil ini. Versi sebelum v1.14
                tidak melaporkan nomor versi. Pilih Cek koneksi KiPApp untuk
                memastikan.
              </p>
            )}
            {!isFetching && catalog && (
              <p className='text-xs text-muted-foreground'>
                Terakhir diperiksa:{' '}
                {new Date(dataUpdatedAt).toLocaleTimeString('id-ID')}
              </p>
            )}
          </div>
          <div className='flex flex-wrap gap-2'>
            <Button
              variant='outline'
              disabled={isFetching}
              onClick={() => {
                void refetch()
              }}
            >
              <RefreshCw className={isFetching ? 'animate-spin' : ''} /> Cek
              pembaruan
            </Button>
            {catalog && (
              <Button
                asChild
                variant={update || !installed ? 'default' : 'outline'}
              >
                <a download href={catalog.url}>
                  <Download />
                  {update ? 'Unduh pembaruan' : 'Unduh ekstensi (.zip)'}
                </a>
              </Button>
            )}
          </div>
          <p className='text-xs leading-relaxed text-muted-foreground'>
            Pemasangan tetap manual. Setelah mengganti berkas, klik Reload pada
            kartu ekstensi lalu muat ulang RapiBuol.{' '}
            <Link
              to='/help-center'
              search={{ topik: 'ekstensi-kipapp' }}
              className='font-medium text-primary underline'
            >
              Panduan pemasangan
            </Link>
          </p>
        </section>
        <section className='space-y-2'>
          <h4 className='font-semibold'>Koneksi KiPApp</h4>
          <KipConnection
            source='session'
            disabled={false}
            onDetected={setDetected}
          />
        </section>
        {catalog && (
          <section className='space-y-2'>
            <h4 className='font-semibold'>Riwayat perubahan</h4>
            <ol className='divide-y'>
              {catalog.releases.map(({ version, changes }) => (
                <li key={version} className='flex items-start gap-3 py-3'>
                  <Badge variant='secondary'>v{version}</Badge>
                  <span>{changes}</span>
                </li>
              ))}
            </ol>
          </section>
        )}
      </div>
    </ContentSection>
  )
}
