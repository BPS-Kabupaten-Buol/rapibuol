import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Activity } from '../../activities/data/schema.ts'
import { activitiesCsv, readActivitiesCsv } from './csv.ts'
import { prepareKip, previewKip } from './export.ts'
import { compareVersions, readCatalog } from './extension.ts'
import { parsePresensi, presensiActivity } from './presensi.ts'
import {
  assignmentRows,
  filterPlans,
  groupPlans,
  removablePlans,
  periodLabel,
  planChanges,
  eligiblePlans,
  parsePlans,
  comparePlans,
} from './rencana.ts'
import {
  canSend,
  compareKip,
  editFields,
  saveNeedsReview,
  savedIdentity,
  syncStatus,
  type SyncEntry,
} from './sync.ts'

test('pembaruan membandingkan nomor versi dan membatasi unduhan ke ZIP lokal', () => {
  const releases = ['1.9.9', '1.14.0', '1.12.1'].map((version) => ({
    version,
    changes: 'Rilis',
  }))
  const catalog = readCatalog({ minimum: '1.12.0', releases })
  assert.ok(catalog)
  assert.equal(catalog.url, '/downloads/rapibuol-kipapp-1.14.0.zip')
  assert.ok(compareVersions('1.9.9', catalog.minimum) < 0)
  assert.equal(compareVersions('1.14.0', catalog.latest), 0)
  assert.ok(compareVersions('1.14.1', catalog.latest) > 0)
  assert.equal(readCatalog({ minimum: '1.15.0', releases }), null)
  assert.equal(readCatalog({ minimum: '1.12.0', releases: [] }), null)
  assert.equal(
    readCatalog({
      minimum: '1.12.0',
      releases: [{ version: '../other', changes: 'Rilis' }],
    }),
    null
  )
})

const input = {
  version: 1,
  tahun: 2026,
  periode: '1 Juli - 30 September (Triwulan III)',
  rencana_kinerja: [
    {
      kip_rk_id: '009',
      nama: 'Statistik daerah',
      jenis: 'Utama',
      jumlah_iki: 2,
    },
  ],
}
const log = {
  tanggal: '2026-07-01',
  jamCatat: '08:15',
  deskripsi: 'Survei; "data"',
}
const pack = (presensi: unknown[]) =>
  JSON.stringify({
    version: 1,
    tahun: input.tahun,
    periode: input.periode,
    presensi,
  })

test('Presensi CSV dan JSON menghasilkan log yang sama tanpa membuat jam kerja atau status selesai', async () => {
  const json = await parsePresensi(pack([log]))
  const csv = await parsePresensi(
    `\uFEFFTahun;Periode SKP;Tanggal;Jam Catat;Deskripsi\r\n2026;${input.periode};1/7/2026;8:15:00;"Survei; ""data"""`
  )
  assert.deepEqual(csv, json)
  const row = presensiActivity(json.rows[0], 'owner')
  assert.equal(row.user_id, 'owner')
  assert.equal(row.description, log.deskripsi)
  assert.equal(row.date, log.tanggal)
  assert.match(row.notes ?? '', /08:15/)
  assert.deepEqual(
    [row.start_time, row.end_time, row.is_done],
    [null, null, false]
  )
})

test('Presensi menggabungkan pengulangan, bukan kegiatan berbeda pada jam yang sama', async () => {
  const file = await parsePresensi(
    pack([
      log,
      { ...log, deskripsi: ' Survei;  "data" ' },
      { ...log, deskripsi: 'Rapat tim' },
      { ...log, jamCatat: '08:16' },
      { ...log, tanggal: '2026-09-30' },
      { ...log, deskripsi: 'Presensi pulang' },
      { ...log, deskripsi: 'PRESENSI MASUK' },
    ])
  )
  assert.equal(file.repeated, 1)
  assert.equal(new Set(file.rows.map((row) => row.externalId)).size, 6)
  assert.deepEqual(
    file.rows.filter((row) => row.attendance).map((r) => r.deskripsi),
    ['Presensi pulang', 'PRESENSI MASUK']
  )
})

