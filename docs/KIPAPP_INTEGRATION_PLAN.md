# Rencana integrasi RapiBuol dengan KiP App

Tanggal: 14 November 2026. Status: rencana awal, belum implementasi.

## Tujuan dan keputusan pengguna

RapiBuol awalnya menjadi sarana pemantauan sementara bagi BPS Kabupaten Buol
ketika KiP App belum dapat digunakan pada triwulan I. Selanjutnya RapiBuol
berfungsi sebagai todo list dan task tracker pendamping. KiP App tetap menjadi
rujukan rencana kerja dan pencatatan capaian resmi.

Pengguna sudah dapat melihat log aktivitas presensi dan rencana kerja melalui
akun KiP App. Sasaran integrasi: membaca data tersebut, mengelompokkan aktivitas,
menyiapkan capaian triwulan, dan membantu mengisi draf di KiP App. Pengguna
memeriksa hasil dan melakukan pengajuan final sendiri di KiP App.

## Yang sudah diperiksa

- Aplikasi lokal menggunakan React, TanStack Query dan Supabase. Belum ditemukan
  integrasi KiP App maupun layanan backend khusus untuk koneksi KiP App.
- `activities.external_id` dan indeks unik `(user_id, external_id)` sudah tersedia
  melalui migrasi. Pola impor Google Tasks menyediakan pratinjau dan seleksi.
  Implementasi itu melewati data yang pernah diimpor; belum menangani pembaruan
  sumber atau rekonsiliasi dengan aktivitas manual.
- Aktivitas, Board, Kalender dan Laporan menggunakan data aktivitas bersama.
- `report-period.ts` mendukung triwulan dan aktivitas yang beririsan dengan periode.
  Perhitungan sekarang menjumlahkan seluruh volume baris yang masuk. Ini belum
  cukup untuk realisasi SKP, terutama aktivitas lintas triwulan dan log berulang.
- Browser penelitian mencapai halaman login SSO KiP App. Menu setelah login,
  endpoint GET, bentuk respons, form capaian, dan mekanisme draf belum diperiksa.
  Pernyataan tentang tersedianya log dan rencana kerja berasal dari pengguna.

## Alur yang dituju

```mermaid
flowchart TD
  K[Log presensi dan rencana kerja KiP App] --> I[Pratinjau impor dan pencocokan duplikat]
  I --> A[Aktivitas RapiBuol dengan jejak sumber]
  T[Task manual RapiBuol] --> A
  A --> M[Pemetaan ke rencana kerja dan indikator]
  M --> D[Draf capaian per triwulan]
  D --> R[Pemeriksaan pengguna]
  R --> F[Pengisian draf KiP App]
  F --> V[Baca ulang hasil tersimpan]
  V --> U[Pengguna mengajukan final di KiP App]
```

## Tahap 0: buktikan jalur akses pada satu akun

Lakukan sesi observasi setelah pengguna login sendiri. Mulai dari satu periode
kecil dan akun pengguna tersebut, tanpa mengubah data.

1. Buka log presensi, rencana kerja, serta capaian yang sudah ada. Periksa apakah
   KiP App sendiri menyediakan pemindahan log ke capaian, impor, atau ekspor yang
   bisa dipakai sebelum membuat pengganti fitur tersebut.
2. Amati request baca yang benar-benar digunakan halaman. Catat URL, metode,
   filter pegawai/tahun/periode, paginasi, ID stabil, zona waktu, dan skema respons.
   Jangan menebak endpoint atau mencoba ID pegawai lain.
3. Periksa hubungan proyek, rencana kerja, indikator, target, satuan dan periode.
   Nama serta hierarki sebenarnya harus mengikuti data KiP App.
4. Periksa form capaian: field wajib, realisasi angka atau teks, bukti dukung,
   batas panjang, serta perbedaan simpan draf dan pengajuan. Tidak diasumsikan
   bahwa setiap rencana kerja hanya mempunyai satu indikator.
