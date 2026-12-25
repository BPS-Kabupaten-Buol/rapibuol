# RapiBuol

Aplikasi pencatatan, perencanaan, dan pelaporan kegiatan harian untuk BPS
(Badan Pusat Statistik). RapiBuol menggunakan React 19, Vite, TypeScript, dan
Supabase.

## Fitur Utama

- Dashboard personal, tim, dan satker sesuai peran pengguna.
- Pencatatan aktivitas dengan rentang tanggal, jam, target, realisasi, unit, status,
  catatan, dan bukti.
- Progress bar capaian aktivitas berdasarkan realisasi / target, termasuk capaian
  di atas 100%.
- Kalender harian, mingguan, dan bulanan dengan pemindahan aktivitas.
- Board prioritas berbasis kuadran Eisenhower.
- Pengelolaan tim, anggota, pengguna, dan peran.
- Ekspor laporan ke XLSX, PDF, dan DOCX.
- Impor aktivitas dari DOCX dan Google Tasks serta ekspor ke kalender.
- Dukungan PWA, mode offline, tema terang/gelap, dan tata letak responsif.

## Rencana Kinerja KiPApp

Buka **Settings → Ekstensi KiPApp** untuk melihat versi, riwayat perubahan, unduhan ZIP dan status koneksi. Mulai v1.14.0, versi diperiksa otomatis tanpa membuka KiPApp. Hanya **Cek koneksi KiPApp** yang menguji sesi SSO. Pemasangan pembaruan tetap manual: ekstrak ke folder lama, pilih **Reload** pada kartu ekstensi, lalu muat ulang RapiBuol dan KiPApp.

Jalankan [migrasi RK](./docs/migrations/2026-12-22-kip-rencana-kinerja.sql)
satu kali di Supabase SQL Editor sebelum memakai fitur ini.
Untuk riwayat dan pencocokan, jalankan [migrasi sinkronisasi](./docs/migrations/2026-12-23-kip-sync.sql) setelah migrasi RK, lalu [migrasi ID kegiatan](./docs/migrations/2026-12-23-kip-identity.sql), [migrasi Edit](./docs/migrations/2026-12-23-kip-edit.sql), dan [migrasi pemulihan tautan](./docs/migrations/2026-12-23-kip-relink.sql). Gunakan ekstensi v1.11.0 atau lebih baru.

Di **Aktivitas**, gabungkan filter **Rencana Kinerja** dan **Status sinkronisasi KiPApp**. Klik status kegiatan untuk melihat waktu, hasil, dan alasan kegagalan. **Coba ulang** membuka pratinjau baru, bukan langsung menyimpan.

Untuk aplikasi RapiBuol yang terpasang di laptop, aktifkan ekstensi v1.12.0 atau lebih baru dan masuk ke KiPApp pada profil browser yang sama. Ekstensi membuka tab KiPApp di jendela browser biasa, bukan di dalam jendela aplikasi.

Di **Aktivitas**, nama RK ditonjolkan di tampilan kartu dan tabel. Urutkan menurut tanggal atau nama, atau seret kartu untuk menyimpan urutan manual per akun di perangkat ini. Buka detail untuk melihat properti yang sudah terisi di bawah tombol **Duplikat**.

**RK KiPApp** dan **Rekap KiPApp** membuka periode SKP terbaru. Pilihan **Semua periode** tetap tersedia. Di Rekap, klik aktivitas untuk langsung mengeditnya. Bagian **Tanpa RK** menampilkan aktivitas pada periode pilihan yang belum dapat disinkronkan. Label merah berarti **Tanpa RK**, **Belum selesai**, atau **Belum lengkap**, biru **Lengkap · Siap disimpan**, dan hijau **Sudah tersinkron**. Aktivitas yang berubah atau belum terverifikasi ditandai **Perlu diperiksa**.

**Laporan** menampilkan kartu kegiatan, termasuk aktivitas tanpa RK, dan dibuka pada triwulan berjalan. Tampilan cetak dan unduhan tetap menggunakan format laporan.