test('Presensi menolak seluruh berkas jika periode, tanggal, jam, atau sumber tidak sesuai', async () => {
  await assert.rejects(parsePresensi(JSON.stringify(input)), /Presensi/)
  for (const invalid of [
    { tanggal: '2026-06-30' },
    { tanggal: '2026-09-31' },
    { tanggal: '2026-10-01' },
    { jamCatat: '24:00' },
    { deskripsi: '   ' },
    { user_id: 'lain' },
  ]) {
    await assert.rejects(
      parsePresensi(pack([log, { ...log, ...invalid }])),
      /Log ke-2/
    )
  }
  await assert.rejects(
    parsePresensi(
      `Tahun,Periode SKP,Tanggal,Jam Catat,Deskripsi\n2026,${input.periode},2026-07-01,08:15,A\n2026,Lainnya,2026-07-02,08:15,B`
    ),
    /periode/
  )
})

const plans = parsePlans(JSON.stringify(input), 'owner')
const saved = { ...plans[0], id: 'plan' }

test('pencarian RK berdasarkan nama dan ID tetap memisahkan periode lintas tahun', () => {
  const previous = { ...saved, id: 'previous', tahun: 2025 }
  const other = { ...saved, id: 'other', kip_rk_id: '902', nama: 'Publikasi' }
  const list = [saved, previous, other]
  assert.deepEqual(filterPlans(list, periodLabel(saved), ' DAERAH '), [saved])
  assert.deepEqual(filterPlans(list, '', '#009'), [saved, previous])
  assert.deepEqual(filterPlans(list, periodLabel(previous), 'Publikasi'), [])
})

test('pencarian memisahkan sasaran serupa, periode berbeda, dan ID berawalan nol', () => {
  const padi = { ...saved, nama: 'Pengawasan KSA Padi tepat waktu' }
  const jagung = {
    ...saved,
    id: 'j',
    kip_rk_id: '018',
    nama: 'Pengawasan KSA Jagung tepat waktu',
  }
  const old = { ...padi, id: 'old', tahun: 2025 }
  const survey = { ...saved, nama: 'Pemeriksaan dokumen Sakernas' }
  assert.deepEqual(filterPlans([padi, survey], '', 'ksa'), [padi])
  assert.deepEqual(filterPlans([padi, survey], '', 'sak'), [survey])
  const results = filterPlans([padi, jagung, old], '', ' padi  KSA ')
  assert.deepEqual([...groupPlans(results).values()], [[padi], [old]])
  assert.deepEqual(filterPlans([padi, jagung], '', 'ksa #018'), [jagung])
  assert.deepEqual(filterPlans([padi, jagung], '', 'jagung #009'), [])
})

test('pilih semua hanya menghapus hasil filter dengan jumlah aktivitas nol yang terverifikasi', () => {
  const free = { ...saved, synced_at: '2026-12-01', activities: [{ count: 0 }] }
  const linked = { ...free, id: 'linked', activities: [{ count: 2 }] }
  const unknown = { ...free, id: 'unknown', activities: undefined }
  const hidden = { ...free, id: 'hidden', nama: 'Publikasi' }
  const visible = filterPlans([free, linked, unknown, hidden], '', 'statistik')
  assert.deepEqual(removablePlans(visible), [free])
})

test('edit RK menolak perubahan ID dan periode, nama kosong, serta jumlah IKI tidak sah', () => {
  const valid = { nama: ' Nama RK ', jenis: 'Tambahan', jumlah_iki: 0 }
  assert.equal(planChanges.parse(valid).nama, 'Nama RK')
  for (const patch of [
    { nama: '  ' },
    { kip_rk_id: '111' },
    { periode: 'lain' },
    { jumlah_iki: -1 },
    { jumlah_iki: 1.5 },
  ]) {
    assert.equal(planChanges.safeParse({ ...valid, ...patch }).success, false)
  }
})
const activity: Activity = {
  id: 12,
  user_id: 'owner',
  kip_rk_id: saved.id,
  kip_capaian: 'Dua tabel disusun',
  date: '2026-07-01',
  end_date: '2026-09-30',
  start_time: '09:00:00',
  end_time: '10:30:00',
  volume: 4,
  realization: 2,
  description: 'Menyusun tabel',
  is_done: true,
  link_bukti_dukung: 'https://example.org/bukti',
  coordinates: null,
  unit: null,
  assignor: null,
  created_at: '',
  updated_at: null,
  notes: 'Catatan pribadi',
}

