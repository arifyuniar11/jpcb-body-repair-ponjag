# Control Board JPCB Body & Paint — Auto2000 Pondok Jagung (V4)

### 1. Cara Upload ke GitHub (Langsung ke Root Repository)
Semua file pada paket **V4** dirancang berada di **folder utama (root)** sehingga Anda cukup membuka repository GitHub Anda -> klik **Add file -> Upload files** -> pilih semua file dari hasil ekstrak ZIP ini (timpa file lama) -> klik **Commit changes**.

### 2. Daftar Akun Login Bawaan
- **Admin / PTM (Full Akses Input, Import Excel, Edit Master, Hapus):**
  - Username: `arif` | Password: `ptm2026`
  - Username: `admin` | Password: `admin123`
- **Kepala Grup (Terkunci di grup masing-masing, hanya bisa geser stage & isi catatan):**
  - `muchtar` / `muchtar123`
  - `iyus` / `iyus123`
  - `wawan` / `wawan123`
  - `ponco` / `ponco123`
  - `ruli` / `ruli123`
- **Monitor TV Bengkel:** Klik tombol **"Buka Mode Monitor TV Bengkel (Read-Only Tanpa Login)"** di halaman login.

### 3. Cara Mengisi Semua 120+ Unit dari Spreadsheet PTM 2026
1. Jalankan script `supabase_setup.sql` di **Supabase -> SQL Editor**.
2. Pastikan di **Vercel -> Settings -> Environment Variables** sudah terisi `SUPABASE_URL` dan `SUPABASE_SERVICE_ROLE_KEY`, lalu lakukan **Redeploy**.
3. Login sebagai `arif` (`ptm2026`) -> buka tab **Import Excel / Sync PTM 2026** -> upload file Excel `.xlsx` / `.csv` dari `PTM 2026` (`DATA DB`), atau pasang file `SyncKeVercel.gs` di Apps Script Spreadsheet Anda untuk sinkronisasi otomatis!
