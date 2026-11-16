import {
  addDays,
  addMinutes,
  differenceInCalendarDays,
  format,
  parseISO,
  startOfDay,
} from 'date-fns'
import type { Activity } from '../../activities/data/schema'
import { groupActivitiesByDay } from './group-activities-by-day.ts'

export type TimedSegment = {
  activity: Activity
  startMinute: number
  endMinute: number
  topMinute: number
  bottomMinute: number
  column: number
  columns: number
}

function minutes(value: string | null): number | null {
  const match = /^(\d{2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?$/.exec(value ?? '')
  if (!match) return null
  const hours = Number(match[1])
  const minute = Number(match[2])
  const second = Number(match[3] ?? 0)
  return hours <= 24 &&
    minute < 60 &&
    second < 60 &&
    (hours < 24 || (minute === 0 && second === 0))
    ? hours * 60 + minute
    : null
}

function timedRange(activity: Activity) {
  const from = minutes(activity.start_time)
  const to = minutes(activity.end_time)
  if (
    (activity.start_time && from === null) ||
    (activity.end_time && to === null) ||
    from === 1440
  )
    return null
  const first = parseISO(activity.date)
  const last = parseISO(activity.end_date ?? activity.date)
  if (Number.isNaN(first.getTime()) || Number.isNaN(last.getTime())) return null
  if (last > first) return null
  const start = startOfDay(first)
  const end = startOfDay(last < first ? first : last)
  if (from !== null) {
    start.setMinutes(from)
    if (to === null) return { start, end: addMinutes(start, 60) }
    end.setMinutes(to)
    return end > start ? { start, end } : null
  }
  if (to !== null) {
    end.setMinutes(to)
    return { start: addMinutes(end, -60), end }
  }
  return null
}

function placeOverlaps(segments: TimedSegment[]): TimedSegment[] {
  const ordered = segments.sort(
    (a, b) =>
      a.topMinute - b.topMinute ||
      b.bottomMinute - a.bottomMinute ||
      a.activity.id - b.activity.id
  )
  let group: TimedSegment[] = []
  let ends: number[] = []
  let groupEnd = 0
  const finishGroup = () => {
    for (const segment of group) segment.columns = ends.length
    group = []
    ends = []
  }
  for (const segment of ordered) {
    if (group.length && segment.topMinute >= groupEnd) finishGroup()
    let column = ends.findIndex((end) => end <= segment.topMinute)
    if (column === -1) column = ends.length
    ends[column] = segment.bottomMinute
    segment.column = column
    group.push(segment)
    groupEnd = Math.max(...ends)
  }
  finishGroup()
  return ordered
}

export function buildTimeGridDays(days: Date[], activities: Activity[]) {
  const entries = activities.map((activity) => ({
    activity,
    range: timedRange(activity),
  }))
  const sticky = groupActivitiesByDay(
    entries.filter((entry) => !entry.range).map((entry) => entry.activity)
  )

  return days.map((day) => {
    const start = startOfDay(day)
    const end = addDays(start, 1)
    const segments: TimedSegment[] = []
    for (const { activity, range } of entries) {
      if (
        !range ||
        range.start >= end ||
        range.end <= start ||
        differenceInCalendarDays(day, parseISO(activity.date)) >= 62
      )
        continue
      const startMinute =
        range.start <= start
          ? 0
          : range.start.getHours() * 60 + range.start.getMinutes()
      const endMinute =
        range.end >= end
          ? 1440
          : range.end.getHours() * 60 + range.end.getMinutes()
      // Bar pendek tetap bisa dibuka; penempatan overlap memakai batas visual yang sama.
      const topMinute = Math.min(startMinute, 1410)
      segments.push({
        activity,
        startMinute,
        endMinute,
        topMinute,
        bottomMinute: Math.max(endMinute, topMinute + 30),
        column: 0,
        columns: 1,
      })
    }
    return {
      day,
      allDay: sticky.get(format(day, 'yyyy-MM-dd')) ?? [],
      timed: placeOverlaps(segments),
    }
  })
}

export function formatGridTime(minute: number): string {
  return `${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`
}

export function getTimeGridScrollTop(
  minute: number,
  hourHeight: number,
  viewportHeight: number
): number {
  return Math.max(
    0,
    Math.min(
      24 * hourHeight - viewportHeight,
      (minute / 60) * hourHeight - viewportHeight / 4
    )
  )
}