test('Save baru diakui setelah verifikasi; hanya yang belum dikirim dan gagal aman diulang', () => {
  const row = { ...activity, kip_revision: 'v1' }
  const entry: SyncEntry = {
    activity_id: row.id,
    revision: 'v1',
    created_at: '',
    outcome: 'saved',
  }
  assert.equal(syncStatus(row, entry), 'synced')
  assert.equal(syncStatus({ ...row, kip_revision: 'v2' }, entry), 'changed')
  assert.equal(syncStatus(row, { ...entry, outcome: 'matched' }), 'synced')
  for (const outcome of [
    'starting',
    'duplicate',
    'unavailable',
    'unverified',
  ] as const) {
    assert.equal(syncStatus(row, { ...entry, outcome }), 'uncertain')
  }
  for (const outcome of [
    'blocked',
    'rk-error',
    'date-error',
    'field-error',
  ] as const)
    assert.equal(syncStatus(row, { ...entry, outcome }), 'failed')
  assert.equal(syncStatus(row, { ...entry, outcome: 'absent' }), 'pending')
  assert.equal(syncStatus(row), 'pending')
  assert.deepEqual(
    (['synced', 'pending', 'failed', 'changed', 'uncertain'] as const).filter(
      canSend
    ),
    ['pending', 'failed']
  )
  assert.equal(canSend(undefined), false)
})

test('arahkan pemeriksaan untuk duplikat atau hasil tidak pasti, bukan galat isian sebelum simpan', () => {
  for (const outcome of ['duplicate', 'unverified', 'unavailable'] as const)
    assert.equal(saveNeedsReview(outcome), true)
  for (const outcome of ['field-error', 'date-error', 'paused'] as const)
    assert.equal(saveNeedsReview(outcome), false)
})

test('blokir duplikat pada RK dan rentang sama termasuk perbedaan kapital dan spasi', () => {
  const other = { ...activity, id: 13, description: ' MENYUSUN   Tabel ' }
  assert.match(
    previewKip([activity, other], [saved], 'owner').errors[0],
    /serupa/
  )
  assert.ok(
    previewKip([activity, { ...other, end_date: null }], [saved], 'owner').data
  )
})

const local = { ...activity, kip_revision: 'v1' }
const remote = {
  remote_id: '001234567890123456789',
  rk_id: '009',
  tanggal: local.date,
  tanggalSelesai: local.end_date,
  jamMulai: '09:00',
  jamSelesai: '10:30',
  progres: 50,
  dikirim: false,
  kegiatan: ' menyusun   TABEL ',
  capaian: local.kip_capaian,
  dataDukung: local.link_bukti_dukung,
  skp: true,
}
const legacy: SyncEntry = {
  activity_id: local.id,
  revision: 'v1',
  outcome: 'saved',
  created_at: '',
}
async function compare(
  kegiatan: unknown[],
  entry?: SyncEntry,
  row = local,
  all = [row],
  editable: boolean | undefined = true
) {
  return (
    await compareKip(
      { version: 1, tahun: 2026, periode: input.periode, kegiatan, editable },
      all,
      [row],
      [saved],
      'owner',
      entry ? new Map([[entry.activity_id, entry]]) : new Map()
    )
  ).rows[0]
}

test('pencocokan menyebut hanya kolom yang belum diisi di KiPApp', async () => {
  const missingEvidence = { ...remote, dataDukung: '' }
  const row = await compare([missingEvidence])
  assert.equal(row.action, undefined)
  assert.match(row.reason, /Link Bukti Dukung belum diisi di KiPApp/)
  assert.doesNotMatch(row.reason, /Capaian SKP|Progres/)
  const bothMissing = await compare([{ ...missingEvidence, capaian: '' }])
  assert.match(bothMissing.reason, /Link Bukti Dukung belum diisi di KiPApp/)
  assert.doesNotMatch(bothMissing.reason, /Capaian SKP belum diisi/)
  const entry = { ...legacy, ...(await compare([remote])).identity }
  const linked = await compare([missingEvidence], entry)
  assert.match(linked.reason, /Link Bukti Dukung belum diisi di KiPApp/)
  assert.doesNotMatch(linked.reason, /Capaian SKP|Progres/)
  const missingNarrative = await compare([{ ...remote, capaian: ' ' }])
  assert.match(missingNarrative.reason, /Capaian SKP belum diisi di KiPApp/)
  assert.doesNotMatch(missingNarrative.reason, /Link Bukti Dukung|Progres/)
})

