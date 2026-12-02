# Rancangan Arsitektur Pacil Bot

Dokumen ini berisi arah pengembangan Pacil Bot supaya bot bisa dipakai sebagai alat administrator utama server Discord komunitas Fasilkom UI. Isinya mencakup prinsip desain, arsitektur yang dituju, penyederhanaan command, identitas visual Fasilkom, role angkatan, dan urutan migrasi.

Status: rancangan. Bagian "Sudah dikerjakan" di akhir dokumen menandai apa yang sudah masuk ke kode.

## 1. Prinsip

1. **Satu pintu untuk admin.** Semua konfigurasi fitur hanya lewat `/pacilsetup`. Tidak ada lagi subcommand `setup`, `configure`, atau `setchannel` yang tersebar di command lain.
2. **Satu command per tugas member.** Member cukup mengingat sedikit command dengan nama Bahasa Indonesia yang jelas. Aksi lanjutan memakai tombol dan menu, bukan subcommand baru.
3. **Satu command per tugas moderator.** Semua tindakan moderasi ada di `/mod`. Command lepas seperti `/ban` dan `/kick` dihapus.
4. **Tampilan seragam.** Semua embed dibuat lewat `src/ui/pacil.js`. Tidak ada `new EmbedBuilder()` langsung di command.
5. **Aman secara default.** Data dari pengguna (nama server, nama role, isi menfess) selalu di-escape atau dibatasi sebelum ditampilkan. Secret wajib diisi lewat environment dan tidak punya nilai cadangan.

## 2. Arsitektur saat ini

Hasil analisis knowledge graph (`.ua/knowledge-graph.json`): 342 file, 941 fungsi, 1170 import. Dependensi sudah berjalan satu arah.

```
index.js
  └─ src/app.js (PacilBot)
       ├─ handlers/loaders/*         memuat event, command, komponen
       ├─ events/*                    gateway Discord (interactionCreate, messageCreate, ...)
       │    └─ commands/* , components/* , handlers/*
       │         └─ services/*        logika fitur
       │              ├─ ui/*         tampilan embed dan panel
       │              ├─ utils/database/*  PostgreSQL
       │              └─ utils/*      logger, errorHandler, interactionHelper
       └─ web/ssoRoutes.js            Express, verifikasi SSO UI (CAS)
```

Masalah utamanya ada di lapisan command, bukan di lapisan service:

- Ada 40 slash command tingkat atas.
- Banyak yang duplikat. `/ban`, `/kick`, `/timeout`, `/unban`, `/warn`, dan `/purge` sama dengan subcommand `/mod`. `/play` sama dengan `/music play`. `/rank` dan `/leaderboard` terpisah dari `/level`.
- Konfigurasi ada di dua tempat: subcommand `setup`/`configure` di tiap command, dan panel di `/pacilsetup`. Akibatnya admin bingung harus memakai yang mana, dan dua jalur ini bisa berperilaku berbeda.

## 3. Arsitektur yang dituju

```
                ┌──────────────────────────────────────────────┐
   Admin  ────► │ /pacilsetup  (hub panel, satu-satunya config) │
                └──────────────────────────────────────────────┘
   Pengurus ──► /kelola  /umumkan      Moderator ─► /mod      Staff tiket ─► /tiket
   Member ────► /pacil  /verify  /menfess  /level  /musik
                /circle /ultah   /acara    /booster

   Semua command ─► services/* (tidak berubah) ─► ui/pacil.js ─► database
```

Lapisan service tidak perlu dirombak. Perubahan dilakukan di:

1. `src/commands/*`: menggabungkan command sesuai peta di bagian 4.
2. `src/ui/panels/*`: memindahkan semua konfigurasi yang masih berupa subcommand ke panel `/pacilsetup`.
3. `src/services/commandPolicyService.js`: memindahkan izin per command yang tersimpan di database dari nama lama ke nama baru (lihat bagian 7).

## 4. Peta command: 40 menjadi 14

Status: sudah diterapkan. Daftar lengkapnya ada di README bagian "Daftar command".