Di **Laporan → Pilihan lainnya → Cocokkan dengan KiPApp**, pilih periode SKP dan ambil daftar Pelaksanaan. Untuk riwayat lama tanpa ID, periksa dan tandai pasangan unik dengan RK, tanggal, jam, kegiatan, progres, capaian dan bukti yang sesuai. RapiBuol menyimpan ID kegiatan dan sidik data, bukan salinan tautan bukti di riwayat. Pencocokan berikutnya menggunakan ID tersebut dan membedakan perubahan di RapiBuol, di KiPApp, atau konflik di kedua sisi. Hasil perbandingan berlaku saat daftar diambil, bukan pemantauan langsung. Tidak ada kegiatan yang ditimpa di KiPApp.

Untuk mengubah kegiatan tertaut, pilih **Tinjau perubahan** setelah pencocokan. Bandingkan nilai KiPApp dengan nilai RapiBuol, pilih kegiatan, lalu konfirmasi **Perbarui**. Perubahan manual di KiPApp memerlukan persetujuan tambahan untuk ditimpa. Kegiatan terkunci, sudah dikirim, atau tanpa ID tidak dapat dipilih. Jika antrean berhenti, ambil ulang daftar dan periksa riwayat sebelum mencoba lagi. Kegiatan yang sudah berhasil disimpan tidak dibatalkan.

Jika kegiatan dihapus di KiPApp, ambil ulang daftar lewat **Cocokkan dengan KiPApp**. Periksa akun dan periode, lalu centang kegiatan yang hilang satu per satu. Pilih **Izinkan kirim ulang** untuk mengembalikannya ke antrean, atau **Tautkan ID baru** jika sudah dibuat ulang dengan isian identik. Keduanya hanya memperbarui status RapiBuol. Tunggu dua menit jika proses baru saja terputus.

1. Di **RK KiPApp → Impor RK** atau **Aktivitas → RK KiPApp**, pilih CSV atau JSON dari **Ekspor RK** di ekstensi.
   Pastikan pegawai dan periode benar. Tinjau perubahan lalu simpan. Mengimpor
   ulang memperbarui RK yang sama tanpa menghapus RK lain.
2. Saat membuat atau mengubah aktivitas, pilih RK yang mencakup semua tanggal
   aktivitas. Untuk ekspor, isi capaian SKP minimal 10 karakter dan URL bukti
   dukung (HTTP/HTTPS). Periksa saran capaian dan progres awal 100% pada formulir.
   Edit sesuai hasil sebenarnya atau pilih **Buat ulang capaian**. Kosongkan
   progres untuk memakai persentase realisasi terhadap target jika valid.
3. Di **Rekap KiPApp** atau **Laporan**, pilih **Mulai sinkronisasi**. Pilih satu
   periode jika diminta. Hanya aktivitas yang ditandai **Selesai** yang diperiksa
   untuk sinkronisasi dan ekspor KiPApp. Lengkapi isian jika diminta. Panduan
   membantu memasang ekstensi atau masuk ke KiPApp jika koneksi belum siap.
   Periksa akun dan jumlah aktivitas, lalu simpan.
   Biarkan jendela RapiBuol terbuka sampai selesai. Jika hasil belum pasti,
   pilih **Periksa di KiPApp** sebelum mencoba lagi. Aktivitas yang disimpan
   tidak dikirim untuk penilaian. Untuk memilih aktivitas sendiri, gunakan
   **Aktivitas → Pilih → Ekspor aktivitas → KiPApp**.

   Di **Pilihan lainnya → Ekspor berkas KiPApp**, unduh
   CSV untuk Excel atau JSON untuk dipakai langsung. Keduanya dapat dibaca
   melalui **Impor RapiBuol** di KiPApp. Untuk CSV, gunakan UTF-8, pemisah
   titik koma atau koma, tanggal `YYYY-MM-DD`, dan jam `HH:mm`. Jangan ubah
   judul kolom, ID, atau periode. Saat membuka CSV di Excel, pilih tipe teks
   untuk kolom ID agar digit awal tidak hilang.
   File berisi data pekerjaan dan tautan bukti. Simpan secara aman.