test('rekonsiliasi hanya satu lawan satu, lintas akun dan periode ditolak', async () => {
  assert.equal((await compare([remote])).action, 'matched')
  await assert.rejects(compare([remote, remote]), /ganda/)
  assert.equal(
    (await compare([remote, { ...remote, remote_id: '2' }])).action,
    undefined
  )
  const other = { ...local, id: 33 }
  assert.equal(
    (await compare([remote], undefined, local, [local, other])).action,
    undefined
  )
  assert.equal(
    (
      await compare([remote], undefined, local, [
        local,
        { ...other, user_id: 'lain' },
      ])
    ).action,
    'matched'
  )
  for (const patch of [
    { rk_id: '9' },
    { tanggalSelesai: null },
    { skp: false },
    { capaian: 'Berbeda' },
    { dataDukung: '' },
    { kegiatan: 'Menyusun tabel laporan' },
    { progres: 0 },
    { jamMulai: '08:00' },
  ])
    assert.equal((await compare([{ ...remote, ...patch }])).action, undefined)
  await assert.rejects(
    compare([{ ...remote, tanggal: '2026-06-30' }]),
    /periode/
  )
  for (const patch of [
    { pegawai: 'rahasia' },
    { remote_id: 123 },
    { remote_id: '' },
    { jamSelesai: null },
    { progres: 101 },
  ])
    await assert.rejects(compare([{ ...remote, ...patch }]), /tidak valid/)
  const entry = { ...legacy, outcome: 'unverified' as const }
  assert.equal((await compare([])).action, undefined)
  assert.equal((await compare([], entry)).action, 'absent')
  assert.equal(
    (await compare([], { ...entry, revision: 'old' })).action,
    undefined
  )
})

test('Save dan pencocokan riwayat lama menyimpan identitas yang sama tanpa teks pribadi', async () => {
  const sent = previewKip([local], [saved], 'owner').data!.activities[0]
  const receipt = await savedIdentity(remote, sent)
  const match = await compare([remote], legacy)
  assert.equal(match.action, 'matched')
  assert.deepEqual(match.identity, receipt)
  assert.equal(receipt.remote_id, remote.remote_id)
  assert.match(receipt.remote_hash, /^[a-f0-9]{64}$/)
  assert.deepEqual(Object.keys(receipt).sort(), ['remote_hash', 'remote_id'])
  for (const patch of [
    { progres: 51 },
    { jamSelesai: '10:45' },
    { dikirim: true },
    { skp: false },
    { kegiatan: 'Pekerjaan lain' },
    { remote_id: null },
  ])
    await assert.rejects(
      savedIdentity({ ...remote, ...patch }, sent),
      /tidak sesuai/
    )
  const entry = { ...legacy, ...receipt }
  assert.equal((await compare([remote], entry)).action, undefined)
  assert.equal(
    (await compare([remote], { ...entry, activity_id: 99 })).action,
    undefined
  )
})

test('ID hilang: izinkan ulang hanya setelah diperiksa, atau tautkan pengganti identik tanpa Add', async () => {
  const entry = {
    ...legacy,
    ...(await compare([remote])).identity,
    event_id: '90071992547409933',
  }
  const missing = await compare([], entry)
  assert.equal(missing.change, 'missing')
  assert.equal(missing.action, 'absent')
  assert.equal(missing.replaces, entry.event_id)
  assert.equal(missing.identity, undefined)
  assert.equal(canSend(syncStatus(local, entry)), false)
  assert.equal(
    canSend(syncStatus(local, { ...entry, outcome: missing.action })),
    true
  )
  const next = { ...remote, remote_id: '0003' }
  const replacement = await compare([next], entry)
  assert.equal(replacement.action, 'matched')
  assert.equal(replacement.replaces, entry.event_id)
  assert.equal(replacement.identity?.remote_id, next.remote_id)
  assert.equal(replacement.edit, undefined)
  assert.equal((await compare([remote, next], entry)).action, undefined)
  assert.equal(
    (await compare([{ ...next, progres: 75 }], entry)).action,
    undefined
  )
  assert.equal(
    (await compare([next, { ...next, remote_id: '4' }], entry)).action,
    undefined
  )
  assert.equal(
    (await compare([], entry, local, [local, { ...local, id: 14 }])).action,
    undefined
  )
  assert.equal(
    (
      await compare([], {
        ...entry,
        outcome: 'editing',
        created_at: new Date().toISOString(),
      })
    ).action,
    undefined
  )
  const other = { ...entry, activity_id: 99, remote_id: next.remote_id }
  const result = await compareKip(
    { version: 1, tahun: 2026, periode: input.periode, kegiatan: [next] },
    [local],
    [local],
    [saved],
    'owner',
    new Map([
      [local.id, entry],
      [99, other],
    ])
  )
  assert.equal(result.rows[0].action, undefined)
})

