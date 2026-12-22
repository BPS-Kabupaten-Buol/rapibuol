import { z } from 'zod'

/** Kuadran Eisenhower yang dipakai halaman board. */
export const ACTIVITY_QUADRANTS = [
  'do-first',
  'schedule',
  'delegate',
  'eliminate',
] as const

export type ActivityQuadrant = (typeof ACTIVITY_QUADRANTS)[number]

export const activityQuantitiesSchema = z.object({
  volume: z.number().min(0, 'Target minimal 0').nullable(),
  realization: z.number().min(0, 'Realisasi minimal 0'),
})

export const activitySchema = z.object({
  id: z.number(),
  parent_id: z.number().nullish(),
  description: z.string(),
  date: z.string(),
  end_date: z.string().nullable(),
  start_time: z.string().nullable(),
  end_time: z.string().nullable(),
  volume: activityQuantitiesSchema.shape.volume,
  realization: activityQuantitiesSchema.shape.realization.nullish(),
  unit: z.number().nullable(),
  assignor: z.number().nullable(),
  is_done: z.boolean(),
  created_at: z.string(),
  updated_at: z.string().nullable(),
  user_id: z.string(),
  link_bukti_dukung: z.string().nullable(),
  coordinates: z.string().nullable(),
  // Nullable + optional supaya baris lama (sebelum migrasi) tetap valid.
  quadrant: z.enum(ACTIVITY_QUADRANTS).nullish(),
  /** Catatan bebas. */
  notes: z.string().nullish(),
  /** ID dari sumber luar, mis. `google-task:<id>`. */
  external_id: z.string().nullish(),
  kip_rk_id: z.uuid().nullish(),
  kip_revision: z.uuid().optional(),
  kip_capaian: z.string().nullish(),
  kip_progres: z.number().min(0).max(100).nullish(),
})

export type Activity = z.infer<typeof activitySchema>

export type CreateActivityInput = {
  parent_id?: number | null
  description: string
  date: string
  end_date: string | null
  start_time: string | null
  end_time: string | null
  volume: number | null
  realization?: number
  unit: number | null
  assignor: number | null
  is_done: boolean
  user_id: string
  link_bukti_dukung: string | null
  coordinates: string | null
  notes?: string | null
  quadrant?: ActivityQuadrant | null
  external_id?: string | null
  kip_rk_id?: string | null
  kip_capaian?: string | null
  kip_progres?: number | null
}

export type UpdateActivityInput = Partial<CreateActivityInput>