5. Jika observasi penyimpanan diperlukan, gunakan draf uji yang disetujui pada
   tahap implementasi. Jangan mengirim capaian resmi untuk menemukan endpoint.

Hasil tahap ini: kontrak integrasi berisi contoh data tersamarkan, pemetaan field,
jalur baca terverifikasi, cara menyimpan draf, dan cara membaca ulang hasilnya.
Contoh data harus menghapus cookie, token, header otorisasi, identitas pegawai
dan informasi pekerjaan yang tidak diperlukan. HAR mentah tidak masuk repo.

Keputusan kelayakan: akses baca dan tulis dievaluasi terpisah. Dapat membaca
halaman tidak membuktikan tersedia API publik atau izin menulis lewat API.
Jika simpan draf tidak terpisah dari pengajuan, otomatisasi berhenti pada
pengisian form; pengguna menangani tindakan berikutnya.

## Pilihan koneksi

| Pilihan | Kapan dipakai | Batas yang harus diterima |
| --- | --- | --- |
| API/ekspor/impor resmi | Jika tersedia untuk akun atau integrasi yang disetujui | Ikuti kontrak dan cakupan akses resmi |
| Pendamping browser pada sesi pengguna | Jika hanya akses aplikasi normal tersedia | Bergantung pada SSO, struktur halaman, dan dukungan browser |
| Berkas ekspor dan paket draf | Jika koneksi otomatis belum layak | Ada langkah pindah berkas atau salin data oleh pengguna |

Rekomendasi sementara: uji alur pada sesi browser pengguna, kemudian putuskan
apakah perlu ekstensi kecil untuk penggunaan berulang oleh pegawai. Ekstensi
belum menjadi ketetapan sebelum tahap 0 selesai. Pembacaan melalui request
aplikasi yang terverifikasi dapat dipertimbangkan bila aksesnya diizinkan;
pengisian form adalah alternatif jika jalur API tulis tidak tersedia.

RapiBuol tidak bisa diasumsikan dapat langsung `fetch` KiP App: domain berbeda,
aturan CORS, cookie, SSO dan CSRF harus diperiksa. Ekstensi pun tidak otomatis
mendapat akses ke seluruh request atau variabel halaman. Jangan mengatasi
keterbatasan dengan mematikan perlindungan browser atau menaruh service key di
frontend.

Sesi KiP App tetap di browser pengguna; jangan menyimpan password, cookie SSO
atau token KiP App di Supabase. Pendamping hanya memindahkan field pekerjaan
yang disetujui ke akun RapiBuol terkait. Batasi domain, jenis pesan dan ukuran
payload; validasi ulang penerima, akun dan isi pesan. Saat sesi habis, berhenti
dan minta login normal. Tidak perlu layanan penyimpan kredensial terpusat.

## Tahap 1: impor log dan rencana kerja

- Pilih tahun dan periode, lalu tampilkan jumlah sumber, data baru, perubahan,
  kandidat duplikat, dan data tidak valid. Semua halaman hasil harus terbaca.
- Pertahankan ID sumber yang stabil. Prefix seperti `kipapp-presensi:` dapat
  memakai indeks `external_id` yang ada, dengan cakupan identitas akun sumber.
  ID sumber sebenarnya harus diverifikasi sebelum format kunci ditetapkan.
- Log yang cocok dengan task manual dapat ditautkan sebagai bukti sumber,
  bukan selalu membuat aktivitas baru. Kemiripan teks/tanggal hanya saran.
- Impor ulang tidak menambah baris ganda. Perubahan sumber dibandingkan dengan
  snapshot terakhir; perubahan lokal ditandai sebagai konflik, bukan ditimpa.
  Data hilang dari respons tidak otomatis dihapus karena mungkin berubah filter.
- Kehadiran dan catatan aktivitas tidak otomatis berarti output selesai atau
  target tercapai. Status selesai, volume dan satuan mengikuti bukti yang ada.
- Ambil rencana kerja beserta ID, indikator, target, satuan dan masa berlakunya.
  Simpan nilai aslinya agar dapat dibandingkan bila rencana direvisi.