test('antrean melewati aktivitas belum selesai sebelum validasi tanggal dan duplikat', () => {
  const same = { ...local, id: 13, is_done: false }
  const invalid = { ...same, id: 14, end_date: '2026-10-01' }
  const rows = [same, invalid, local]
  const queue = prepareKip(rows, [saved], 'owner')
  assert.deepEqual(queue.errors, [])
  assert.deepEqual(queue.groups.values().next().value?.rows, [local])
  assert.deepEqual(
    previewKip(rows, [saved], 'owner').data?.activities.map(
      (row) => row.activity_id
    ),
    [String(local.id)]
  )
  assert.deepEqual(previewKip([invalid], [saved], 'owner'), {
    data: null,
    errors: [],
  })
})

test('Laporan melewati isian tidak lengkap tanpa menggeser pasangan Save atau mencampur periode SKP', () => {
  const second = {
    ...saved,
    id: 'annual',
    periode: '1 Januari - 31 Desember (Tahunan)',
  }
  const zero = { ...local, id: 13, kip_progres: 0 }
  const annual = { ...local, id: 14, kip_rk_id: second.id }
  const last = { ...local, id: 15, description: 'Validasi data kecamatan' }
  const invalid = [
    { ...local, kip_capaian: '' },
    { ...local, id: 16, kip_rk_id: null },
    { ...local, id: 17, start_time: '09:07:00' },
    { ...local, id: 18, link_bukti_dukung: 'invalid' },
    { ...local, id: 19, end_date: '2026-10-01' },
    { ...local, id: 20, description: 'a          b' },
    { ...local, id: 21, user_id: 'other' },
  ]
  const queue = prepareKip(
    [...invalid, zero, annual, { ...zero, id: 22 }, last],
    [saved, second],
    'owner'
  )
  assert.equal(queue.errors.length, invalid.length + 1)
  assert.match(queue.errors.join(' '), /interval 15 menit/)
  assert.match(queue.errors.join(' '), /kegiatan serupa/)
  const [one, two] = queue.groups.values()
  assert.deepEqual(one.rows, [zero, last])
  assert.deepEqual(
    one.data.activities.map((a) => [a.activity_id, a.progres]),
    [
      ['13', 0],
      ['15', 50],
    ]
  )
  assert.deepEqual(two.rows, [annual])
  assert.equal(two.data.periode, second.periode)
  assert.equal(prepareKip(invalid, [saved], 'owner').groups.size, 0)
})

test('ID yang sama mendeteksi perubahan lokal, perubahan KiPApp, konflik dan data yang kembali sama', async () => {
  const entry = { ...legacy, ...(await compare([remote])).identity }
  const edited = { ...local, kip_revision: 'v2', kip_progres: 75 }
  assert.equal((await compare([remote], entry)).change, undefined)
  assert.equal((await compare([remote], entry, edited)).change, 'local')
  for (const patch of [
    { rk_id: '77' },
    { tanggal: '2026-07-03' },
    { kegiatan: 'Deskripsi lain' },
    { jamMulai: '08:00' },
    { capaian: 'Data baru' },
    { dataDukung: 'https://example.org/lain' },
    { progres: 0 },
    { skp: false },
  ]) {
    const data = [{ ...remote, ...patch }]
    const changed = await compare(data, entry)
    assert.equal(changed.change, 'remote')
    assert.equal(changed.action, undefined)
    const conflict = await compare(data, entry, edited)
    assert.equal(conflict.change, 'conflict')
    assert.equal(conflict.action, undefined)
  }
  const moved = { ...edited, kip_rk_id: 'different' }
  assert.equal((await compare([remote], entry, moved)).change, 'local')
  assert.equal(
    (await compare([{ ...remote, progres: 25 }], entry, moved)).change,
    'conflict'
  )
  const equal = await compare(
    [{ ...remote, kegiatan: local.description, progres: 75 }],
    entry,
    edited
  )
  assert.equal(equal.action, 'matched')
  assert.notEqual(equal.identity?.remote_hash, entry.remote_hash)
  assert.equal(
    (await compare([{ ...remote, dikirim: true }], entry)).remote?.dikirim,
    true
  )
})

