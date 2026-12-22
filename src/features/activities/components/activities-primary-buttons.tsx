import { CloudDownload, Plus, Upload } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ImportPresensi } from '@/features/kipapp/components/import-presensi'
import { ImportRK } from '@/features/kipapp/components/import-rk'
import { useActivities } from './activities-provider'

export function ActivitiesPrimaryButtons() {
  const { setOpen, setDefaultDate, setDefaultQuadrant } = useActivities()
  return (
    <div className='flex min-w-0 flex-wrap gap-2'>
      <ImportRK />
      <ImportPresensi />
      <Button
        variant='outline'
        className='min-w-0 shrink-0 gap-1'
        onClick={() => setOpen('google-tasks')}
        title='Impor dari Google Tasks'
      >
        <CloudDownload size={16} />
        <span className='max-sm:hidden'>Tasks</span>
      </Button>
      <Button
        variant='outline'
        className='min-w-0 shrink-0 gap-1'
        onClick={() => setOpen('import')}
      >
        <Upload size={16} />
        <span className='max-sm:hidden'>Impor</span>
      </Button>
      <Button
        className='min-w-0 shrink-0 gap-1'
        onClick={() => {
          setDefaultDate(null)
          setDefaultQuadrant(null)
          setOpen('create')
        }}
      >
        <Plus size={16} />
        <span className='max-sm:hidden'>Buat</span>
      </Button>
    </div>
  )
}
