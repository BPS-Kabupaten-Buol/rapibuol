import { useEffect, useId, useRef } from 'react'
import { z } from 'zod'
import { format } from 'date-fns'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import {
  useIsMutating,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { useAuth } from '@/context/auth-provider'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { Textarea } from '@/components/ui/textarea'
import { DatePicker } from '@/components/date-picker'
import { SelectDropdown } from '@/components/select-dropdown'
import { usePlans } from '@/features/kipapp/api/rencana'
import { PlanPicker } from '@/features/kipapp/components/plan-picker'
import { covers } from '@/features/kipapp/lib/rencana'
import { getTeams } from '@/features/teams/api/teams'
import { getUnits } from '@/features/units/api/units'
import { createActivity, updateActivity } from '../api/activities'
import {
  activityQuantitiesSchema,
  type Activity,
  type ActivityQuadrant,
} from '../data/schema'
import { getActivityAchievement } from '../lib/activity-achievement'
import { isMissingColumn, missingColumnHint } from '../lib/schema-column-error'
import { suggestCapaian } from '../lib/suggest-capaian'
import { ActivityProgress } from './activity-progress'
import { RealizationInput } from './realization-input'

type ActivityMutateDrawerProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  currentRow?: Activity
  /** Prefilled date when creating from a specific day. */
  defaultDate?: Date
  /** Kuadran board tempat aktivitas baru dibuat. */
  defaultQuadrant?: ActivityQuadrant | null
  /** Aktivitas sumber saat membuat salinan. */
  duplicateFrom?: Activity | null
  parentActivity?: Activity | null
  onSaved?: (activity: Activity) => void
  onCloseAutoFocus?: (event: Event) => void
}

const formSchema = z.object({
  description: z.string().min(1, 'Deskripsi harus diisi.'),
  date: z.date(),
  end_date: z.date().optional(),
  start_time: z.string().optional(),
  end_time: z.string().optional(),
  ...activityQuantitiesSchema.shape,
  unit: z.number().min(1, 'Silakan pilih satuan.').nullable().optional(),
  assignor: z.number().nullable().optional(),
  is_done: z.boolean(),
  link_bukti_dukung: z.string().optional(),
  coordinates: z.string().optional(),
  notes: z.string().optional(),
  kip_rk_id: z.string(),
  // null mengikuti saran; string kosong berarti pengguna sengaja menghapusnya.
  kip_capaian: z.string().nullable(),
  kip_progres: z.number().min(0).max(100).nullable(),
})

type ActivityForm = z.infer<typeof formSchema>

type ActivityStats = {
  totalVolume?: number
  pendingCount?: number
}

