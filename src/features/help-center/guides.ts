import {
  SATKER_DASHBOARD_ROLES,
  TEAM_MANAGEMENT_ROLES,
  USER_MANAGEMENT_ROLES,
} from '../../lib/roles.ts'

type Guide = {
  id: string
  title: string
  description: string
  steps: readonly string[]
  images: readonly (readonly [file: string, caption: string])[]
  to?:
    | '/'
    | '/activities'
    | '/board'
    | '/calendar'
    | '/reports'
    | '/settings/account'
    | '/settings/appearance'
    | '/settings/extension'
    | '/teams'
    | '/users'
  roles?: readonly number[]
  teamLeader?: true
}

const guideSections: readonly { title: string; guides: readonly Guide[] }[] = [
  {
    title: 'Mulai menggunakan',
    guides: [
      {
        id: 'masuk',
        title: 'Masuk dan reset kata sandi',
        description:
          'Masuk ke akun RapiBuol yang sudah ada dengan kata sandi, OTP email BPS, atau passkey. Tidak perlu ekstensi KiPApp.',
        steps: [
          'Pilih Kata sandi, isi email dan kata sandi akun RapiBuol, lalu pilih Masuk. Gunakan Ingat saya hanya di perangkat pribadi. Sesi tersimpan hingga 30 hari jika dicentang, atau hingga satu hari atau tab ditutup jika tidak.',
          'Untuk masuk tanpa kata sandi, pilih OTP email BPS. Gunakan alamat @bps.go.id yang terdaftar lalu pilih Kirim kode OTP. Buka Zimbra dan masukkan 6 digit terbaru di tab atau PWA tempat Anda meminta kode. Kode berlaku 10 menit. Jangan bagikan kode.',
          'Pilih Verifikasi dan masuk. Jika email belum diterima, periksa spam, pastikan alamat benar, lalu pilih Kirim ulang setelah satu menit.',
          'Jika sudah punya passkey, pilih Masuk dengan passkey di rapi.bpsbuol.web.id. Untuk menyiapkannya, buka panduan “Passkey di HP dan laptop”.',
          'Jika lupa kata sandi, pilih Lupa kata sandi?, isi email akun, lalu pilih Continue.',
          'Buka tautan dari email, isi New Password dan Confirm Password dengan kata sandi baru yang sama, lalu simpan. Masuk kembali dengan kata sandi baru.',
          'Untuk keluar, buka menu profil, pilih Sign out, lalu konfirmasi.',
        ],
        images: [
          ['masuk', 'Pilihan masuk ke akun RapiBuol pada perangkat pribadi.'],
          ['lupa-sandi', 'Formulir untuk meminta tautan reset melalui email.'],
          [
            'reset-sandi',
            'Formulir untuk mengisi dan mengonfirmasi kata sandi baru.',
          ],
        ],
      },
      {
        id: 'passkey',
        title: 'Passkey di HP dan laptop',
        description:
          'Masuk ke RapiBuol tanpa mengetik kata sandi atau membuka Zimbra. Gunakan perangkat pribadi dengan kunci layar aktif. Tidak perlu ekstensi KiPApp.',
        to: '/settings/account',
        steps: [
          'Buka rapi.bpsbuol.web.id di Chrome pada Android atau Safari pada iPhone. Jika memakai aplikasi terpasang (PWA), pastikan Anda memasangnya dari alamat ini. Di rapibuol.netlify.app, pilih Passkey di situs utama.',
          'Masuk dengan kata sandi atau OTP email BPS. Buka Settings → Account, lalu pilih Daftarkan passkey di bagian Passkey.',
          'Ikuti petunjuk perangkat untuk menyimpan passkey. Gunakan sidik jari atau PIN di Android, Face ID, Touch ID atau kode sandi di iPhone, atau Windows Hello di laptop. RapiBuol tidak menerima data biometrik Anda.',
          'Setelah passkey muncul di daftar, pilih Sign out untuk mencobanya. Di halaman masuk, pilih Masuk dengan passkey dan konfirmasi pada perangkat.',
          'Ganti HP atau sudah punya passkey di laptop? Jika passkey belum tersedia di perangkat baru, masuk ke akun yang sama dengan kata sandi atau OTP, lalu daftarkan passkey tambahan.',
          'Jika HP hilang, masuk dari perangkat lain. Di Settings → Account, periksa nama dan tanggal penambahan passkey, tekan ikon tempat sampah di samping kunci yang ingin dicabut, lalu pilih Hapus passkey. Pastikan Anda masih punya cara masuk lain.',
        ],
        images: [
          [
            'masuk',
            'Tombol Masuk dengan passkey berada di bawah tombol Masuk.',
          ],
        ],
      },
      {
        id: 'ekstensi-kipapp',
        title: 'Pasang dan perbarui ekstensi KiPApp',
        description:
          'Gunakan RapiBuol untuk KiPApp di laptop untuk mengambil RK dan log Presensi BPS, mencocokkan aktivitas, serta menyimpan atau memperbarui kegiatan. Pasang di profil browser yang Anda pakai untuk RapiBuol dan SSO BPS.',
        to: '/settings/extension',
        steps: [
          'Klik Unduh ekstensi (.zip) di atas. Di Windows, klik kanan berkas ZIP, pilih Extract All (Ekstrak Semua), lalu simpan di folder tetap, misalnya Dokumen/RapiBuol/KiPApp. Jangan hapus atau pindahkan folder setelah pemasangan.',
          'Di bilah alamat browser, ketik brave://extensions untuk Brave, chrome://extensions untuk Chrome, atau edge://extensions untuk Edge. Aktifkan Developer mode (Mode pengembang).',
          'Klik Load unpacked (Muat yang belum dipaketkan). Pilih folder hasil ekstrak yang langsung berisi manifest.json, bukan berkas ZIP. Pastikan RapiBuol untuk KiPApp muncul dan aktif.',
          'Muat ulang RapiBuol dan KiPApp. Jika memakai aplikasi terpasang (PWA), tutup dan buka kembali aplikasinya. Gunakan browser dan profil yang sama dengan saat memasang PWA.',
          'Di Rekap KiPApp atau Laporan, buka Mulai sinkronisasi. Jika diminta, pilih Cek koneksi KiPApp, lalu Masuk ke KiPApp. Setelah masuk dengan akun BPS, kembali ke RapiBuol dan pilih Periksa koneksi lagi.',
          'Untuk mengambil RK atau presensi, pilih tahun dan periode SKP lalu klik Ambil dari KiPApp. Periksa akun, periode, dan pratinjau. Untuk kegiatan lama, gunakan Cocokkan dengan KiPApp di Rekap KiPApp terlebih dahulu agar tidak membuat duplikat.',
          'Impor, pencocokan, dan sinkronisasi berjalan di latar belakang. Biarkan RapiBuol terbuka untuk memantau progres. Mulai v1.14.1, tab Pelaksanaan yang dibuat ekstensi ditutup setelah sinkronisasi berhasil. Tab yang Anda buka sendiri atau pindahkan ke halaman lain tidak ditutup.',
          'Di halaman Pelaksanaan, ekstensi menutup pesan “Akses notifikasi” dari KiPApp agar formulir bisa terbuka. Jika browser meminta izin notifikasi, Anda tetap memilih sendiri apakah akan mengizinkan atau memblokirnya.',
          'Mulai v1.14, RapiBuol memeriksa versi otomatis saat dibuka. Pilih Unduh pembaruan atau Nanti saja untuk menunda pengingat versi itu sampai tab ditutup. Di Settings → Ekstensi KiPApp, pilih Cek pembaruan untuk memeriksa lagi atau Cek koneksi KiPApp untuk menguji sesi SSO.',
          'Versi sebelum v1.14 belum bisa melaporkan nomor versi otomatis. Jika ekstensi aktif tetapi versi tidak terbaca, unduh pembaruan secara manual satu kali.',
          'Untuk memperbarui ekstensi, unduh ZIP terbaru dan ekstrak isinya ke folder ekstensi yang sama. Ganti berkas lama, klik ikon Reload (panah melingkar) pada kartu ekstensi, lalu muat ulang kedua aplikasi. Jangan memasang dua salinan.',
          'Jika ekstensi tidak terdeteksi, periksa profil browser, versi, dan izin akses situs RapiBuol serta kipapp.bps.go.id. Jika pemasangan dibatasi pengelola perangkat, hubungi admin. Impor dan ekspor berkas CSV atau JSON di RapiBuol tetap tersedia.',
        ],
        images: [
          [
            'ekstensi-kipapp',
            'Halaman ekstensi Brave. Developer mode di kanan atas, Load unpacked di kiri atas, dan Reload di samping sakelar pada kartu RapiBuol untuk KiPApp.',
          ],
        ],
      },
      {
        id: 'navigasi',
        title: 'Navigasi dan pencarian menu',
        description:
          'Gunakan sidebar atau pencarian di bagian atas layar untuk berpindah halaman.',
        to: '/',
        steps: [
          'Pilih halaman dari sidebar. Di ponsel, buka sidebar lewat tombol di kiri atas.',
          'Buka Search atau tekan Ctrl+K di Windows dan ⌘+K di Mac. Ketik nama halaman, lalu pilih hasilnya.',
          'Buka Help Center dari sidebar untuk mencari langkah penggunaan. Gunakan Cari panduan untuk menemukan topik berdasarkan judul atau isi langkahnya.',
          'Jika browser menawarkan pemasangan RapiBuol, gunakan opsi itu untuk membuka aplikasi dari ikon perangkat. Saat pemberitahuan pembaruan muncul di RapiBuol, simpan pekerjaan lalu pilih Update Sekarang atau Muat Ulang sesuai tombol yang tersedia.',
        ],
        images: [['navigasi', 'Pencarian menu dengan kata kunci Aktivitas.']],
      },
    ],
  },
  {
    title: 'Aktivitas dan laporan',
    guides: [
      {
        id: 'dashboard-saya',
        title: 'Dashboard Saya',
        description:
          'Pantau ringkasan pekerjaan, riwayat aktivitas, dan daftar tugas pribadi dalam satu halaman.',
        to: '/',
        steps: [
          'Buka Dashboard lalu pilih Dashboard Saya. Ubah periode ke Harian, Mingguan, Bulanan, atau Pilih Bulan untuk menentukan bulan dan tahun.',
          'Periksa total aktivitas, jumlah selesai, dan yang masih perlu dikerjakan. Gunakan peta aktivitas untuk melihat hari dengan lebih banyak kegiatan.',
          'Pilih aktivitas pada daftar untuk membuka detailnya. Gunakan Aktivitas Baru atau tombol + untuk mencatat pekerjaan langsung dari Dashboard.',
        ],
        images: [
          [
            'dashboard-saya',
            'Ringkasan pribadi, pilihan periode, peta aktivitas, dan daftar tugas.',
          ],
        ],
      },
      {
        id: 'daftar-aktivitas',
        title: 'Cari dan filter aktivitas',
        description:
          'Temukan catatan pekerjaan berdasarkan deskripsi dan periode.',
        to: '/activities',
        steps: [
          'Buka Aktivitas dan ketik kata kunci di Cari deskripsi.',
          'Pilih periode cepat atau gunakan bulan dan tahun untuk meninjau riwayat. Aktivitas beberapa hari ikut tampil jika jadwalnya beririsan dengan periode.',
          'Ganti tampilan dengan ikon Kartu atau Tabel. Gunakan View untuk memilih kolom yang tampil di tabel. Klik deskripsi atau kartu untuk membuka detail.',
          'Di tampilan Kartu, urutkan berdasarkan tanggal atau nama. Seret pegangan kartu untuk menyusun urutan manual. Urutan disimpan per akun di perangkat ini.',
          'Nama RK ditonjolkan di kartu dan tabel. Gabungkan filter Rencana Kinerja dan Status sinkronisasi KiPApp, misalnya Sudah ada RK dan Belum tersinkron.',
        ],
        images: [
          [
            'daftar-aktivitas',
            'Tampilan tabel dengan pencarian deskripsi dan pilihan periode.',
          ],
          [
            'aktivitas-kartu',
            'Tampilan kartu memperlihatkan jadwal, capaian, dan status tiap aktivitas.',
          ],
        ],
      },
      {
        id: 'catat-aktivitas',
        title: 'Buat, ubah, dan duplikat aktivitas',
        description:
          'Catat rencana atau hasil pekerjaan beserta jadwal, target, dan bukti dukungnya.',
        to: '/activities',
        steps: [
          'Di Aktivitas, pilih Buat atau tombol + di ponsel. Isi Deskripsi dan Tanggal. Untuk kegiatan beberapa hari, isi Tanggal Berakhir. Isi Waktu Mulai dan Waktu Selesai jika ada jam yang perlu dicatat.',
          'Tambahkan Target dan Satuan jika pekerjaan bisa dihitung. Isi Tim Pemberi Tugas, tautan bukti dukung, koordinat, atau catatan sesuai kebutuhan. Masukkan koordinat sebagai pasangan lintang dan bujur.',
          'Pilih RK untuk mendapatkan saran Capaian SKP. Sesuaikan kalimat dan progres dengan hasil sebenarnya sebelum menyimpan. Gunakan Buat ulang capaian untuk kembali ke saran.',
          'Pilih Simpan. Tunggu tulisan Menyimpan… hilang. Jika simpan gagal, periksa pesan yang muncul lalu coba lagi.',
          'Untuk mengubah pengaturan aktivitas, buka detail dan pilih Edit Detail atau gunakan menu titik tiga. Gunakan Duplikat untuk menyalin isian ke aktivitas baru, lalu periksa jadwal dan simpan sebagai catatan terpisah.',
        ],
        images: [
          [
            'form-aktivitas',
            'Formulir aktivitas dengan deskripsi, jadwal, target, satuan, dan bukti dukung.',
          ],
          [
            'form-aktivitas-lanjutan',
            'Bagian bawah formulir untuk mengisi koordinat, menandai selesai, menulis catatan, dan menyimpan.',
          ],
        ],
      },
      {
        id: 'realisasi',
        title: 'Realisasi, catatan, dan status selesai',
        description:
          'Perbarui jumlah pekerjaan yang sudah dikerjakan dan cek capaian tanpa membuka formulir ubah.',
        to: '/activities',
        steps: [
          'Buka detail aktivitas. Isi Realisasi dengan angka nol atau lebih, atau gunakan tombol − dan +. Jika Target lebih dari nol, baris capaian menampilkan perbandingan realisasi dengan target.',
          'Centang aktivitas di samping judul untuk menandainya selesai pada persentase capaian berapa pun. Klik centangnya lagi untuk membuka kembali aktivitas.',
          'Isi Catatan jika perlu. Catatan dan realisasi tersimpan otomatis dan menampilkan status Tersimpan setelah berhasil. Gunakan Edit Detail untuk membuka pengaturan aktivitas lainnya.',
        ],
        images: [
          [
            'detail-aktivitas',
            'Detail aktivitas dengan jadwal, catatan, realisasi, serta status penyimpanan.',
          ],
        ],
      },
      {
        id: 'subtask',
        title: 'Kelola dan urutkan subtask',
        description:
          'Pecah aktivitas menjadi langkah kecil, centang satu per satu, dan ubah urutannya dengan drag and drop.',
        to: '/activities',
        steps: [
          'Buka detail aktivitas induk dari Aktivitas atau Board. Pilih Tambah subtask, ketik namanya, lalu pilih Tambah atau tekan Enter. Jika induknya sudah selesai, buka kembali sebelum menambah subtask.',
          'Centang lingkaran di samping nama subtask untuk menandainya selesai. Centang induk untuk menyelesaikan semua subtask sekaligus. Membuka kembali induk mempertahankan centang subtask, yang bisa diubah satu per satu.',
          'Jika ada lebih dari lima subtask, pilih Lihat … subtask lainnya untuk membuka daftar lengkap. Pilih Ringkas daftar untuk kembali ke lima baris pertama.',
          'Seret pegangan titik di kiri baris, lalu lepas saat garis hijau menunjukkan posisi yang diinginkan. Dengan keyboard, fokuskan pegangan lalu tekan panah atas atau bawah. Tunggu hingga penyimpanan urutan selesai.',
          'Klik nama subtask untuk mengubah namanya. Klik panah di kanan untuk membuka detailnya, lalu pilih Edit Detail untuk mengubah jadwal, target, atau informasi lainnya.',
          'Untuk menghapus dari daftar, buka menu titik tiga pada baris subtask, pilih Hapus subtask, lalu konfirmasi.',
        ],
        images: [
          [
            'subtask-daftar',
            'Daftar subtask pada aktivitas induk menampilkan jumlah selesai, pegangan geser, dan tombol Tambah subtask.',
          ],
          [
            'subtask-urut',
            'Garis hijau menunjukkan posisi baru saat pegangan subtask diseret.',
          ],
          [
            'subtask-hapus',
            'Menu titik tiga menyediakan Hapus subtask langsung dari daftar induk.',
          ],
        ],
      },
      {
        id: 'pilih-ekspor-hapus',
        title: 'Pilih, ekspor, atau hapus aktivitas',
        description:
          'Gunakan pemilihan baris untuk memperbarui beberapa aktivitas atau membuat berkas dari pilihan Anda.',
        to: '/activities',
        steps: [
          'Aktifkan mode Pilih, lalu centang baris atau kartu yang dibutuhkan.',
          'Gunakan bilah aksi untuk menandai aktivitas terpilih selesai atau belum selesai. Gunakan Ekspor aktivitas pada bilah itu untuk mengunduh pilihan sebagai XLSX. Tombol unduh di bilah filter mengekspor aktivitas dari periode yang dipilih.',
          'Untuk satu acara, pilih Tambah ke Google Calendar dari menu aktivitas lalu simpan acara di Google Calendar. Untuk beberapa acara, pilih aksi kalender pada bilah aksi, lalu impor berkas .ics yang diunduh ke kalender tujuan.',
          'Untuk menghapus satu aktivitas, pilih Hapus dari detail atau menu titik tiga lalu konfirmasi. Untuk beberapa aktivitas, gunakan ikon tempat sampah di bilah aksi dan ikuti konfirmasi penghapusan.',
        ],
        images: [
          [
            'aktivitas-pilihan',
            'Bilah aksi setelah beberapa baris dipilih menampilkan tombol status, ekspor, kalender, dan hapus.',
          ],
          [
            'aktivitas-menu',
            'Menu titik tiga untuk mengubah, menduplikasi, menambahkan ke Google Calendar, atau menghapus satu aktivitas.',
          ],
        ],
      },
      {
        id: 'impor-docx',
        title: 'Impor aktivitas dari DOCX',
        description:
          'Masukkan beberapa aktivitas sekaligus dari tabel dalam dokumen Word.',
        to: '/activities',
        steps: [
          'Siapkan file .docx berukuran maksimal 10 MB. Gunakan kolom Tanggal, Waktu, dan Deskripsi. Contoh satu baris berisi 1 Desember 2026, 09:00–10:00, dan Rapat koordinasi. Tambahkan Koordinat setelah Deskripsi jika diperlukan.',
          'Buka Aktivitas → Impor, lalu pilih berkas dari perangkat. Tunggu sampai Pratinjau Data tampil.',
          'Periksa tanggal, jam, dan deskripsi hasil pembacaan. Pilih baris yang ingin disimpan, jalankan impor, lalu periksa ringkasan hasil dan daftar Aktivitas.',
        ],
        images: [
          [
            'impor-docx',
            'Dialog unggah DOCX menjelaskan kolom tabel yang bisa dibaca.',
          ],
          [
            'pratinjau-docx',
            'Pratinjau DOCX memperlihatkan hasil pembacaan dan baris yang dipilih sebelum impor.',
          ],
        ],
      },
      {
        id: 'google-tasks',
        title: 'Impor dari Google Tasks',
        description:
          'Salin tugas dari daftar Google Tasks ke Aktivitas, termasuk tugas yang sudah selesai.',
        to: '/activities',
        steps: [
          'Di Aktivitas, pilih Tasks lalu Hubungkan Google. Pilih akun Google dan izinkan akses baca. Jika tombol dinonaktifkan karena konfigurasi Google belum tersedia, hubungi pengelola RapiBuol.',
          'Pilih daftar tugas, kemudian pilih Muat task. Periksa deskripsi, tanggal, dan status pada pratinjau.',
          'Pilih tugas yang ingin disimpan dan jalankan impor. Tugas yang sudah diimpor ditandai di pratinjau agar tidak disalin dua kali. Periksa hasil di Aktivitas.',
        ],
        images: [
          ['google-tasks', 'Dialog awal untuk menghubungkan akun Google.'],
          [
            'pratinjau-tasks',
            'Pratinjau Google Tasks untuk memeriksa hasil dan memilih tugas yang akan diimpor.',
          ],
        ],
      },
      {
        id: 'kalender',
        title: 'Kalender dan penjadwalan',
        description:
          'Lihat jadwal pekerjaan dan geser aktivitas ke tanggal lain bila rencana berubah.',
        to: '/calendar',
        steps: [
          'Pilih tampilan Hari, Minggu, atau Bulan. Gunakan panah untuk berganti periode dan Hari Ini untuk kembali ke tanggal sekarang.',
          'Pilih tanggal untuk membuka daftar aktivitas hari itu. Pilih nama aktivitas untuk membuka detail. Agenda lintas tanggal tampil sebagai bar dengan rentang tanggal, sedangkan agenda berjam pada satu hari muncul di kisi waktu pada tampilan Hari dan Minggu.',
          'Gunakan tombol + untuk membuat aktivitas. Untuk menjadwalkan ulang di desktop, seret aktivitas ke tanggal tujuan. Anda juga bisa mengubah tanggal melalui detail → Ubah.',
        ],
        images: [
          [
            'kalender-bulan',
            'Tampilan Bulan memperlihatkan aktivitas satu hari dan bar yang melintasi beberapa tanggal.',
          ],
          [
            'kalender-minggu',
            'Tampilan Minggu memperlihatkan agenda berjam pada kisi waktu.',
          ],
        ],
      },
      {
        id: 'board',
        title: 'Board prioritas',
        description:
          'Atur pekerjaan dengan empat kuadran prioritas dan pantau aktivitas yang sudah selesai.',
        to: '/board',
        steps: [
          'Gunakan DO FIRST untuk pekerjaan penting dan mendesak, SCHEDULE untuk pekerjaan penting yang bisa dijadwalkan, DELEGATE untuk pekerjaan mendesak yang bisa didelegasikan, dan ELIMINATE untuk pekerjaan yang bisa ditunda atau ditiadakan.',
          'Pilih Tambah di dalam kuadran untuk membuat aktivitas pada kuadran tersebut. Seret kartu untuk mengubah urutan atau kuadran. Di menu pindah kartu, gunakan Geser ke atas, Geser ke bawah, atau pilih kuadran tujuan.',
          'Klik kartu untuk membuka detail atau gunakan kontrol status di kartu. Buka bagian Selesai untuk melihat kembali aktivitas yang sudah ditandai selesai.',
        ],
        images: [
          [
            'board',
            'Empat kuadran Board dengan kartu aktivitas, tombol Tambah, dan daftar Selesai dalam keadaan terbuka.',
          ],
          [
            'board-menu',
            'Menu kartu untuk mengubah urutan atau memindahkannya ke kuadran lain.',
          ],
        ],
      },
      {
        id: 'laporan',
        title: 'Laporan bulanan dan triwulanan',
        description:
          'Susun rekap dari aktivitas pribadi dan unduh untuk dibagikan, disunting, atau dicetak.',
        to: '/reports',
        steps: [
          'Laporan dibuka pada triwulan berjalan. Pilih periode dan tahun lain atau ubah jenis ke Bulanan.',
          'Rekap KiPApp dan RK KiPApp membuka periode SKP terbaru. Di Rekap atau daftar Aktivitas terkait di RK KiPApp, klik aktivitas untuk langsung mengeditnya.',
          'Periksa nama pegawai, periode, ringkasan, dan kartu kegiatan di Laporan. Perbarui aktivitas sumber jika jadwal, target, realisasi, bukti dukung, atau status perlu dikoreksi.',
          'Pilih DOCX untuk menyunting laporan di Word, Excel untuk mengolah data, atau PDF untuk menyimpan dan mencetak laporan.',
          'Dengan ekstensi v1.12 atau lebih baru, pilih Cocokkan dengan KiPApp. Jika memakai aplikasi terpasang di laptop, gunakan ekstensi dan login SSO pada profil browser yang memasang RapiBuol. Periksa akun dan periode sebelum menandai pasangan yang cocok.',
          'Untuk mengedit kegiatan tertaut, pilih Tinjau perubahan. Periksa nilai lama dan baru, pilih kegiatan, lalu konfirmasi Perbarui. Perubahan di KiPApp memerlukan persetujuan tambahan. Jika terhenti, cocokkan kembali sebelum melanjutkan.',
          'Jika kegiatan dihapus di KiPApp, ambil ulang daftar lewat Cocokkan dengan KiPApp. Pastikan akun dan periodenya benar, centang kegiatan yang hilang lalu pilih Izinkan kirim ulang. Jika sudah dibuat ulang dengan isian identik, pilih Tautkan ID baru agar tidak membuat duplikat.',
          'Tandai aktivitas Selesai agar diperiksa untuk sinkronisasi atau ekspor KiPApp. Pilih Mulai sinkronisasi di Laporan atau Rekap KiPApp. Pilih satu periode SKP, periksa daftar, lalu pilih Simpan ke KiPApp. Aktivitas yang tersimpan belum dikirim untuk penilaian.',
          'Jika hasil belum pasti, pilih Periksa di KiPApp sebelum mencoba lagi. Buka Pilihan lainnya untuk melihat Riwayat, Cocokkan dengan KiPApp, atau unduh berkas CSV/JSON. Kegiatan yang diubah setelah sinkron tidak disimpan ulang.',
        ],
        images: [
          [
            'laporan',
            'Pemilih jenis laporan, periode, dan tahun berada di atas pratinjau dan tombol unduh.',
          ],
        ],
      },
    ],
  },
  {
    title: 'Akun dan tampilan',
    guides: [
      {
        id: 'akun',
        title: 'Lihat informasi akun',
        description:
          'Periksa email dan nama yang tercatat untuk akun yang sedang masuk.',
        to: '/settings/account',
        steps: [
          'Buka Settings → Account. Anda juga bisa masuk lewat menu profil di kanan atas.',
          'Periksa Email dan Nama. Kedua kolom tampil sebagai informasi akun. Jika datanya perlu dikoreksi, hubungi pengelola akun.',
          'Bagian Passkey menampilkan kunci yang terdaftar. Untuk menambah atau menghapus kunci, ikuti panduan “Passkey di HP dan laptop”.',
        ],
        images: [['akun', 'Halaman Account menampilkan email dan nama akun.']],
      },
      {
        id: 'tampilan',
        title: 'Tema, font, dan tata letak',
        description:
          'Sesuaikan tampilan aplikasi dengan perangkat dan preferensi Anda.',
        to: '/settings/appearance',
        steps: [
          'Gunakan tombol tema di header untuk memilih Light, Dark, atau System. System mengikuti tema perangkat.',
          'Di Settings → Appearance, pilih Font dan tema, lalu tekan Update preferences.',
          'Buka Theme Settings lewat ikon pengaturan di header untuk menyesuaikan gaya dan tata letak sidebar serta arah tampilan. Gunakan tombol reset di panel untuk kembali ke pengaturan awal.',
        ],
        images: [
          ['tampilan', 'Halaman Appearance untuk memilih font dan tema.'],
          [
            'tema',
            'Panel Theme Settings dengan pilihan tema, sidebar, layout, dan direction.',
          ],
        ],
      },
    ],
  },
  {
    title: 'Pemantauan dan pengelolaan',
    guides: [
      {
        id: 'dashboard-tim',
        title: 'Dashboard Tim',
        description: 'Pantau aktivitas anggota pada tim yang Anda ketuai.',
        to: '/',
        teamLeader: true,
        steps: [
          'Buka Dashboard → Dashboard Tim. Pilih tim jika Anda mengetuai lebih dari satu, lalu tentukan periode pemantauan.',
          'Periksa Realisasi Tim, ringkasan anggota, tabel Performa Anggota, dan daftar Belum Lapor untuk periode aktif.',
          'Pilih Detail pada anggota untuk melihat daftar aktivitasnya. Tentukan periode dan pilih tampilan kartu atau tabel. Gunakan Export untuk mengunduh daftar yang tampil dalam format Excel.',
        ],
        images: [
          [
            'dashboard-tim',
            'Pemantauan Tim dengan pilihan tim, periode, rekap, dan daftar anggota.',
          ],
          [
            'detail-anggota',
            'Jendela detail aktivitas anggota dengan filter dan pilihan tampilan.',
          ],
        ],
      },
      {
        id: 'dashboard-satker',
        title: 'Dashboard Satker',
        description:
          'Pantau pelaporan aktivitas pegawai dan perbandingan output antar tim dalam satuan kerja.',
        to: '/',
        roles: SATKER_DASHBOARD_ROLES,
        steps: [
          'Buka Dashboard → Dashboard Satker. Tentukan periode pemantauan. Periksa Total Pegawai dan Belum Melapor untuk periode tersebut.',
          'Baca Trend Aktivitas Harian untuk melihat aktivitas pada bulan berjalan. Buka Beban/Output per Tim untuk membandingkan aktivitas antar tim.',
          'Di Master Data Pantauan Pegawai, pilih Semua, Sudah Lapor, atau Belum Lapor. Klik Detail pada baris pegawai untuk memeriksa aktivitasnya. Di jendela detail, tentukan periode dan gunakan Export untuk mengunduh hasilnya.',
        ],
        images: [
          [
            'dashboard-satker',
            'Dashboard Satker dengan indikator pelaporan, tren harian, dan perbandingan aktivitas antar tim.',
          ],
          [
            'pantauan-pegawai',
            'Tabel pantauan untuk menyaring pegawai berdasarkan status pelaporan dan membuka detail aktivitas.',
          ],
        ],
      },
      {
        id: 'kelola-tim',
        title: 'Kelola tim dan anggota',
        description:
          'Tambahkan tim, tetapkan ketua, dan perbarui keanggotaan sesuai kebutuhan satuan kerja.',
        to: '/teams',
        roles: TEAM_MANAGEMENT_ROLES,
        steps: [
          'Buka Tim. Gunakan pencarian nama untuk menemukan tim, atau pilih Tambah Tim. Isi Nama Tim, pilih Ketua Tim, dan simpan.',
          'Buka menu titik tiga pada baris tim. Gunakan Ubah Tim untuk mengganti nama atau ketua. Pilih Lihat Detail Anggota untuk membuka halaman anggota atau Kelola Anggota untuk mengelola keanggotaan dari dialog.',
          'Di halaman anggota, gunakan Add Member, cari dan pilih pegawai, lalu simpan. Untuk melepas anggota, gunakan aksi hapus pada barisnya dan konfirmasi bila diminta.',
          'Untuk menghapus tim, pilih Hapus Tim lalu konfirmasi. Periksa daftar anggota sebelum melanjutkan karena keanggotaan tim juga dilepas.',
        ],
        images: [
          [
            'kelola-tim',
            'Daftar tim dan menu tindakan untuk membuka detail, mengelola anggota, mengubah, atau menghapus tim.',
          ],
          [
            'form-tim',
            'Formulir Tambah Tim dengan kolom Nama Tim dan pemilih Ketua Tim.',
          ],
          [
            'anggota-tim',
            'Halaman anggota tim dengan tombol Add Member dan daftar keanggotaan.',
          ],
        ],
      },
      {
        id: 'kelola-users',
        title: 'Kelola peran, tim, dan reset kata sandi pengguna',
        description:
          'Periksa akun yang sudah terdaftar, kelola hak akses dan keanggotaan, atau kirim tautan reset.',
        to: '/users',
        roles: USER_MANAGEMENT_ROLES,
        steps: [
          'Buka Users. Masukkan email di Filter users lalu periksa kolom Tim dan Roles.',
          'Buka menu titik tiga pada baris akun dan pilih Manage Roles & Teams. Gunakan Add Role atau Add Team untuk menambah pilihan, dan ikon tempat sampah untuk melepasnya. Tinjau pilihan dan tekan Update User.',
          'Pilih Send Reset Password pada menu akun untuk mengirim tautan penggantian kata sandi. Untuk mengirim ke beberapa akun, centang baris yang dimaksud dan gunakan aksi reset kata sandi pada bilah pilihan.',
        ],
        images: [
          [
            'kelola-users',
            'Daftar Users dengan peran, keanggotaan, dan menu tindakan akun.',
          ],
          [
            'peran-users',
            'Formulir Manage User Roles & Teams untuk meninjau peran dan keanggotaan sebelum menyimpan.',
          ],
        ],
      },
    ],
  },
]

export function getGuideSections(roles: readonly number[], leadsTeam: boolean) {
  return guideSections
    .map(({ title, guides }) => ({
      title,
      guides: guides.filter(
        (guide) =>
          (!guide.roles || guide.roles.some((role) => roles.includes(role))) &&
          (!guide.teamLeader || leadsTeam)
      ),
    }))
    .filter(({ guides }) => guides.length > 0)
}

export function matchesGuide(guide: Guide, query: string) {
  const text = [guide.title, guide.description, ...guide.steps]
    .join(' ')
    .toLocaleLowerCase('id-ID')
  return query
    .trim()
    .toLocaleLowerCase('id-ID')
    .split(/\s+/)
    .every((word) => text.includes(word))
}