| Command | Untuk | Menggantikan |
|---|---|---|
| `/pacilsetup` | Administrator | tetap, dashboard semua pengaturan |
| `/kelola` | Pengurus | `/ticket` (setup, deploy, dashboard), `/verification`, `/level` (pengaturan), `/logging`, `/reactroles`, `/serverstats`, `/jointocreate`, `/sticky`, `/commands`, `/confession` (pengaturan), `/giveaway`, subcommand `setchannel` di `/birthday` dan `/report`, subcommand `panel` di `/circle`, `/staff`, `/customrole`, dan `test` di `/boosthall` |
| `/mod` | Moderator | `/ban`, `/kick`, `/timeout`, `/unban`, `/warn`, `/purge`, `/confession lookup` |
| `/tiket` | Staff tiket | `/ticket claim`, `close`, `priority` |
| `/umumkan` | Pengurus | `/embedbuilder` |
| `/pacil` | Semua | `/help`, `/status`, `/info`, `/report file`, `/apply`, `/staff view`, `/welcome`, `/guide`, `/wipedata` |
| `/verify` | Semua | tetap |
| `/menfess` | Semua | `/confession send` |
| `/level` | Semua | `/rank`, `/leaderboard` |
| `/musik` | Semua | `/music`, `/play` |
| `/ultah` | Semua | `/birthday` |
| `/circle` | Semua | `/circle` tanpa `panel` |
| `/acara` | Semua | `/poll`, `/countdown` |
| `/booster` | Server Booster | `/customrole info`, `/boosthall view` |

Perbedaan dari rancangan awal: pengaturan yang belum punya panel di `/pacilsetup` (logging, reaction role, giveaway, dan lainnya) tidak dibuatkan panel baru. Pengaturan itu dikumpulkan di `/kelola`, sehingga pengurus tetap punya satu tempat untuk mengetik pengaturan, dan `/pacilsetup` tetap menjadi tempat untuk klik.

Cara kerjanya (`src/utils/compositeCommand.js`):

- File command lama tetap ada dan tetap memegang logikanya, tetapi diberi `register: false` sehingga tidak didaftarkan sendiri.
- Command baru menyusun ulang subcommand dari modul lama. Saat dijalankan, modul lama tetap menerima nama subcommand aslinya.
- Izin bawaan modul lama (mis. Administrator untuk reaction role) dicek ulang saat dijalankan.
- Fitur aktif/nonaktif per kategori tetap memakai kategori modul asal. Contoh: menonaktifkan kategori Ticket juga menonaktifkan `/kelola tiket` dan `/tiket`.
- Izin per command dan command nonaktif yang tersimpan dengan nama lama dipindah otomatis (`src/config/commands/legacyCommandNames.js`).
- Prefix `!` tidak mendukung subcommand group, jadi `/pacil info` dan `/pacil daftar` hanya bisa lewat slash.

## 5. Identitas visual Fasilkom UI

Status: poin 1, 2, dan 4 sudah diterapkan. Header `PACIL BAIK · FASILKOM UI` muncul di setiap embed (ikon memakai `PACIL_LOGO_URL` bila diisi), dan kartu rank menampilkan badge angkatan seperti `COSMIC 2024`.

Token warna sudah ada di `src/config/bot.js` (`pacilNavy` `#0d3a73` dan `makaraGold` `#f2a900`). Rancangan visual mempertahankan dua warna itu sebagai identitas utama, lalu menambahkan aturan berikut di `src/ui/pacil.js`:

1. **Header seragam.** Setiap embed memakai author `PACIL BAIK · FASILKOM UI` dan ikon server. Judul embed tidak lagi diawali emoji acak. Emoji hanya dipakai sebagai penanda kategori dari `CATEGORY_ICONS`.
2. **Peran warna.**
   - Biru Fasilkom (`pacilNavy`) untuk panel dan informasi.
   - Kuning Makara (`makaraGold`) untuk aksi utama dan sorotan.
   - Warna status (`success`, `warning`, `error`) hanya untuk hasil aksi, selalu disertai penanda teks.