4. Untuk impor berkas, ekstensi mengisi draf dan mencentang **Masukan ke capaian SKP**. Periksa akun,
   periode, dan draf. Klik **Save** untuk menyimpan satu kegiatan atau **Mulai
   Save otomatis** dan konfirmasi untuk menyimpan semua kegiatan yang tersisa.
   Ekstensi menunggu kegiatan muncul di daftar sebelum melanjutkan. **Jeda Save
   otomatis** atau **Cancel** menghentikan antrean, bukan membatalkan kegiatan
   yang sudah disimpan. Pengajuan untuk penilaian tetap manual.

Untuk mengambil data tanpa berkas, gunakan ekstensi RapiBuol untuk KiPApp v1.7
atau lebih baru di profil browser yang sama. Di dialog impor Presensi atau RK,
klik **Cek koneksi KiPApp**, pilih tahun dan periode SKP, lalu **Ambil dari
KiPApp**. Biarkan tab sementara di latar belakang. Jika perlu, masuk lewat SSO
lalu coba lagi. Pastikan kedua akun milik Anda karena identitas tidak dicocokkan.
Periksa pratinjau sebelum menekan **Impor** atau **Simpan**. Impor CSV dan JSON
tetap tersedia tanpa ekstensi.

Di menu **RK KiPApp**, klik jumlah aktivitas untuk melihat pekerjaan terkait,
lalu klik aktivitas untuk mengeditnya. **Edit RK** hanya mengubah data di RapiBuol. Nama
harus cocok dengan KiPApp untuk pengisian otomatis. Impor ulang dapat mengganti
koreksi lokal. ID dan periode mengikuti berkas sumber. Untuk menghapus RK yang
belum dipakai, jalankan [migrasi izin hapus RK](./docs/migrations/2026-12-22-kip-delete-plan.sql)
sekali. Pindahkan aktivitas terkait ke RK lain sebelum menghapus RK lama.
Untuk hapus massal, jalankan [migrasi hapus pilihan](./docs/migrations/2026-12-22-kip-delete-plans.sql).
Centang RK atau pilih semua hasil filter yang belum dipakai, lalu periksa daftar
sebelum mengonfirmasi. Mengubah filter atau pencarian membatalkan pilihan.
Di formulir aktivitas dan **Tetapkan RK**, cari dengan beberapa kata seperti
`pengawasan sakernas` atau masukkan ID RK. Pilihan dikelompokkan per periode.

## Impor Presensi BPS

Di **KiPApp → Pelaksanaan → Add → List Aktivitas → Presensi**, gunakan ekstensi
untuk mengekspor CSV atau JSON. Buka **Aktivitas → Presensi** di RapiBuol,
pilih berkas milik Anda sendiri, periksa periode dan centang log yang ingin
Anda simpan. Log masuk dan pulang tidak dicentang otomatis. Jam catat disimpan
di catatan, bukan sebagai jam kerja. Aktivitas baru belum ditandai selesai.

KiPApp tidak memberikan ID log. Untuk akun yang sama, tanggal, jam catat, dan
deskripsi yang sama dihitung satu kali, termasuk saat berganti format berkas.
Aktivitas manual tidak dicocokkan. Jika log sumber diedit, tinjau sebelum impor.
Gunakan migrasi [ID eksternal](./docs/migrations/2026-11-10-activity-external-id.sql)
dan [catatan](./docs/migrations/2026-11-12-activity-notes.sql) jika belum terpasang.

## Tetapkan satu RK untuk beberapa aktivitas

Jalankan [migrasi pemetaan massal](./docs/migrations/2026-12-22-kip-assign-activities.sql)
setelah migrasi RK. Di **Aktivitas → Pilih**, centang aktivitas lalu klik
**Tetapkan RK** (di ponsel: **RK**) pada bilah bawah. Pilih RK yang mencakup
seluruh tanggal, termasuk tanggal selesai. Jika tidak ada pilihan, periksa
periode RK yang diimpor atau pilih aktivitas per periode.

Tinjau daftar sebelum menyimpan. Penggantian RK lama perlu konfirmasi.
Aktivitas dengan RK yang sama dilewati. Capaian, progres dan status tidak berubah.