Pakai pola dialog impor yang sudah ada tanpa membuat kerangka integrasi umum.
Uji minimal: impor dua kali, sumber diperbarui, konflik suntingan lokal,
paginasi, data tidak valid dan pergantian akun.

## Tahap 2: kelompokkan aktivitas

Mulai dari pemilihan rencana kerja/indikator secara manual, termasuk pilihan
massal. Tambahkan saran berdasarkan ID proyek/tim yang memang tersedia dan
aturan kata kunci yang disetujui pengguna. Pengelompokan samar tetap masuk
daftar "Perlu dipilih" beserta kandidat dan alasan saran.

Versi pertama memakai satu tujuan rencana kerja/indikator per aktivitas.
Jika satu aktivitas menghasilkan beberapa output, pengguna memecah atau
mengalokasikan kontribusinya secara eksplisit. Jangan menyalin seluruh volume
ke beberapa rencana. Aktivitas yang tidak terkait SKP tetap dapat menjadi task.

Belum perlu model AI eksternal. Jika kelak diperlukan, AI hanya menyarankan
kelompok/narasi dari data yang diizinkan; angka realisasi dan pengajuan tidak
diserahkan pada tebakan model.

## Tahap 3: susun draf capaian triwulan

Kelompokkan menurut pegawai, tahun, triwulan, rencana kerja dan indikator.
Tampilkan target, uraian capaian, realisasi, satuan, bukti dukung dan daftar
aktivitas asal. Field final mengikuti kontrak tahap 0.

Aturan perhitungan:

- Banyaknya log harian tidak sama dengan banyaknya output. Contoh ilustratif:
  lima hari mengerjakan satu laporan belum berarti lima laporan selesai.
- Volume hanya dijumlahkan bila satuan dan maknanya sesuai indikator. Persentase,
  nilai kumulatif dan angka posisi terakhir perlu aturan khusus yang dikonfirmasi.
- Aktivitas lintas triwulan menggunakan alokasi realisasi yang dinyatakan
  pengguna atau data output bertanggal. Jangan menghitung volume penuh pada
  kedua triwulan atau membaginya berdasarkan durasi tanpa dasar.
- Bukti/angka yang belum tersedia ditandai belum lengkap. Jangan mengarang
  realisasi atau menyamakan status selesai dengan realisasi 100 persen.
- Draf yang telah diperiksa menyimpan snapshot. Perubahan aktivitas atau rencana
  kerja setelah pemeriksaan menandai draf untuk diperiksa ulang.

Uji minimal: log berulang untuk satu output, satuan berbeda, lintas triwulan,
tahun berganti, rencana direvisi, aktivitas belum dipetakan dan bukti kosong.

## Tahap 4: bantu isi KiP App dan rekonsiliasi

1. Pengguna memilih draf yang telah diperiksa dan akun/periode tujuan.
2. Baca capaian yang sudah ada di KiP App. Tampilkan beda dan konflik sebelum
   membuat atau memperbarui draf; data yang pernah diisi manual ikut diperiksa.
3. Isi secara berurutan melalui jalur terverifikasi. Simpan draf hanya jika
   fungsi itu benar-benar terpisah dari pengajuan final.
4. Baca ulang tiap hasil. Cocokkan ID rencana/indikator, periode, angka, satuan,
   uraian dan bukti. Toast atau HTTP sukses saja belum cukup sebagai bukti.
5. Catat hasil per item: siap, sedang diproses, terverifikasi, gagal, atau status
   belum pasti. Simpan ID capaian tujuan dan snapshot isi yang diverifikasi.
6. Jika koneksi putus setelah penyimpanan, baca ulang dahulu. Jangan otomatis
   mengulang penambahan saat hasil sebelumnya belum pasti. Kunci proses per
   akun/periode mencegah dua tab mengirim draf bersamaan.
7. Pengguna membuka hasil dan melakukan pengajuan final sendiri di KiP App.