3. **Bahasa dan istilah.** Bahasa Indonesia santai-sopan khas mahasiswa, dengan istilah yang dikenal warga Fasilkom: *Warga Pacil*, *angkatan*, *BPH*, *menfess*, *SSO UI*, *SCELE*. Hindari campuran Inggris di label tombol.
4. **Kartu visual.** Kartu rank, ulang tahun, dan welcome yang dibuat oleh `src/utils/imageGenerator.js` memakai pita navy-kuning yang sama dan menampilkan nama angkatan, misalnya "Cosmic 2024".
5. **Logo.** Pakai logo atau maskot komunitas sendiri, bukan logo resmi Fasilkom UI atau Universitas Indonesia, kecuali sudah ada izin dari fakultas.

## 6. Role angkatan

Nama angkatan disimpan di `src/config/angkatan.js`. Saat verifikasi SSO UI, tahun masuk diambil dari dua digit awal NPM, lalu member mendapat role `<Nama> <Tahun>`, misalnya `Cosmic 2024`. Tahun yang belum punya nama tetap mendapat role cadangan `Angkatan <Tahun>`.

| Tahun | Nama | Sumber |
|---|---|---|
| 2026 | Zenith | pengurus |
| 2025 | Arung | pengurus |
| 2024 | Cosmic | pengurus |
| 2023 | Gaung | pengurus |
| 2022 | Bakung | pengurus (lihat catatan) |
| 2021 | belum diketahui | |
| 2020 | Chronos | pengurus |
| 2019 | Maung | pengurus, situs angkatan |
| 2018 | Quanta | pengurus, situs angkatan |
| 2017 | Tarung | pengurus |
| 2014–2016 | belum diketahui | |
| 2013 | Angklung | liputan CGT 2014, perlu konfirmasi |
| 2012 | Astro | pengurus |
| 2011 | Kawung | liputan CGT 2014, perlu konfirmasi |
| 2010 | Turbo | liputan CGT 2014, perlu konfirmasi |

Catatan:

- Ada repositori soal DDP-1 bernama "Bakung" yang menyebut CSUI 2021. Ini bisa berarti Bakung adalah angkatan 2021, bukan 2022. Perlu dikonfirmasi.
- Nama "Orion" muncul di liputan CGT 2015 bersama Angklung, Kawung, dan Astro, sehingga kemungkinan besar Orion adalah angkatan 2014. Belum dimasukkan karena belum pasti.
- Admin bisa menambah atau mengganti nama per server tanpa mengubah kode: `/pacilsetup` → Verifikasi SSO UI → **Nama Angkatan**, lalu isi satu tahun per baris, misalnya `2021 = Nama`. Nilainya disimpan di `verification.angkatanNames`.
- Server yang sudah punya role lama `Angkatan 2024` tetap memakai role itu. Bot tidak membuat role ganda. Admin bisa mengganti nama role lama secara manual kapan saja.

## 7. Urutan migrasi

Setiap fase bisa dirilis sendiri dan diuji dengan `npm test`.

1. **Fase 1, moderasi (selesai).** Hapus `/ban`, `/kick`, `/timeout`, `/unban`, `/warn`, dan `/purge`. Pindahkan `confession lookup` ke `/mod menfess`. Risikonya paling kecil karena `/mod` sudah punya semua subcommand itu.
2. **Fase 2, konfigurasi (selesai).** Pengaturan dikumpulkan di `/kelola`; lihat bagian 4.
3. **Fase 3, member (selesai).** `/pacil`, `/level`, `/musik`, `/tiket`, `/ultah`, `/acara`, `/booster`, dan `/menfess`.
4. **Fase 4, tampilan.** Terapkan aturan visual di bagian 5, termasuk nama angkatan di kartu.

Hal yang harus dijaga di setiap fase:

- **Izin per command.** Izin role, channel, dan cooldown disimpan berdasarkan nama command. Buat skrip migrasi di `scripts/` yang memetakan nama lama ke nama baru, lalu jalankan sebelum command lama dihapus.
- **Registrasi ulang.** Command yang dihapus harus ikut dihapus dari Discord saat bot mendaftarkan ulang command. Kalau tidak, command lama tetap muncul di daftar member.
- **Test.** Perbarui `tests/subpanelsAndCommands.test.js` dan `tests/commandPolicyLogic.test.js` di fase yang sama.

## 8. Keamanan

Sudah dikerjakan:

- XSS di halaman hasil SSO (`src/web/ssoRoutes.js`). Semua nilai dinamis sekarang di-escape.
- `SSO_STATE_SECRET` tidak lagi memakai `DISCORD_TOKEN` atau string tetap sebagai cadangan. Bila kosong, bot memakai secret acak per proses dan menulis peringatan di log.
- URL callback SSO memakai `PUBLIC_URL` bila diisi, tidak lagi bergantung pada header `Host` dari klien.
- Deploy Docker: container bot jalan sebagai user non-root, port 3000 hanya terbuka untuk VPS itu sendiri, password database wajib diisi, dan HTTPS lewat Caddy (`docker compose --profile https`).

- Registry NPM SSO (satu NPM untuk satu akun Discord per server) sekarang disimpan di database dengan kunci `guild:<id>:sso:npm:<sha256 NPM>`, sehingga tetap berlaku setelah bot restart. NPM asli tidak disimpan di kunci.

Catatan:

- `lavalink/nodes.json` berisi node Lavalink publik beserta password-nya. Password itu dipublikasikan oleh penyedia node, jadi bukan rahasia server ini. Kalau memakai Lavalink sendiri, isi `LAVALINK_NODES` di `.env`; nilai itu menggantikan isi file.

## 9. Sudah dikerjakan

- Perbaikan XSS di halaman SSO.
- Perbaikan panel menfess di `/pacilsetup` yang selalu menampilkan nilai default (`src/ui/panels/confessionSubPanel.js`).
- Role angkatan bernama (`src/config/angkatan.js`, `src/services/ssoUiService.js`), dengan test di `tests/angkatan.test.js`.
- Role angkatan yang gagal ditambahkan tidak lagi dilaporkan sebagai berhasil.
- **Fase 1 (moderasi) selesai.**
  - `/ban`, `/kick`, `/timeout`, `/unban`, `/warn`, dan `/purge` dihapus dari kode. Ternyata keenamnya sudah `register: false`, jadi tidak pernah muncul di Discord. Namun alias prefix (`!ban`, `!kick`, `!mute`, `!warn`, `!clear`, `!purge`) masih menunjuk ke sana dan tidak berfungsi. Alias itu ikut dihapus, dan `/mod` dijadikan slash-only.
  - `/mod` sekarang mengecek izin per subcommand. Sebelumnya, siapa pun yang punya izin Timeout Members bisa memakai `/mod ban` dan `/mod kick`.
  - `timeout`, `untimeout` (baru), `kick`, `ban`, dan `unban` di `/mod` sekarang lewat `ModerationService`. Hasilnya: hierarki role dicek, target mendapat DM, dan setiap tindakan mendapat nomor kasus.
  - Opsi alasan di `/mod` punya autocomplete template moderasi.
  - `/confession lookup` pindah ke `/mod menfess` (butuh izin Manage Server).
  - Izin per command yang tersimpan dengan kunci lama (`ban`, `confession lookup`, dan lainnya) otomatis dipetakan ke kunci `/mod` yang baru (`migrateLegacyPolicyKeys` di `src/services/commandPolicyLogic.js`).
  - Test: `tests/modConsolidation.test.js`.
- **Fase 2 dan 3 selesai:** 33 command menjadi 14 (lihat bagian 4). Test: `tests/commandLayout.test.js`.
- **Fase 4 selesai:** header embed seragam, badge angkatan di kartu rank, dan editor nama angkatan di panel Verifikasi.
- Perbaikan yang ketemu saat Fase 4: skema konfigurasi verifikasi membuang pengaturan Mode SSO, auto-nickname, dan role tamu setiap kali disimpan. Skema sekarang memuat field itu (`src/utils/schemas.js`).