## Identitas Visual

Logo RapiBuol menggabungkan huruf **R** dengan kaki diagonal berbentuk centang.
R merujuk nama aplikasi dan rekap aktivitas; centang melambangkan kegiatan yang
dituntaskan. Bentuk tegas dan sederhana mewakili pencatatan yang tertib.

Navy (`#061f33`) memberi kesan tenang dan tepercaya. Hijau mint (`#2bd48a`)
menandai progres; badan R dan kaki centangnya memakai warna serta ketebalan yang
senada agar terbaca sebagai satu bentuk. Identitas yang sama dipakai pada logo
aplikasi, favicon, dan ikon PWA. Sumber vektor ada di
`public/images/pwa-512x512.svg`; versi maskable memiliki latar penuh dan simbol
di dalam area aman pemotongan.

## Tech Stack

| Teknologi             | Fungsi                         |
| --------------------- | ------------------------------ |
| React 19              | UI Framework                   |
| TypeScript            | Type Safety                    |
| Vite                  | Build Tool                     |
| Tailwind CSS v4       | Styling                        |
| Shadcn UI             | Komponen UI (Radix + Tailwind) |
| TanStack Router       | Routing                        |
| TanStack Query        | Data Fetching & Caching        |
| React Hook Form + Zod | Form & Validasi                |
| Supabase              | Auth & Database (PostgreSQL)   |
| Recharts              | Chart & Visualisasi            |
| date-fns              | Date manipulation              |

## Struktur Proyek

```
src/
├── features/              # Modul fitur
│   ├── auth/             # Login, forgot password, reset password
│   ├── activities/       # Pencatatan dan impor aktivitas
│   ├── board/            # Board prioritas Eisenhower
│   ├── calendar/         # Kalender kegiatan
│   ├── dashboard/        # Dashboard berbasis peran
│   ├── reports/          # Pembuatan laporan
│   ├── teams/            # Manajemen tim dan anggota
│   ├── users/            # Manajemen pengguna dan peran
│   └── settings/         # Pengaturan akun dan tampilan
├── routes/               # TanStack Router file-based routes
│   ├── _authenticated/   # Protected routes
│   ├── (auth)/           # Auth routes
│   └── __root.tsx        # Root route
├── components/           # Shared components
│   ├── ui/              # Shadcn UI components
│   ├── layout/          # Layout components
│   └── data-table/      # Data table components
├── lib/                  # Utilities (supabase client, helpers)
├── hooks/                # Custom React hooks
└── styles/               # Global styles
```

`src/routeTree.gen.ts` dibuat otomatis oleh TanStack Router dan tidak boleh
diedit manual. Berkas statis berada di `public/`, sedangkan panduan dan migrasi
SQL berada di `docs/`.

## Menjalankan Proyek

### Prasyarat

- Node.js
- pnpm
- Proyek Supabase lokal atau cloud

### Setup

```bash
# Clone repo
git clone <repo-url>
cd rapibuol

# Install dependencies
pnpm install

# Siapkan environment
# Salin .env.example menjadi .env, lalu isi konfigurasi Supabase

# Jalankan dev server
pnpm dev
```

Akses di `http://localhost:5173`

Variabel yang digunakan aplikasi:

- `VITE_SUPABASE_URL`: URL proyek Supabase.
- `VITE_SUPABASE_ANON_KEY`: kunci anon Supabase.
- `VITE_GOOGLE_CLIENT_ID`: opsional, diperlukan untuk impor Google Tasks.

Nilai `VITE_*` tersedia di browser. Jangan menyimpan service-role key atau
rahasia server di dalamnya.

### Masuk ke RapiBuol

Ketiga metode memakai akun Supabase Auth yang sama. Tidak ada migrasi data. Sebelum rilis:

1. Aktifkan Email di **Authentication → Sign In / Providers**. Nonaktifkan pendaftaran publik untuk instalasi internal. Pertahankan metode kata sandi. Di **URL Configuration**, izinkan pengalihan ke `https://rapi.bpsbuol.web.id/reset-password` dan `https://rapibuol.netlify.app/reset-password`.
2. Konfigurasikan [SMTP](https://supabase.com/docs/guides/auth/auth-smtp) yang diizinkan mengirim ke Zimbra BPS. Pilih OTP 6 digit, masa berlaku 600 detik dan jeda kirim 60 detik. Di **Authentication → Email Templates**, salin HTML [kode masuk](supabase/templates/magic_link.html) ke **Magic link or OTP** dengan subjek `Kode masuk RapiBuol` dan [pemulihan akun](supabase/templates/recovery.html) ke **Reset Password** dengan subjek `Atur ulang kata sandi RapiBuol`. Nonaktifkan pelacakan klik agar tautan pemulihan tidak ditulis ulang. Pastikan email pegawai sudah dikonfirmasi. Formulir OTP hanya menerima akun `@bps.go.id` dan tidak membuat akun. Pembatasan domain di formulir tidak menggantikan kebijakan akses Supabase.
3. Aktifkan [Passkeys](https://supabase.com/docs/guides/auth/passkeys) di **Authentication → Passkeys** (fitur eksperimental). Nama: `RapiBuol`, ID: `rapi.bpsbuol.web.id`, origin: `https://rapi.bpsbuol.web.id`. Jangan mengganti ID setelah pendaftaran. Di domain Netlify gunakan kata sandi atau OTP, atau buka situs utama untuk passkey. Untuk pengujian lokal gunakan proyek terpisah dengan ID `localhost` dan origin `http://localhost:5173`.

Di perangkat pribadi, masuk lalu buka **Settings → Account → Daftarkan passkey**. Pengguna dapat mencabutnya di tempat yang sama. Aplikasi terpasang (PWA) harus dibuka dari domain yang sama.

### Build Production

Sebelum menggunakan realisasi aktivitas, jalankan
[`2026-11-16-activity-realization.sql`](./docs/migrations/2026-11-16-activity-realization.sql)
di Supabase SQL Editor. Nilai `volume` lama tetap menjadi target; kolom database
tersebut dipertahankan untuk kompatibilitas dan memakai tipe numeric agar target
pecahan dapat disimpan. Realisasi awal 0. Jalankan juga
[`2026-11-16-activity-completion-trigger.sql`](./docs/migrations/2026-11-16-activity-completion-trigger.sql)
agar realisasi yang mencapai atau melebihi target positif otomatis menandai
aktivitas selesai, termasuk perubahan langsung di database. Penurunan realisasi
tidak otomatis membatalkan status selesai. Target kosong atau 0 tidak memiliki
persentase capaian. Ringkasan laporan menjumlahkan target/realisasi per satuan,
tanpa mencampur satuan yang berbeda.

Realisasi bisa diketik atau diubah dengan tombol −/+ langsung di drawer detail.
Editor realisasi hanya muncul setelah target diisi, baik di formulir maupun
drawer detail. Mengosongkan target tidak menghapus realisasi yang sudah tersimpan.
Perubahan tersimpan otomatis setelah jeda 800 ms, saat input ditinggalkan,
atau saat drawer ditutup. Progress bar disembunyikan jika target kosong atau 0.
Di card, seluruh ringkasan capaian juga disembunyikan jika target kosong atau 0.
Warna capaian: kuning <50%, hijau muda 50–<100%, dan hijau mulai 100%.
Persentase di atas 100% tetap ditampilkan,
sedangkan panjang bar dibatasi 100%.

```bash
pnpm build
```

### Scripts

| Script              | Fungsi                                                   |
| ------------------- | -------------------------------------------------------- |
| `pnpm dev`          | Dev server                                               |
| `pnpm build`        | Build production                                         |
| `pnpm lint`         | ESLint check                                             |
| `pnpm test`         | Uji regresi Board, laporan XLSX, DOCX, dan form peran    |
| `pnpm test:board`   | Uji urutan kartu Board (Node.js 22.18+)                  |
| `pnpm format:check` | Periksa format tanpa mengubah berkas                     |
| `pnpm format`       | Prettier format                                          |
| `pnpm preview`      | Preview build                                            |
| `pnpm knip`         | Cari berkas, ekspor, dan dependency yang tidak digunakan |

Pengujian memakai test runner bawaan Node.js (22.18+). Jalankan `pnpm test`
untuk seluruh tes atau `pnpm test:board` untuk urutan kartu. Sebelum membuat
pull request, jalankan juga `pnpm lint`,
`pnpm format:check`, dan `pnpm build`, lalu uji alur yang berubah secara manual
pada tampilan dan tema yang relevan.

Kartu Board dapat diseret ke posisi di atas/bawah kartu lain atau ke kolom lain.
Menu titik tiga menyediakan tindakan yang sama untuk keyboard dan layar sentuh.
Urutan kartu diingat per akun di browser ini; kolom aktivitas disimpan di Supabase.

Kalender minggu dan hari memakai grid jam 00:00–24:00. Pada rentang tanggal, jam
mulai melekat pada tanggal awal dan jam selesai pada tanggal akhir. Untuk
aktivitas satu tanggal, jam mulai saja menghasilkan blok satu jam setelahnya;
jam selesai saja menghasilkan blok satu jam sebelumnya.
Blok yang melewati tengah malam diteruskan ke hari sebelahnya. Durasi bawaan ini
tidak mengisi atau mengubah jam yang disimpan. Di drawer dan kartu aktivitas,
tanggal dan jam ditampilkan bersama: `Senin, 16 Nov 2026 · 08:00–09:00` untuk
satu tanggal, atau `16 Nov 2026, 08:00 – 18 Nov 2026, 17:00` untuk rentang.
Aktivitas tanpa jam atau rentang jam tidak valid tampil di bagian atas.
Semua aktivitas lintas tanggal, dengan satu jam, kedua jam, atau tanpa jam,
hanya tampil sebagai satu bar menyambung di bagian sticky atas, membentang dari
tanggal awal sampai akhir yang terlihat. Bar tetap berada di lajur yang sama;
ujung rata menandakan rentang berlanjut di luar tampilan. Labelnya
menampilkan tanggal dan jam awal/akhir yang diisi, misalnya
`16 Nov 08:00 – 18 Nov 17:00`. Daftar atas maksimal dua aktivitas per tanggal,
diikuti `+n lagi`. Aktivitas bertumpuk pada grid jam dibagi ke kolom sejajar.
Kalender dibatasi tinggi layar. Bagian jam pada tampilan
minggu/hari bergulir sendiri dan mula-mula fokus dekat jam sekarang; tanggal dan
aktivitas tanpa jam tetap sticky di atas. Tampilan bulan menampilkan maksimal
dua aktivitas, lalu `+n lagi` pada baris ketiga. Pada tinggi layar yang sangat
sempit, label dikurangi agar seluruh minggu tetap muat. Membuka drawer tidak
mengatur ulang scroll kalender.
Autosave catatan dan realisasi mempertahankan drawer detail serta halaman tabel;
drawer ditutup lewat tombol tutup, Escape, Back, atau navigasi ke halaman lain.
Klik baris tugas atau tombol deskripsinya di Dashboard Saya untuk membuka drawer
aktivitas yang sama. Ringkasan capaian memakai format `4 / 10 Dokumen` disertai
persentase dan progress bar.

## Dokumentasi

Dokumentasi lengkap ada di folder `docs/`:

- [`docs/DEVELOPMENT_GUIDE.md`](./docs/DEVELOPMENT_GUIDE.md): arsitektur dan panduan pengembangan
- [`docs/TUTORIAL_ADD_FEATURE.md`](./docs/TUTORIAL_ADD_FEATURE.md): tutorial menambah fitur
- [`docs/DATABASE.md`](./docs/DATABASE.md): skema database
- [`docs/IMPLEMENTATION_CHECKLIST.md`](./docs/IMPLEMENTATION_CHECKLIST.md): checklist dan troubleshooting
- [`AGENTS.md`](./AGENTS.md): panduan kontribusi ringkas
- [`docs/DEPENDENCY_SECURITY.md`](./docs/DEPENDENCY_SECURITY.md): hasil audit dan batas validasi pembaruan dependensi

## License

MIT