export function ActivitiesMutateDrawer({
  open,
  onOpenChange,
  currentRow,
  defaultDate,
  defaultQuadrant,
  duplicateFrom,
  parentActivity,
  onSaved,
  onCloseAutoFocus,
}: ActivityMutateDrawerProps) {
  const isUpdate = !!currentRow
  // Nilai awal: baris yang diubah, atau salinan aktivitas, atau form kosong.
  const source = currentRow ?? duplicateFrom ?? null
  const queryClient = useQueryClient()
  const { user } = useAuth()
  const formId = useId()
  const canLink = !parentActivity && !currentRow?.parent_id
  const plans = usePlans(open && canLink)
  const submissionPending = useRef(false)
  const createMutationKey = ['create-activity', user?.id] as const
  const creating =
    useIsMutating({ mutationKey: createMutationKey, exact: true }) > 0

  const { data: teams = [], isLoading: isLoadingTeams } = useQuery({
    queryKey: ['teams'],
    queryFn: getTeams,
  })

  const { data: units = [], isLoading: isLoadingUnits } = useQuery({
    queryKey: ['units'],
    queryFn: getUnits,
  })

  const createMutation = useMutation({
    mutationKey: createMutationKey,
    mutationFn: createActivity,
    retry: false,
    onMutate: async (newActivity) => {
      await queryClient.cancelQueries({ queryKey: ['activities', user?.id] })
      if (user) {
        await queryClient.cancelQueries({ queryKey: ['tasks_today', user.id] })
        await queryClient.cancelQueries({ queryKey: ['stats', user.id] })
      }

      const previousActivities = user
        ? queryClient.getQueryData(['activities', user.id])
        : undefined
      const previousTodayTasks = user
        ? queryClient.getQueryData(['tasks_today', user.id])
        : undefined
      const previousStats = user
        ? queryClient.getQueryData(['stats', user.id])
        : undefined

      const optimisticActivity: Activity = {
        id: Math.random(),
        description: newActivity.description,
        date: newActivity.date,
        end_date: newActivity.end_date,
        start_time: newActivity.start_time,
        end_time: newActivity.end_time,
        volume: newActivity.volume,
        realization: newActivity.realization ?? 0,
        unit: newActivity.unit,
        assignor: newActivity.assignor,
        is_done: newActivity.is_done,
        user_id: newActivity.user_id,
        link_bukti_dukung: newActivity.link_bukti_dukung,
        coordinates: newActivity.coordinates,
        notes: newActivity.notes ?? null,
        kip_rk_id: newActivity.kip_rk_id,
        kip_capaian: newActivity.kip_capaian,
        kip_progres: newActivity.kip_progres,
        quadrant: newActivity.quadrant ?? null,
        created_at: new Date().toISOString(),
        updated_at: null,
      }

      if (user && !newActivity.parent_id) {
        queryClient.setQueryData<Activity[]>(
          ['activities', user.id],
          (old = []) => [optimisticActivity, ...old]
        )
      }

      if (user && !newActivity.parent_id) {
        const today = format(new Date(), 'yyyy-MM-dd')
        if (newActivity.date === today) {
          queryClient.setQueryData<Activity[]>(
            ['tasks_today', user.id],
            (old = []) => [optimisticActivity, ...old]
          )
        }

        const isThisMonth = newActivity.date.startsWith(today.substring(0, 7))
        if (isThisMonth) {
          queryClient.setQueryData<ActivityStats>(['stats', user.id], (old) => {
            if (!old) return old
            return {
              ...old,
              totalVolume: (old.totalVolume ?? 0) + (newActivity.volume ?? 0),
              pendingCount: optimisticActivity.is_done
                ? old.pendingCount
                : (old.pendingCount ?? 0) + 1,
            }
          })
        }
      }

      return { previousActivities, previousTodayTasks, previousStats }
    },
    onError: (err, _newActivity, context) => {
      if (context?.previousActivities && user) {
        queryClient.setQueryData(
          ['activities', user.id],
          context.previousActivities
        )
      }
      if (context?.previousTodayTasks && user) {
        queryClient.setQueryData(
          ['tasks_today', user.id],
          context.previousTodayTasks
        )
      }
      if (context?.previousStats && user) {
        queryClient.setQueryData(['stats', user.id], context.previousStats)
      }
      toast.error(
        isMissingColumn(err, 'realization')
          ? missingColumnHint(
              'realization',
              'docs/migrations/2026-11-16-activity-realization.sql'
            )
          : isMissingColumn(err, 'quadrant')
            ? missingColumnHint(
                'quadrant',
                'docs/migrations/2026-11-10-activity-quadrant.sql'
              )
            : isMissingColumn(err, 'notes')
              ? missingColumnHint(
                  'notes',
                  'docs/migrations/2026-11-12-activity-notes.sql'
                )
              : 'Gagal membuat aktivitas'
      )
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['activities'] })
      queryClient.invalidateQueries({ queryKey: ['subtasks'] })
      queryClient.invalidateQueries({ queryKey: ['subtask-summary'] })
      queryClient.invalidateQueries({ queryKey: ['stats'] })
      queryClient.invalidateQueries({ queryKey: ['heatmap'] })
      queryClient.invalidateQueries({ queryKey: ['tasks_today'] })
      queryClient.invalidateQueries({ queryKey: ['tasks_period'] })
      queryClient.invalidateQueries({ queryKey: ['member-activities-full'] })
    },
    onSuccess: () => {
      toast.success('Aktivitas berhasil dibuat')
    },
  })

  const updateMutation = useMutation({
    mutationFn: ({
      id,
      data,
    }: {
      id: number
      data: Parameters<typeof updateActivity>[1]
    }) => updateActivity(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['activities'] })
      queryClient.invalidateQueries({ queryKey: ['subtasks'] })
      queryClient.invalidateQueries({ queryKey: ['subtask-summary'] })
      queryClient.invalidateQueries({ queryKey: ['tasks_period'] })
      queryClient.invalidateQueries({ queryKey: ['tasks_today'] })
      queryClient.invalidateQueries({ queryKey: ['member-activities-full'] })
      toast.success('Aktivitas berhasil diperbarui')
      queryClient.invalidateQueries({ queryKey: ['stats'] })
    },
    onError: (err) => {
      toast.error(
        isMissingColumn(err, 'realization')
          ? missingColumnHint(
              'realization',
              'docs/migrations/2026-11-16-activity-realization.sql'
            )
          : isMissingColumn(err, 'notes')
            ? missingColumnHint(
                'notes',
                'docs/migrations/2026-11-12-activity-notes.sql'
              )
            : 'Gagal memperbarui aktivitas'
      )
    },
  })

  const form = useForm<ActivityForm>({
    resolver: zodResolver(formSchema),
    defaultValues: source
      ? {
          description: source.description,
          date: new Date(source.date),
          end_date: source.end_date ? new Date(source.end_date) : undefined,
          start_time: source.start_time ?? '',
          end_time: source.end_time ?? '',
          volume: source.volume ?? null,
          realization: isUpdate ? (source.realization ?? 0) : 0,
          unit: source.unit ?? null,
          assignor: source.assignor ?? null,
          // Salinan selalu mulai dari belum selesai.
          is_done: isUpdate ? source.is_done : false,
          link_bukti_dukung: source.link_bukti_dukung ?? '',
          coordinates: source.coordinates ?? '',
          notes: source.notes ?? '',
          kip_rk_id: source.kip_rk_id ?? '',
          kip_capaian: source.kip_capaian?.trim() || null,
          kip_progres: source.kip_progres ?? 100,
        }
      : {
          description: '',
          date: defaultDate ?? new Date(),
          end_date: undefined,
          start_time: '',
          end_time: '',
          volume: null,
          realization: 0,
          unit: null,
          assignor: null,
          is_done: false,
          link_bukti_dukung: '',
          coordinates: '',
          notes: '',
          kip_rk_id: '',
          kip_capaian: null,
          kip_progres: 100,
        },
  })

  const [target, realization, date, endDate, planId, description, unitId] =
    useWatch({
      control: form.control,
      name: [
        'volume',
        'realization',
        'date',
        'end_date',
        'kip_rk_id',
        'description',
        'unit',
      ],
    })
  const suggestion =
    canLink && planId
      ? suggestCapaian(
          description,
          target,
          units.find((unit) => unit.id === unitId)?.name
        )
      : ''
  const start = date && format(date, 'yyyy-MM-dd')
  const end = endDate ? format(endDate, 'yyyy-MM-dd') : null
  const eligible = start
    ? (plans.data?.filter((plan) => covers(plan, start, end)) ?? [])
    : []
  const progress = getActivityAchievement(target, realization)

  const onSubmit = (data: ActivityForm) => {
    if (
      !open ||
      submissionPending.current ||
      (!isUpdate &&
        queryClient.isMutating({
          mutationKey: createMutationKey,
          exact: true,
        }) > 0)
    )
      return

    if (!user) {
      toast.error('Anda harus masuk untuk membuat aktivitas')
      return
    }

    if (
      canLink &&
      data.kip_rk_id &&
      !eligible.some((plan) => plan.id === data.kip_rk_id)
    ) {
      form.setError('kip_rk_id', {
        message: 'Pilih RK sesuai tanggal aktivitas atau lepas kaitannya.',
      })
      return
    }

    const payload = {
      ...(canLink && (data.kip_rk_id || currentRow?.kip_rk_id)
        ? {
            kip_rk_id: data.kip_rk_id || null,
            kip_capaian: data.kip_rk_id
              ? (data.kip_capaian ?? suggestion).trim() || null
              : null,
            kip_progres: data.kip_rk_id ? data.kip_progres : null,
          }
        : {}),
      description: data.description,
      date: format(data.date, 'yyyy-MM-dd'),
      end_date: data.end_date ? format(data.end_date, 'yyyy-MM-dd') : null,
      start_time: data.start_time || null,
      end_time: data.end_time || null,
      volume: data.volume ?? null,
      realization: data.realization,
      unit: data.unit || null,
      assignor: data.assignor || null,
      link_bukti_dukung: data.link_bukti_dukung || null,
      coordinates: data.coordinates || null,
      notes: data.notes?.trim() || null,
      is_done: data.is_done,
      user_id: user.id,
    }

    submissionPending.current = true
    const callbacks = {
      onSuccess: (saved: Activity) => {
        onOpenChange(false)
        if (isUpdate) onSaved?.(saved)
        form.reset()
      },
      onSettled: () => {
        submissionPending.current = false
      },
    }

    if (currentRow) {
      updateMutation.mutate({ id: currentRow.id, data: payload }, callbacks)
    } else {
      createMutation.mutate(
        {
          ...payload,
          parent_id: parentActivity?.id ?? null,
          quadrant: defaultQuadrant ?? duplicateFrom?.quadrant ?? null,
        },
        callbacks
      )
    }
  }

  useEffect(() => {
    if (!open) form.reset()
  }, [open, form])
  const saving = isUpdate ? updateMutation.isPending : creating

  return (
    <Sheet
      open={open}
      onOpenChange={(v) => {
        if (!v && (submissionPending.current || saving)) return
        onOpenChange(v)
        form.reset()
      }}
    >
      <SheetContent
        className='flex w-full flex-col sm:max-w-md'
        onCloseAutoFocus={onCloseAutoFocus}
      >
        <SheetHeader className='text-start'>
          <SheetTitle>
            {isUpdate ? 'Perbarui' : duplicateFrom ? 'Duplikat' : 'Buat'}{' '}
            {parentActivity || currentRow?.parent_id ? 'Subtask' : 'Aktivitas'}
          </SheetTitle>
          <SheetDescription>
            {isUpdate
              ? 'Perbarui aktivitas dengan mengisi informasi yang diperlukan.'
              : duplicateFrom
                ? 'Salinan aktivitas. Sesuaikan tanggalnya sebelum disimpan.'
                : 'Tambahkan aktivitas baru dengan mengisi informasi yang diperlukan.'}{' '}
            Klik Simpan atau tekan Ctrl + Enter.
          </SheetDescription>
        </SheetHeader>
        <Form {...form}>
          <form
            id={formId}
            aria-busy={saving}
            onSubmit={(event) => void form.handleSubmit(onSubmit)(event)}
            onKeyDown={(event) => {
              if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
                event.preventDefault()
                if (!saving && !submissionPending.current)
                  event.currentTarget.requestSubmit()
              }
            }}
            className='flex-1 space-y-4 overflow-y-auto px-4 py-2'
          >
            <FormField
              control={form.control}
              name='description'
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Deskripsi</FormLabel>
                  <FormControl>
                    {/* Ganti Input menjadi Textarea */}
                    <Textarea
                      {...field}
                      placeholder='Masukkan deskripsi aktivitas'
                      className='min-h-[100px] resize-none' // resize-none jika ingin ukurannya tetap
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name='date'
              render={({ field }) => (
                <FormItem className='flex flex-col'>
                  <FormLabel>Tanggal</FormLabel>
                  <DatePicker
                    selected={field.value}
                    onSelect={field.onChange}
                  />
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name='end_date'
              render={({ field }) => (
                <FormItem className='flex flex-col'>
                  <FormLabel>Tanggal Berakhir (Opsional)</FormLabel>
                  <DatePicker
                    selected={field.value}
                    onSelect={field.onChange}
                  />
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className='flex gap-4'>
              <FormField
                control={form.control}
                name='start_time'
                render={({ field }) => (
                  <FormItem className='flex-1'>
                    <FormLabel>Waktu Mulai</FormLabel>
                    <FormControl>
                      <Input type='time' {...field} value={field.value ?? ''} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name='end_time'
                render={({ field }) => (
                  <FormItem className='flex-1'>
                    <FormLabel>Waktu Selesai</FormLabel>
                    <FormControl>
                      <Input type='time' {...field} value={field.value ?? ''} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name='volume'
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Target (Opsional)</FormLabel>
                  <FormControl>
                    <Input
                      type='number'
                      min={0}
                      step='any'
                      {...field}
                      value={field.value ?? ''}
                      onChange={(e) =>
                        field.onChange(
                          e.target.value === '' ? null : Number(e.target.value)
                        )
                      }
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {target != null && (
              <>
                <FormField
                  control={form.control}
                  name='realization'
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Realisasi</FormLabel>
                      <FormControl>
                        <RealizationInput
                          {...field}
                          onValueChange={(value) =>
                            field.onChange(value === '' ? 0 : Number(value))
                          }
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <ActivityProgress target={target} realization={realization} />
              </>
            )}

            <FormField
              control={form.control}
              name='unit'
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Satuan (Opsional)</FormLabel>
                  {isLoadingUnits ? (
                    <div className='flex h-10 items-center justify-center'>
                      <Loader2 className='h-4 w-4 animate-spin' />
                    </div>
                  ) : (
                    <SelectDropdown
                      defaultValue={
                        field.value ? String(field.value) : undefined
                      }
                      onValueChange={(val) =>
                        field.onChange(val ? Number(val) : null)
                      }
                      placeholder='Pilih satuan'
                      items={units.map((u) => ({
                        label: u.name,
                        value: String(u.id),
                      }))}
                    />
                  )}
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name='assignor'
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Tim Pemberi Tugas (Opsional)</FormLabel>
                  {isLoadingTeams ? (
                    <div className='flex h-10 items-center justify-center'>
                      <Loader2 className='h-4 w-4 animate-spin' />
                    </div>
                  ) : (
                    <SelectDropdown
                      defaultValue={
                        field.value ? String(field.value) : undefined
                      }
                      onValueChange={(val) =>
                        field.onChange(val ? Number(val) : null)
                      }
                      placeholder='Pilih tim'
                      items={teams.map((t) => ({
                        label: t.name,
                        value: String(t.id),
                      }))}
                    />
                  )}
                  <FormMessage />
                </FormItem>
              )}
            />

            {canLink && (
              <fieldset className='min-w-0 space-y-3 rounded-lg border p-3'>
                <legend className='px-1 text-sm font-medium'>
                  KiPApp (opsional)
                </legend>
                <FormField
                  control={form.control}
                  name='kip_rk_id'
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Rencana Kinerja</FormLabel>
                      <FormControl>
                        <PlanPicker {...field} plans={eligible} optional />
                      </FormControl>
                      <FormMessage />
                      <FormDescription className='wrap-anywhere'>
                        {plans.isError
                          ? 'RK gagal dimuat. Periksa koneksi dan migrasi KiPApp.'
                          : plans.isLoading
                            ? 'Memuat RK…'
                            : planId
                              ? (eligible.find((p) => p.id === planId)
                                  ?.periode ??
                                'Periksa periode RK dan rentang tanggal aktivitas.')
                              : !eligible.length
                                ? 'Impor RK untuk tanggal ini melalui menu RK KiPApp.'
                                : `${eligible.length} RK sesuai tanggal aktivitas. Boleh dikosongkan.`}
                      </FormDescription>
                    </FormItem>
                  )}
                />
                {planId && (
                  <>
                    <FormField
                      control={form.control}
                      name='kip_capaian'
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>
                            Capaian SKP (wajib untuk ekspor KiPApp)
                          </FormLabel>
                          <FormControl>
                            <Textarea
                              {...field}
                              value={field.value ?? suggestion}
                              placeholder='Uraikan hasil kegiatan, minimal 10 karakter untuk ekspor.'
                            />
                          </FormControl>
                          {field.value === null && suggestion && (
                            <FormDescription>
                              Saran otomatis. Tekan Simpan agar tersimpan.
                            </FormDescription>
                          )}
                          <Button
                            type='button'
                            variant='link'
                            size='sm'
                            className='min-h-11 justify-self-start px-0'
                            disabled={!suggestion || field.value === null}
                            onClick={() => field.onChange(null)}
                          >
                            Buat ulang capaian
                          </Button>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name='kip_progres'
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Progres KiPApp (%)</FormLabel>
                          <FormControl>
                            <Input
                              {...field}
                              type='number'
                              min={0}
                              max={100}
                              step='any'
                              value={field.value ?? ''}
                              onChange={(e) =>
                                field.onChange(
                                  e.target.value === ''
                                    ? null
                                    : e.target.valueAsNumber
                                )
                              }
                              placeholder={
                                progress === null || progress > 100
                                  ? 'Isi progres 0–100'
                                  : `Otomatis: ${progress}%`
                              }
                            />
                          </FormControl>
                          <p className='text-sm text-muted-foreground'>
                            Nilai awal 100%. Sesuaikan dengan hasil pekerjaan
                            atau kosongkan untuk mengikuti realisasi / target.
                          </p>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </>
                )}
              </fieldset>
            )}
            <FormField
              control={form.control}
              name='link_bukti_dukung'
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    Link Bukti Dukung{' '}
                    {canLink && planId
                      ? '(wajib untuk ekspor KiPApp)'
                      : '(Opsional)'}
                  </FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      placeholder='Masukkan link bukti dukung'
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name='coordinates'
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Koordinat (Opsional)</FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      placeholder='Masukkan koordinat (contoh: 1.1725404, 121.4214115)'
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name='is_done'
              render={({ field }) => (
                <FormItem className='flex flex-row items-center space-y-0 space-x-3 rounded-md border p-4 shadow'>
                  <FormControl>
                    <Checkbox
                      checked={field.value}
                      disabled={!!parentActivity?.is_done}
                      onCheckedChange={field.onChange}
                    />
                  </FormControl>
                  <div className='space-y-1 leading-none'>
                    <FormLabel>Tandai Selesai</FormLabel>
                  </div>
                </FormItem>
              )}
            />

            <div className='border-t pt-4'>
              <FormField
                control={form.control}
                name='notes'
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Catatan (Opsional)</FormLabel>
                    <FormControl>
                      <Textarea
                        {...field}
                        placeholder='Catatan bebas, mis. kendala atau hal yang perlu diingat'
                        className='min-h-[80px] resize-none'
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
          </form>
        </Form>
        <SheetFooter className='gap-2 pt-2'>
          <SheetClose asChild>
            <Button variant='outline' className='min-h-11' disabled={saving}>
              Tutup
            </Button>
          </SheetClose>
          <Button
            form={formId}
            type='submit'
            className='min-h-11 text-base'
            disabled={saving}
          >
            {saving && (
              <Loader2
                className='size-4 motion-safe:animate-spin'
                aria-hidden='true'
              />
            )}
            {saving ? 'Menyimpan…' : 'Simpan'}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  )
}
