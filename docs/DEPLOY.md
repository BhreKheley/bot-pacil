# Menjalankan Pacil Bot (database + 24/7)

Bot ini butuh dua hal agar tidak error: **database PostgreSQL** dan **tempat yang menyala terus**.
Tabel database dibuat otomatis oleh bot saat pertama jalan (`AUTO_MIGRATE=true`), jadi cukup siapkan Postgres yang kosong.

## 1. Database (gratis, tanpa install)

Pakai Postgres online, misalnya [Neon](https://neon.tech) atau [Supabase](https://supabase.com) (cek paket gratis terbarunya di situs masing-masing).

1. Daftar, buat project baru, lalu salin **connection string** (bentuknya `postgresql://user:pass@host/dbname?sslmode=require`).
2. Di file `.env`, isi satu baris ini dan kosongkan/hapus `POSTGRES_HOST`, `POSTGRES_USER`, `POSTGRES_PASSWORD`:

   ```env
   POSTGRES_URL=postgresql://user:pass@host/dbname?sslmode=require
   ```
3. Jalankan `npm start`. Di log harus muncul koneksi sukses dan **tidak ada** tulisan `DATABASE DEGRADED MODE`.

### Khusus Supabase
- Di dasbor Supabase klik **Connect**, lalu pilih **Session pooler** (bukan "Direct connection"). Host direct (`db.<ref>.supabase.co`) hanya IPv6, sehingga di banyak jaringan rumah/VPS akan `ENOTFOUND` atau `ECONNREFUSED`. Usernya berbentuk `postgres.<ref>`.
- Ganti `[YOUR-PASSWORD]` dengan password database. Kalau lupa, reset di **Project Settings → Database**. Karakter khusus di password harus di-URL-encode (mis. `@` menjadi `%40`).
- Tambahkan `POSTGRES_MAX_CONNECTIONS=5` dan `POSTGRES_MIN_CONNECTIONS=1` di `.env` agar tidak melewati batas koneksi paket gratis.
- Peringatan "RLS enabled, no policy" di Supabase wajar: tabel terkunci dari API publik, sedangkan bot masuk lewat koneksi Postgres langsung.

Jangan pernah menaruh `.env` di GitHub.

## 2. Menyala 24/7

Komputer pribadi yang mati/sleep berarti bot ikut mati. Pilihan, dari yang paling stabil:

### A. VPS + Docker (disarankan)

Bot, database, dan HTTPS untuk verifikasi SSO UI jalan di satu VPS. Semua container restart otomatis (`unless-stopped`), termasuk setelah VPS reboot.

**Yang perlu disiapkan**

- VPS Ubuntu 22.04/24.04, minimal 1 vCPU dan 1 GB RAM (2 GB lebih lega). Bisa VPS lokal murah atau Oracle Cloud "Always Free" (ketersediaannya berubah-ubah, cek langsung).
- Domain atau subdomain, misalnya `bot.contoh.id`, dengan record DNS **A** yang mengarah ke IP VPS. Ini wajib untuk verifikasi SSO UI, karena SSO UI hanya mengembalikan pengguna ke alamat HTTPS.
- Token bot, Client ID, dan Server ID dari Discord Developer Portal.

**1. Siapkan VPS** (login sebagai user biasa dengan sudo)

```bash
sudo apt update && sudo apt upgrade -y
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker $USER && newgrp docker

# Firewall: hanya SSH, HTTP, dan HTTPS yang terbuka.
sudo ufw allow OpenSSH
sudo ufw allow 80,443/tcp
sudo ufw --force enable
```

**2. Ambil kode**

```bash
git clone https://github.com/BhreKheley/bot-pacil.git
cd bot-pacil
git checkout pacil-redesign        # ganti ke main setelah branch ini digabung
```

**3. Isi `.env`**

```bash
cp .env.example .env
openssl rand -hex 24               # salin hasilnya untuk POSTGRES_PASSWORD
openssl rand -hex 32               # salin hasilnya untuk SSO_STATE_SECRET
nano .env
```

Yang wajib diisi:

| Variabel | Isi |
|---|---|
| `DISCORD_TOKEN`, `CLIENT_ID`, `GUILD_ID` | dari Discord Developer Portal |
| `POSTGRES_PASSWORD` | hasil `openssl rand -hex 24` |
| `POSTGRES_DB`, `POSTGRES_USER` | `pacilbot` untuk instalasi baru |
| `DOMAIN` | `bot.contoh.id` (tanpa `https://`) |
| `PUBLIC_URL` | `https://bot.contoh.id` |
| `SSO_STATE_SECRET` | hasil `openssl rand -hex 32` |

Baris `POSTGRES_URL` dan `POSTGRES_HOST` di `.env` tidak perlu diubah, karena `docker-compose.yml` sudah mengarahkannya ke container database.

**4. Jalankan**

```bash
docker compose --profile https up -d --build
docker compose ps                   # bot harus "healthy" setelah ±1 menit
docker compose logs -f bot          # Ctrl+C untuk keluar dari log
```

Cek `https://bot.contoh.id/health` di browser. Kalau muncul status OK, HTTPS dan bot sudah jalan. Caddy mengambil sertifikat HTTPS otomatis saat pertama kali diakses.

Kalau belum punya domain, jalankan tanpa HTTPS dulu dengan `docker compose up -d --build`. Bot tetap online di Discord, tetapi verifikasi SSO UI belum bisa dipakai.

**5. Update bot**

```bash
cd ~/bot-pacil
git pull
docker compose --profile https up -d --build
```

Data database aman, karena tersimpan di volume `postgres_data`.

**6. Backup database harian**

```bash
mkdir -p ~/backups
crontab -e
```

Tambahkan baris ini (backup jam 03.00, simpan 14 hari):

```cron
0 3 * * * cd ~/bot-pacil && docker compose exec -T db sh -c 'pg_dump -U "$POSTGRES_USER" "$POSTGRES_DB"' | gzip > ~/backups/pacilbot-$(date +\%F).sql.gz && find ~/backups -name 'pacilbot-*.sql.gz' -mtime +14 -delete
```

Pulihkan dari backup:

```bash
gunzip -c ~/backups/pacilbot-2026-12-01.sql.gz | docker compose exec -T db sh -c 'psql -U "$POSTGRES_USER" "$POSTGRES_DB"'
```

Simpan salinan backup di luar VPS juga (misalnya unduh berkala), supaya data tidak hilang kalau VPS rusak.

**Musik.** Secara default bot memakai node Lavalink publik dari `lavalink/nodes.json`. Untuk Lavalink sendiri, tambahkan `--profile local-lavalink` dan isi `LAVALINK_NODES` di `.env`. Lavalink butuh RAM tambahan sekitar 512 MB.

**Data lama.** Nama database default tetap `titanbot`, supaya deploy lama tidak kehilangan data. Deploy lama yang dulu tidak mengisi `POSTGRES_PASSWORD` memakai password `password`. Isi nilai itu di `.env` agar bot tetap bisa masuk ke database lama, lalu ganti password database-nya.

### B. Tanpa Docker (VPS atau PC yang selalu hidup)
Pakai Node 20+ dan pm2:

```bash
npm ci --omit=dev
npm i -g pm2
pm2 start src/app.js --name pacil-bot
pm2 save && pm2 startup     # ikuti perintah yang ditampilkan agar jalan lagi setelah reboot
```

Database di mode ini pakai Postgres online (bagian 1).

### C. Hosting bot gratis
Banyak platform gratis yang menidurkan aplikasi atau menghapus paket gratisnya (seperti trial Railway kamu). Kalau mau coba, pastikan paketnya tidak tidur dan mendukung proses Node yang jalan terus, lalu isi variabel `.env` di dasbornya (jangan upload file `.env`).

## 3. Cek kesehatan
Bot membuka `/health` dan `/ready`. Di VPS dengan profil `https`, alamatnya `https://DOMAIN/health`; pasang di UptimeRobot (gratis) supaya kamu dapat notifikasi kalau bot mati. Port 3000 hanya bisa diakses dari VPS itu sendiri.

## Batas 100 command
Discord membatasi 100 slash command global. Command yang tidak dipakai bisa dimatikan dengan `register: false` di file command-nya (contoh: `src/commands/Music/play.js`).