test('Edit menampilkan nilai sebenarnya, termasuk progres nol, dan hanya memperbarui ID yang sama', async () => {
  const before = { ...remote, kegiatan: local.description }
  const entry = { ...legacy, ...(await compare([before])).identity }
  const activity = {
    ...local,
    kip_revision: 'v2',
    kip_progres: 0,
    kip_capaian: 'Dua tabel direvisi',
  }
  const change = await compare([before], entry, activity)
  assert.ok(change.edit)
  const unfinished = await compare([before], entry, {
    ...activity,
    is_done: false,
  })
  assert.equal(unfinished.edit, undefined)
  assert.match(unfinished.reason ?? '', /Tandai aktivitas Selesai/)
  assert.equal(change.edit.overwrite, false)
  assert.deepEqual(editFields(change.edit), [
    ['Progres', '50%', '0%'],
    ['Capaian SKP', local.kip_capaian, activity.kip_capaian],
  ])
  assert.deepEqual(change.edit.before, before)
  const after = { ...before, progres: 0, capaian: activity.kip_capaian }
  const receipt = await savedIdentity(
    after,
    change.edit.after,
    before.remote_id
  )
  assert.equal(receipt.remote_id, before.remote_id)
  await assert.rejects(
    savedIdentity(
      { ...after, remote_id: '456' },
      change.edit.after,
      before.remote_id
    ),
    /tidak sesuai/
  )
  assert.equal(
    syncStatus(activity, {
      ...entry,
      ...receipt,
      outcome: 'updated',
      revision: activity.kip_revision,
    }),
    'synced'
  )
  assert.equal(
    (await compare([{ ...before, progres: 55 }], entry, activity)).edit
      ?.overwrite,
    true
  )
  assert.equal(
    (await compare([{ ...before, progres: 55 }], entry, local)).edit?.overwrite,
    true
  )
})

test('Edit tidak tersedia untuk ID hilang, SKP terkunci, sudah dikirim, duplikat dan isian tidak lengkap', async () => {
  const entry = { ...legacy, ...(await compare([remote])).identity }
  const changed = { ...local, kip_revision: 'v2', kip_progres: 75 }
  assert.equal(
    (await compare([remote], entry, changed, [changed], false)).edit,
    undefined
  )
  assert.equal((await compare([remote], legacy, changed)).edit, undefined)
  assert.equal(
    (await compare([{ ...remote, remote_id: '77' }], entry, changed)).edit,
    undefined
  )
  assert.equal(
    (await compare([{ ...remote, dikirim: true }], entry, changed)).edit,
    undefined
  )
  assert.equal(
    (await compare([remote, { ...remote, remote_id: '77' }], entry, changed))
      .edit,
    undefined
  )
  for (const patch of [
    { link_bukti_dukung: '' },
    { kip_capaian: '' },
    { start_time: '09:12:00' },
    { end_date: '2026-10-01' },
  ])
    assert.equal(
      (await compare([remote], entry, { ...changed, ...patch })).edit,
      undefined
    )
})

test('Edit terputus tidak menjadi Add dan pencocokan dapat memulihkan hasil yang sudah sama', async () => {
  const before = { ...remote, kegiatan: local.description }
  const entry = {
    ...legacy,
    ...(await compare([before])).identity,
    revision: 'v2',
    baseline_revision: 'v1',
    created_at: new Date().toISOString(),
  }
  const row = { ...local, kip_revision: 'v2', kip_progres: 70 }
  for (const outcome of [
    'editing',
    'edit-uncertain',
    'edit-blocked',
  ] as const) {
    const state = { ...entry, outcome }
    assert.equal(canSend(syncStatus(row, state)), false)
    const change = await compare([before], state, row)
    if (outcome === 'editing') assert.equal(change.edit, undefined)
    else {
      assert.equal(change.change, 'local')
      assert.equal(
        (await compare([{ ...before, progres: 70 }], state, row)).action,
        'matched'
      )
    }
  }
})

