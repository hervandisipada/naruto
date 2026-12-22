# Panduan Menjalankan TikTok Live Listener di Termux (Android)

Panduan ringkas langkah demi langkah untuk menjalankan script listener chat & gift TikTok Live di HP Android agar terhubung otomatis ke antrean web **Naruto Storm Connections KotH**.

---

## 1. Persiapan Awal (Cukup Dilakukan Sekali)

> Gunakan aplikasi **Termux versi F-Droid atau GitHub Releases** (bukan versi Play Store) agar tidak gagal SSL saat `pkg update`.

1. Update paket & install Node.js di Termux:
   ```bash
   termux-change-repo
   pkg update && pkg upgrade -y
   pkg install nodejs-lts -y
   ```
2. Masuk ke folder `tiktok-listener` dan install dependensi:
   ```bash
   cd ~/tiktok-listener
   npm install
   ```

---

## 2. Langkah-Langkah Saat Sudah Mulai Live

### Langkah 1 — Mulai Live TikTok
Mulai Live seperti biasa di akun TikTok **`@herzg1209`**.

### Langkah 2 — Buka Panel Admin Web di Laptop
1. Buka Panel Admin web (lewat `start.bat` $\rightarrow$ `http://localhost:8000`, atau halaman GitHub Pages setelah di-push).
2. Pilih mode yang sesuai: **🎮 SOLO** atau **👥 TIM** *(tarifC PIP/SROBOT di Termux otomatis mengikuti mode ini)*.
3. Pastikan di kartu **Tambah Pemain**:
   - Badge kanan atas tertulis **`MQTT: Terhubung`**.
   - Checkbox **`Auto-Join TikTok Live & SociaBuzz (free / fan / pip / sb)`** dalam keadaan tercentang.
   - Topic cocok dengan room Anda (`hervandisipada`).
4. *(Opsional)* Klik tombol **`Tes MQTT`** untuk memastikan antrean web siap menerima pesan.

### Langkah 3 — Aktifkan Wakelock di Termux (Penting)
1. Buka aplikasi **Termux** di HP Android.
2. Tarik panel notifikasi Android $\rightarrow$ pada notifikasi Termux, ketuk **`Acquire wakelock`** agar Android tidak mematikan proses Node.js saat layar redup/mati.

### Langkah 4 — Jalankan Script Listener di Termux
Copy-paste perintah berikut di Termux:

```bash
cd ~/tiktok-listener
node tiktok-listener.js --user herzg1209 --room hervandisipada
```

Jika berhasil terhubung, akan muncul log seperti ini:
```text
[MQTT] Terhubung!
[TikTok] Terhubung ke @herzg1209 (Room ID: ...)
[INFO] Mode: SOLO (Gift 5C = 1 PIP, 6 PIP = 1 SROBOT/30C) | Cmd: free, fan, pip (alias: vip), sb | Follow=YA, MinLike=1, Cooldown=30s
```

> **Catatan:** Jika dijalankan sesaat sebelum Live dimulai, script akan otomatis mencoba menyambung ulang setiap 12 detik sampai Live terdeteksi aktif.

---

## 3. Opsi Tambahan Saat Menjalankan Script

- **Ubah minimal tap-tap/like untuk `free`** (misal wajib minimal 10 like):
  ```bash
  node tiktok-listener.js --user herzg1209 --room hervandisipada --min-likes 10
  ```
- **Ubah cooldown anti-spam `free`** (misal 45 detik per user):
  ```bash
  node tiktok-listener.js --user herzg1209 --room hervandisipada --cooldown 45
  ```
- **Mode tes di live akun lain tanpa wajib follow host:**
  ```bash
  node tiktok-listener.js --user username_lain --room hervandisipada --require-follow false --min-likes 1
  ```

---

## 4. Ringkasan Aturan & Perintah untuk Penonton

| Perintah / Aksi Penonton | Cara Kerja Otomatis |
|---|---|
| **`free`** atau **`free [char]`** | Masuk antrean **FREE** (1 match). Jika nama sudah ada di antrean/tabungan, `free [char]` juga mengisi/mengganti karakter (tidak berlaku jika sudah di Arena). Wajib **Follow host** + **Tap-Tap/Like** saat daftar baru, boleh ikut ulang **15 menit** setelah kalah dari arena. Karakter terlarang/khusus PIP otomatis jadi `TBA`. |
| **`fan`** | Klaim **1x PIP gratis per hari** khusus anggota **Fan Club** (love oren). Otomatis masuk antrean PIP atau menambah +1 match di antrean/tabungan PIP jika sudah terdaftar; untuk isi/ganti karakter gunakan `pip [char]`. |
| **Kirim GiftC** | **Otomatis masuk antrean PIP** (tanpa perlu komen dulu). **SOLO:** 5C = 1 PIP. **TIM:** 10C = 1 PIP. Jika sudah ada di PIP, jumlah match otomatis bertambah (dilacak lewat `@username`, tampil pakai Nama TikTok). |
| **`pip [char]`** | Mengisi atau mengganti karakter untuk pemain yang sudah berada di antrean/tabungan **PIP** (tidak berlaku jika sudah di Arena; alias lama `vip [char]` tetap diterima). |
| **`sb`** atau **`sb [char]`** | Menukar **6 match PIP $\rightarrow$ 1 match SROBOT** (setara 30C SOLO / 60C TIM) secara otomatis jika match PIP mencukupi, atau mengisi/mengganti karakter jika sudah di antrean/tabungan **SROBOT** (tidak berlaku jika sudah di Arena). |

---

## 5. Cara Menghentikan Script Setelah Live Selesai

Di Termux, tekan tombol **`CTRL`** di keyboard bantu Termux lalu ketik **`c`** (`Ctrl + C`), tunggu sampai proses berhenti.

---

## 6. Troubleshooting Singkat

- **Log `[TOLAK FREE] ... | belum tap-tap/like (0/1)`**: Penonton belum tap-tap layar *setelah* script Termux dijalankan (like sebelum script nyala tidak terbaca oleh TikTok).
- **Log `[TOLAK FREE] ... | belum follow host`**: Penonton belum follow akun `@herzg1209`.
- **Antrean tidak muncul di web**:
  1. Cek apakah nama room di web (`Room: ...`) sama persis dengan `--room hervandisipada` di Termux.
  2. Cek apakah badge di web sudah **`MQTT: Terhubung`** dan klik tombol **`Tes MQTT`**.
  3. Buka **1 tab Panel Admin** saja; untuk OBS / TikTok Live Studio gunakan halaman overlay (`overlay.html` atau `overlay-landscape.html`).