Jika satu rencana bisa mempunyai banyak baris capaian, kunci pencocokan harus
mengikuti kontrak sebenarnya. Hash payload lokal membantu mendeteksi perubahan,
tetapi tidak menjamin idempotensi pada KiP App.

## Perubahan kode dan data yang diperkirakan

Struktur usulan, bukan skema final sebelum contoh KiP App tersedia:

| Bagian | Perubahan minimum |
| --- | --- |
| `src/features/kipapp/` | Adapter baca, validasi respons, impor dan rekonsiliasi |
| `src/features/skp/` | Pemetaan rencana, draf triwulan dan pemeriksaan |
| `activities` | Pertahankan task yang ada; gunakan ID impor dan relasi sumber |
| Relasi sumber aktivitas | Akun/ID log sumber, aktivitas lokal, snapshot/hash, waktu sinkronisasi; mendukung beberapa log untuk satu task |
| Rencana kerja | ID KiP App, pemilik, periode, indikator dan satuan sesuai struktur asli |
| Relasi aktivitas-rencana | Tujuan dan alokasi kontribusi yang dikonfirmasi |
| Draf dan rincian capaian | Periode, snapshot, sumber aktivitas, status pemeriksaan, ID/status tujuan per item |
| `docs/migrations/` | Migrasi serta RLS untuk tabel baru; akses berdasarkan pemilik dan peran yang memang diperlukan |

Gunakan API layer fitur, React Hook Form/Zod dan TanStack Query yang sudah ada.
Invalidasi cache aktivitas dan dashboard terkait sesudah impor. Komponen dialog,
tabel dan pilihan massal dipakai kembali. Jangan mengedit `routeTree.gen.ts`
manual; penambahan rute melalui file route.

## Urutan pengiriman dan definisi selesai

1. Bukti kelayakan pada satu akun dan sampel satu minggu. Selesai bila sumber,
   ID, paginasi, aturan periode dan batas draf/pengajuan terverifikasi.
2. Impor presensi dan rencana kerja. Selesai bila impor ulang bersih dari
   duplikat dan konflik sumber/lokal dapat diperiksa.
3. Pemetaan dan draf satu triwulan. Selesai bila setiap capaian dapat ditelusuri
   ke aktivitasnya dan total cocok dengan hitungan manual pengguna.
4. Pengisian satu draf KiP App, lalu beberapa item. Selesai bila baca ulang cocok,
   pemulihan kegagalan tidak menggandakan data, dan pengajuan tetap manual.
5. Uji terbatas beberapa pegawai sebelum penggunaan satu satker. Pastikan akun
   tidak tertukar dan kebijakan database mengisolasi data sebagaimana mestinya.

Setiap tahap memiliki tes regresi yang relevan. Sebelum perubahan siap PR,
jalankan tes, lint, format check, build, serta uji alur pada tema dan layout
yang relevan. Kegagalan lama dilaporkan terpisah. Perkiraan waktu baru dibuat
setelah tahap 0 karena akses sesi dan bentuk form masih belum diketahui.

## Batas versi pertama

Sinkronisasi dimulai oleh pengguna. Belum mencakup sinkronisasi terjadwal,
pengajuan final otomatis, penilaian pegawai, pengambilan data di luar hak akun,
atau penggantian seluruh fungsi KiP App. Jika sambungan browser belum layak,
pemetaan dan draf tetap dapat dipakai lewat ekspor/impor berkas.

## Sumber dan batas validasi

- [KiP App](https://kipapp.bps.go.id/): halaman login SSO diamati; bagian setelah
  login belum diperiksa dalam penelitian ini.
- [CORS, MDN](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CORS):
  batas permintaan lintas origin dari frontend.
- [Content scripts, Chrome](https://developer.chrome.com/docs/extensions/develop/concepts/content-scripts):
  kemampuan membaca/mengubah DOM dan isolasi lingkungan ekstensi.

Dokumen ini merupakan rancangan teknis, bukan verifikasi aturan administrasi
SKP atau kontrak API KiP App. Tidak ada kredensial maupun capaian yang dikirim.