test('pratinjau Edit menunjukkan RK, jadwal, bukti, teks dan centang yang akan ditimpa', async () => {
  const entry = { ...legacy, ...(await compare([remote])).identity }
  const data = {
    ...remote,
    rk_id: '123',
    tanggal: '2026-07-08',
    tanggalSelesai: null,
    jamMulai: null,
    jamSelesai: null,
    kegiatan: 'Nama kegiatan sebelumnya',
    capaian: 'Capaian sebelumnya',
    dataDukung: 'https://example.org/awal',
    skp: false,
  }
  const row = await compare([data], entry)
  assert.ok(row.edit?.overwrite)
  assert.deepEqual(
    editFields(row.edit).map(([field]) => field),
    [
      'RK',
      'Tanggal',
      'Tanggal selesai',
      'Jam mulai',
      'Jam selesai',
      'Kegiatan',
      'Capaian SKP',
      'Data Dukung',
      'Masukan ke capaian SKP',
    ]
  )
  assert.equal(row.edit.before.remote_id, row.edit.baseline.remote_id)
  assert.equal(row.edit.baseline.remote_hash, entry.remote_hash)
})

test('ekstensi tanpa bukti izin Edit tetap bisa mencocokkan tetapi tidak menawarkan Edit', async () => {
  const entry = { ...legacy, ...(await compare([remote])).identity }
  const edited = { ...local, kip_revision: 'v2', kip_progres: 60 }
  const result = await compareKip(
    { version: 1, tahun: 2026, periode: input.periode, kegiatan: [remote] },
    [edited],
    [edited],
    [saved],
    'owner',
    new Map([[edited.id, entry]])
  )
  assert.equal(result.rows[0].change, 'local')
  assert.equal(result.rows[0].edit, undefined)
  assert.match(result.rows[0].reason, /v1\.11/)
})

test('RK massal harus milik akun dan mencakup seluruh rentang aktivitas utama', () => {
  const first = { ...activity, end_date: null }
  const last = { ...first, id: 13, date: '2026-09-30' }
  const options = [
    saved,
    { ...saved, id: 'later', mulai: '2026-07-02' },
    { ...saved, id: 'other', user_id: 'other' },
  ]
  assert.deepEqual(eligiblePlans([last, first], options, 'owner'), [saved])
  assert.deepEqual(eligiblePlans([], options, 'owner'), [])
  for (const change of [
    { user_id: 'other' },
    { end_date: '2026-10-01' },
    { date: '2026-06-30' },
    { date: '2026-09-31' },
    { end_date: '2026-07-01' },
    { parent_id: 12 },
    { id: 12 },
  ]) {
    assert.deepEqual(
      eligiblePlans([first, { ...last, ...change }], options, 'owner'),
      []
    )
  }
})

test('pemetaan melewati RK yang sama dan mengirim tanggal serta RK sebelumnya, bukan capaian', () => {
  const fresh = { ...activity, id: 13, kip_rk_id: undefined, end_date: null }
  const linked = { ...activity, id: 14, kip_rk_id: 'old' }
  assert.deepEqual(assignmentRows([activity, fresh, linked], saved), [
    { id: 13, date: activity.date, end_date: null, kip_rk_id: null },
    {
      id: 14,
      date: activity.date,
      end_date: activity.end_date,
      kip_rk_id: 'old',
    },
  ])
})

test('reimport compares by owner, period and source ID, not name', () => {
  assert.deepEqual([saved.mulai, saved.selesai], ['2026-07-01', '2026-09-30'])
  assert.equal(comparePlans(plans, [saved])[0].status, 'Sama')
  assert.equal(
    comparePlans(plans, [{ ...saved, nama: 'Nama sebelumnya' }])[0].status,
    'Berubah'
  )
  for (const change of [
    { user_id: 'other' },
    { tahun: 2025 },
    { periode: 'Tahunan' },
    { kip_rk_id: '9' },
  ])
    assert.equal(
      comparePlans(plans, [{ ...saved, ...change }])[0].status,
      'Baru'
    )
})
test('invalid dates, duplicate IDs and incompatible files are rejected', () => {
  for (const change of [
    { version: 2 },
    { tahun: 2025, periode: '1 Februari - 29 Februari' },
    { periode: '1 April - 31 Maret' },
    { periode: 'Triwulan III' },
    { rencana_kinerja: [] },
    { rencana_kinerja: [...input.rencana_kinerja, ...input.rencana_kinerja] },
    { rencana_kinerja: [{ ...input.rencana_kinerja[0], nama: '  ' }] },
  ])
    assert.throws(() =>
      parsePlans(JSON.stringify({ ...input, ...change }), 'owner')
    )
})
test('imports both CSV separators and rejects missing, mixed or duplicate RK data', () => {
  const header = 'Tahun;Periode SKP;ID RK;Rencana Kinerja;Jenis;Jumlah IKI\r\n'
  const line = `2026;${input.periode};009;Statistik daerah;Utama;2`
  assert.deepEqual(parsePlans(header + line, 'owner'), plans)
  assert.deepEqual(
    parsePlans((header + line).replace(/;/g, ','), 'owner'),
    plans
  )
  assert.throws(() => parsePlans(header + line + '\n' + line, 'owner'), /ganda/)
  assert.throws(
    () =>
      parsePlans(header + line + '\n' + line.replace('2026', '2027'), 'owner'),
    /periode/
  )
  assert.throws(() => parsePlans(header + line.slice(0, -1), 'owner'), /CSV/)
  assert.throws(
    () => parsePlans(header + line.replace('Statistik', '"Statistik'), 'owner'),
    /kutip/
  )
  assert.throws(
    () => parsePlans(header.replace('ID RK', 'Jenis') + line, 'owner'),
    /Kolom/
  )
})

