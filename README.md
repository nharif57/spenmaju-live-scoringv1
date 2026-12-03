# SPENMAJU LIVE SCORING
Aplikasi web penilaian lomba senam irama kreasi SMPN 57 Surabaya.

## Teknologi
- React + Vite
- Supabase Auth + PostgreSQL + Realtime
- Vercel hosting
- GitHub repository

## Fitur
- Login admin dan tiga juri.
- Admin membuat kegiatan, mengelola kelompok, membuka/menutup penilaian, dan mengunci hasil.
- Juri memasukkan tiga aspek nilai (1–100) dari HP.
- Satu nilai per kombinasi kelompok dan juri; pengiriman ulang memperbarui nilai juri yang sama.
- Skor sementara dihitung dari juri yang sudah mengisi.
- Skor lengkap jika ketiga juri sudah mengisi.
- Halaman publik hanya membaca tabel `standings` (skor agregat), bukan skor individual.
- Realtime update melalui Supabase Realtime.
- Ekspor klasemen CSV dari dashboard admin.

## A. Siapkan Supabase
1. Buat proyek di https://supabase.com.
2. Pilih region terdekat yang tersedia (misalnya Singapore).
3. Buka SQL Editor.
4. Salin seluruh isi `supabase/schema.sql`, lalu jalankan.
5. Buka Authentication > Providers > Email. Aktifkan Email provider.
6. Buat empat user melalui Authentication > Users > Add user:
   - 1 akun operator/admin
   - 3 akun juri
   Gunakan email dan password yang dikuasai panitia. Untuk kegiatan, sebaiknya matikan public sign-up pada Authentication settings agar orang luar tidak membuat akun sendiri.
7. Trigger database otomatis membuat setiap profil baru dengan role `judge`.
8. Ambil UUID akun operator dari Authentication > Users.
9. Jalankan SQL berikut, ganti UUID dan nama dengan data sebenarnya:

```sql
update public.profiles
set display_name = 'Admin SPENMAJU', role = 'admin'
where id = 'UUID-AKUN-ADMIN';

update public.profiles
set display_name = 'Nama Juri 1', role = 'judge'
where id = 'UUID-AKUN-JURI-1';

update public.profiles
set display_name = 'Nama Juri 2', role = 'judge'
where id = 'UUID-AKUN-JURI-2';

update public.profiles
set display_name = 'Nama Juri 3', role = 'judge'
where id = 'UUID-AKUN-JURI-3';
```

10. Buka Project Settings > API (atau Data API/Connectors sesuai tampilan dashboard). Salin Project URL dan publishable/anon key. Jangan gunakan `service_role` key.
11. Periksa Database > Publications. Pastikan `standings` dan `competitions` menjadi anggota `supabase_realtime`. SQL di schema sudah mencoba mengaktifkannya.

## B. Jalankan di komputer
Perlu Node.js versi LTS. Unduh dari https://nodejs.org/.

1. Ekstrak folder proyek.
2. Buka terminal pada folder `spenmaju-live-scoring`.
3. Install dependency:

```bash
npm install
```

4. Salin `.env.example` menjadi `.env`.
5. Isi `.env`:

```env
VITE_SUPABASE_URL=https://PROJECT_ID.supabase.co
VITE_SUPABASE_ANON_KEY=SUPABASE_PUBLISHABLE_OR_ANON_KEY
```

6. Jalankan:

```bash
npm run dev
```

7. Buka alamat lokal yang ditampilkan Vite (umumnya http://localhost:5173).

Untuk mengecek build produksi:

```bash
npm run build
npm run preview
```

## C. Buat kegiatan dan kelompok
1. Login dengan akun admin.
2. Masuk ke `/admin`.
3. Klik "Buat kegiatan lomba".
4. Masukkan nama kegiatan.
5. Tambahkan seluruh kelompok dan kelas ketika status masih Draft.
6. Pastikan jumlah akun juri di dashboard adalah 3.
7. Setelah siap, klik "Mulai lomba".

## D. Alur penggunaan saat lomba
1. Admin membuka dashboard `/admin`.
2. Tiga juri membuka `/login` di HP masing-masing dan login.
3. Juri membuka `/juri`, memilih kelompok, mengisi tiga aspek, lalu menekan Simpan.
4. Database menghitung skor agregat dan memperbarui `standings`.
5. IFP membuka `/live-score`. Tidak perlu login.
6. Admin dapat menutup sementara penilaian atau memilih "Kunci hasil" setelah seluruh penilaian selesai.
7. Unduh rekap CSV dari dashboard admin.

## E. Upload ke GitHub
1. Buat repository baru di https://github.com (misalnya `spenmaju-live-scoring`).
2. Jangan upload file `.env`.
3. Dari terminal pada folder proyek jalankan:

```bash
git init
git add .
git commit -m "Initial SPENMAJU Live Scoring"
git branch -M main
git remote add origin https://github.com/USERNAME/spenmaju-live-scoring.git
git push -u origin main
```

Ganti `USERNAME` sesuai akun GitHub Anda.

## F. Deploy ke Vercel
1. Buka https://vercel.com dan login dengan GitHub.
2. Pilih Add New > Project.
3. Import repository `spenmaju-live-scoring`.
4. Framework preset: Vite.
5. Tambahkan Environment Variables:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
6. Klik Deploy.
7. Setelah selesai, buka URL Vercel.
8. Uji `/login`, `/admin`, `/juri`, dan `/live-score`.

Vercel akan melakukan deployment ulang setiap kali commit baru dikirim ke branch utama.

## G. Uji sebelum acara
- Pastikan admin dapat login dan juri tidak dapat membuka dashboard admin.
- Pastikan ketiga akun juri dapat login.
- Pastikan juri hanya dapat membaca/mengubah nilai miliknya.
- Pastikan nilai di luar 1–100 ditolak.
- Pastikan kelompok yang sama tidak menghasilkan dua baris nilai dari juri yang sama.
- Uji satu, dua, dan tiga juri mengisi kelompok yang sama.
- Pastikan layar publik hanya menampilkan skor agregat.
- Uji perubahan nilai dan lihat apakah klasemen berubah otomatis.
- Uji status Draft, Active, dan Completed.
- Uji koneksi internet cadangan.

## Rumus nilai
Rata-rata juri = (Kekompakan + Kostum + Kreativitas) / 3.

Skor akhir kelompok = rata-rata dari rata-rata juri yang sudah mengisi.
Status lengkap hanya jika 3 juri telah mengirim nilai.

Urutan peringkat:
1. Skor akhir tertinggi.
2. Jika sama, rata-rata kreativitas tertinggi.
3. Jika masih sama, rata-rata kekompakan tertinggi.
4. Jika masih sama, urut nama kelompok alfabetis.

## Catatan penting sebelum dipakai
- Proyek ini adalah fondasi aplikasi yang perlu diuji pada proyek Supabase milik panitia sebelum digunakan di acara resmi.
- SQL mengamankan tabel skor individual dari akses publik, tetapi tetap lakukan uji RLS dengan akun anon, admin, dan juri.
- Role admin hanya diberikan manual melalui SQL oleh pemilik proyek.
- Untuk produksi, pertimbangkan menambah audit log perubahan nilai, backup database, serta mekanisme penguncian admin yang lebih ketat.
- Koneksi internet diperlukan untuk sinkronisasi langsung. Siapkan hotspot cadangan.
- Jangan membagikan password akun juri di grup publik.
