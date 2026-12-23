import { useEffect, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import type { Activity } from '@/features/activities/data/schema'
import { recordSync, syncKey } from '../api/sync'
import type { KipBatch } from '../lib/export'
import {
  outcomes,
  savedIdentity,
  type Identity,
  type KipEdit,
  type Outcome,
} from '../lib/sync'
import { useExtension } from './use-extension'

const messages = {
  missing:
    'Aktifkan ekstensi RapiBuol untuk KiPApp v1.12 atau lebih baru di profil browser yang memasang aplikasi ini, lalu buka ulang RapiBuol.',
  busy: 'Ekstensi sedang digunakan. Tunggu proses sebelumnya selesai.',
  login: 'Masuk lewat SSO di tab KiPApp, lalu ulangi dari sini.',
  'no-period': 'Periode SKP tidak tersedia di akun KiPApp ini.',
  'too-large': 'Data melebihi 2 MB. Pilih lebih sedikit aktivitas.',
  cancel: 'Penyimpanan dibatalkan.',
  unavailable: 'Koneksi terputus. Periksa daftar KiPApp sebelum mencoba lagi.',
}

export function useKipSave(userId: string) {
  const cache = useQueryClient()
  const { installed, catalog, incompatible } = useExtension()
  const warning =
    incompatible && catalog
      ? `Ekstensi v${installed} terlalu lama. Sinkronisasi memerlukan v${catalog.minimum} atau lebih baru. Perbarui di Settings → Ekstensi KiPApp.`
      : installed === null
        ? 'Versi tidak terbaca. Pastikan ekstensi aktif dan sudah diperbarui di Settings → Ekstensi KiPApp sebelum sinkronisasi.'
        : ''
  const [batch, setBatch] = useState<KipBatch | null>(null)
  const [status, setStatus] = useState('')
  const [saving, setSaving] = useState(false)
  const request = useRef<AbortController | null>(null)
  useEffect(() => () => request.current?.abort(), [userId])

  function save(
    button: HTMLButtonElement,
    data: KipBatch,
    rows: Activity[],
    edits?: KipEdit[]
  ) {
    if (
      incompatible ||
      request.current ||
      rows.length !== data.activities.length ||
      (edits &&
        (edits.length !== rows.length ||
          edits.some(
            (edit, i) =>
              edit.activity !== rows[i] ||
              edit.after !== data.activities[i] ||
              edit.before.remote_id !== edit.baseline.remote_id
          ))) ||
      !rows.length
    )
      return
    const id = crypto.randomUUID()
    const controller = new AbortController()
    request.current = controller
    const { signal } = controller
    let count = 0,
      reserved = false
    let queue = Promise.resolve()
    let timer = window.setTimeout(() => finish(messages.missing), 1800)
    function finish(message: string, keep = false) {
      controller.abort()
      request.current = null
      setSaving(false)
      setStatus(message)
      if (!keep) setBatch(null)
      if (keep) void cache.invalidateQueries({ queryKey: syncKey(userId) })
    }
    async function record(outcome: Outcome, identity?: Identity) {
      await recordSync(userId, id, [
        { activity: rows[count], outcome, identity },
      ])
      reserved = outcome === 'starting' || outcome === 'editing'
    }
    async function receive(value: unknown) {
      if (signal.aborted) return
      if (typeof value === 'string') {
        if (value === 'checking') {
          setStatus('Memeriksa sesi dan periode KiPApp…')
        } else if (Object.prototype.hasOwnProperty.call(messages, value))
          return finish(messages[value as keyof typeof messages])
        else return
      } else {
        if (!value || typeof value !== 'object') return
        if ('error' in value && typeof value.error === 'string')
          return finish(value.error)
        if (
          !('state' in value) ||
          !('saved' in value) ||
          typeof value.saved !== 'number'
        )
          return
        const { state, saved } = value
        if (state === 'starting' && saved === count && !reserved) {
          // Jangan izinkan klik Save sebelum status aman meski tab ditutup.
          try {
            if (edits) await record('editing', edits[count].baseline)
            else await record('starting')
          } finally {
            window.dispatchEvent(
              new CustomEvent(`rapibuol:reserved:${id}:${count}`, {
                detail: reserved && !signal.aborted,
              })
            )
          }
        } else if (
          (state === 'saving' || state === 'done') &&
          reserved &&
          saved === count + 1 &&
          (state === 'done') === (saved === rows.length)
        ) {
          const identity = await savedIdentity(
            'remote' in value ? value.remote : null,
            data.activities[count],
            edits?.[count].baseline.remote_id
          )
          await record(edits ? 'updated' : 'saved', identity)
          count++
          if (state === 'done')
            return finish(
              `${count}/${rows.length} aktivitas terverifikasi. Belum dikirim untuk penilaian.`,
              true
            )
        } else if (
          saved === count &&
          (state === 'blocked' ||
            state === 'stale' ||
            state === 'locked' ||
            state === 'rk-error' ||
            state === 'date-error' ||
            state === 'field-error' ||
            state === 'paused' ||
            state === 'duplicate' ||
            state === 'unverified' ||
            state === 'unavailable')
        ) {
          if (edits) {
            const uncertain =
              reserved && (state === 'unverified' || state === 'unavailable')
            if (reserved)
              await record(
                uncertain ? 'edit-uncertain' : 'edit-blocked',
                edits[count].baseline
              )
            const problem =
              state === 'stale'
                ? 'Data KiPApp berubah sejak pratinjau.'
                : state === 'locked'
                  ? 'Kegiatan sudah dikirim atau terkunci.'
                  : uncertain
                    ? outcomes['edit-uncertain']
                    : outcomes[state]
            return finish(
              `${count}/${rows.length} pembaruan terverifikasi. ${problem} Ambil ulang daftar sebelum melanjutkan.`,
              true
            )
          }
          if (state === 'locked' || state === 'stale')
            return finish(messages.unavailable, true)
          if (reserved || state !== 'paused') await record(state)
          return finish(
            `${count}/${rows.length} aktivitas terverifikasi. ${outcomes[state]}`,
            true
          )
        } else return
        setStatus(
          `${count}/${rows.length} aktivitas terverifikasi. Biarkan dialog ini terbuka sampai selesai.`
        )
      }
      window.clearTimeout(timer)
      timer = window.setTimeout(
        () =>
          finish(
            `${count}/${rows.length} terverifikasi. ${messages.unavailable}`,
            true
          ),
        120000
      )
    }
    signal.addEventListener('abort', () => window.clearTimeout(timer))
    window.addEventListener(
      `rapibuol:kipapp:${id}`,
      (event) => {
        if (!(event instanceof CustomEvent)) return
        queue = queue
          .then(() => receive(event.detail))
          .catch((error: unknown) => {
            finish(
              `${error instanceof Error ? error.message : 'Gagal mencatat status.'} Periksa daftar KiPApp sebelum mencoba lagi.`,
              true
            )
          })
      },
      { signal }
    )
    setBatch(data)
    setSaving(true)
    setStatus('Menghubungkan ke ekstensi…')
    button.dispatchEvent(
      new CustomEvent(
        edits ? 'rapibuol:edit-identity' : 'rapibuol:sync-identity',
        {
          bubbles: true,
          detail: {
            id,
            payload: JSON.stringify(
              edits ? { ...data, before: edits.map((e) => e.before) } : data
            ),
            track: true,
          },
        }
      )
    )
  }
  return { save, batch, status: status || warning, saving, incompatible }
}