test('exports source ID, narrative and actual progress without private metadata', () => {
  const { data } = previewKip([activity], [saved], 'owner')
  assert.deepEqual(data, {
    version: 1,
    tahun: 2026,
    periode: input.periode,
    activities: [
      {
        activity_id: '12',
        rk_id: '009',
        rk_name: 'Statistik daerah',
        kegiatan: 'Menyusun tabel',
        capaian: 'Dua tabel disusun',
        tanggal: '2026-07-01',
        tanggalSelesai: '2026-09-30',
        jamMulai: '09:00',
        jamSelesai: '10:30',
        progres: 50,
        dataDukung: 'https://example.org/bukti',
      },
    ],
  })
  const csv = activitiesCsv(data)
  assert.deepEqual(readActivitiesCsv(csv), data)
  assert(!csv.includes('Catatan pribadi'))
  const manual = {
    ...activity,
    volume: null,
    kip_progres: 0,
    start_time: null,
    end_time: null,
    end_date: null,
  }
  assert.equal(
    previewKip([manual], [saved], 'owner').data?.activities[0].progres,
    0
  )
})
test('pratinjau membedakan kolom kosong, teks pendek, dan tautan tidak valid', () => {
  for (const [patch, reason] of [
    [{ link_bukti_dukung: null }, 'Link Bukti Dukung belum diisi'],
    [
      { link_bukti_dukung: 'bukan-url' },
      'Link Bukti Dukung harus berupa URL HTTP atau HTTPS',
    ],
    [{ kip_capaian: '  ' }, 'Capaian SKP belum diisi'],
    [{ kip_capaian: '9 kolom' }, 'Capaian SKP kurang dari 10 karakter'],
    [
      { kip_capaian: '9 kolom', link_bukti_dukung: null },
      'Link Bukti Dukung belum diisi',
    ],
    [
      { kip_capaian: null, link_bukti_dukung: null },
      'Link Bukti Dukung belum diisi',
    ],
    [
      { kip_capaian: null, link_bukti_dukung: 'bukan-url' },
      'Link Bukti Dukung harus berupa URL HTTP atau HTTPS',
    ],
  ] as const) {
    const preview = previewKip([{ ...activity, ...patch }], [saved], 'owner')
    assert.equal(preview.data, null)
    assert.deepEqual(preview.errors, [`#12 · Menyusun tabel: ${reason}.`])
  }
})

test('blocks the whole download on invalid, duplicate, foreign or out-of-period rows', () => {
  for (const change of [
    { id: 12 },
    { user_id: 'other' },
    { kip_rk_id: null },
    { date: '2026-06-30' },
    { end_date: '2026-10-01' },
    { kip_capaian: '  ' },
    { description: 'singkat' },
    { end_time: null },
    { end_time: '08:30' },
    { link_bukti_dukung: null },
    { link_bukti_dukung: '   ' },
    { link_bukti_dukung: 'javascript:alert(1)' },
    { volume: 0, is_done: true },
    { realization: 5 },
  ]) {
    const preview = previewKip(
      [activity, { ...activity, id: 13, ...change }],
      [saved],
      'owner'
    )
    assert.equal(preview.data, null)
    assert.equal(preview.errors.length, 1)
  }
  assert.equal(
    previewKip([activity], [{ ...saved, user_id: 'other' }], 'owner').data,
    null
  )
  assert.equal(
    previewKip(
      [activity, { ...activity, id: 13, kip_rk_id: 'other' }],
      [saved, { ...saved, id: 'other', periode: 'Tahunan' }],
      'owner'
    ).data,
    null
  )
})
