# Naruto Storm Connections - King of the Hill (KotH) Live Overlay

Sistem Antrean & Overlay Interaktif untuk Live Streaming TikTok / YouTube / Twitch game **Naruto x Boruto Ultimate Ninja Storm Connections**.

---

## 🚀 Cara Menjalankan Server Lokal (Disarankan Saat Live)

1. Cukup klik ganda (double-click) file **`start.bat`**.
2. Jendela server akan mendeteksi IP lokal komputer secara otomatis.
3. Gunakan URL berikut:
   - **🎬 Link Overlay untuk TikTok Live Studio (Browser Source):**  
     `http://localhost:8000/overlay.html`
   - **💻 Link Panel Admin (Buka di PC):**  
     `http://localhost:8000`
   - **🏆 Admin Turnamen:** `http://localhost:8000/tournament.html`
   - **📱 Link Panel Admin (Buka di Browser HP Anda):**  
     `http://192.168.1.11:8000` *(atau IP yang tertera di jendela start.bat, pastikan HP dan PC berada di Wi-Fi yang sama)*

---

## ⚡ Fitur Utama & Aturan Pertandingan

1. **Aturan King of the Hill (KotH)**:
   - Pemain pemenang otomatis menjadi King di slot P1 untuk match berikutnya.
   - P1 vs P2: Admin dapat memilih penantang dari antrean atau menukar posisi slot pemain kapan saja dengan tombol Swap (⇄).

2. **Challenge Win Streak (10 WS = +10× VIP di Mode Aktif)**:
   - Setiap kali pemain mencapai kelipatan 10x Win Streak (10x, 20x, 30x, dst) pada mode yang sedang dimainkan (`SOLO` atau `TIM`), sistem otomatis menambahkan **+10× VIP**.
   - Untuk pemain **FREE** dan **VIP**, +10 match langsung ditambahkan ke sisa match pemain; jika pemain **FREE** kalah setelah menyentuh WS $\ge 10$, tier-nya otomatis berubah menjadi **VIP** membawa perolehan match VIP tersebut.
   - Untuk pemain **SROBOT**, +10× VIP otomatis masuk ke **Tabungan** mode yang sedang dimainkan.
   - Pada Live Overlay akan muncul badge animasi **`+10 VIP`** selama 5 detik.

3. **Status Free Match & Fire Effect**:
   - Pemain pemenang (King) yang memiliki WS $\ge 1$ bermain secara **FREE MATCH** (tiket tidak dipotong lagi di match ke-2 dan seterusnya selama mempertahankan tahta).
   - Saat mencapai WS $\ge 3$, efek api menyala **`🔥 ON FIRE`** pada kartu King.

4. **Kategori Antrean & Mode Tampilan Live**:
   - **SROBOT**: Tier prioritas tertinggi; selalu didahulukan.
   - **VIP**: Prioritas di atas FREE (untuk donasi/gift mawar TikTok / Sociabuzz).
   - **FREE**: Giliran reguler setelah 3 VIP.
   - Antrean VIP dan FREE ditampilkan terpisah dan FIFO di dalam tier masing-masing. VIP lama tetap didahulukan dari FREE yang baru masuk; setelah giliran FREE, rotasi 3:1 berlanjut.
   - **SAVE**: Simpan data pemain yang sedang istirahat atau belum siap tanding.
   - **Toggle Tampilan Live**: Admin dapat memilih menampilkan **Antrean Aktif** atau **Daftar Save** langsung ke layar live stream penonton.

5. **Pencarian Nama / Cek Slot Pemain**:
   - Fitur pencarian instan untuk mengecek status pemain, posisi slot, karakter, dan sisa tiket saat penonton bertanya di live chat.

6. **Refund / Tombol Turunkan (`↩️ Turunkan`)**:
   - Tombol turunkan pemain mengembalikan sisa tiket dan mempertahankan Win Streak (WS) serta karakter pemain ke antrean/saved.

7. **Auto-Scroll Antrean Portrait 9:16**:
   - Desain overlay portrait menyerupai layar HP dengan *smooth auto-scroll* jika jumlah antrean melebihi tinggi layar.

8. **Turnamen 8 Pemain (Halaman Terpisah)**:
   - Admin turnamen berada di `tournament.html`; overlay turnamen khusus berada di `tournament-overlay.html`. Keduanya tidak mengganti atau mengganggu halaman KotH.
   - Sebelum dimulai, overlay menampilkan daftar peserta. Klik **MULAI TURNAMEN & ACAK BAGAN** untuk menampilkan proses undian selama 8 detik, lalu bracket eliminasi tunggal muncul. Setiap pertandingan dimainkan BO1.
   - Slot peserta turnamen terdiri dari **5 VIP + 3 FREE**. Pada mode TIM, komposisi karakter diketik manual tanpa dropdown karakter.
   - Admin memilih pertandingan aktif dan mencatat pemenang untuk memajukan bracket. Juara otomatis masuk ke riwayat, dapat diedit admin, dan daftar juara tampil di bagian bawah overlay dalam setiap fase.
   - Juara menerima **15 VIP untuk SOLO** atau **10 VIP untuk TIM**, otomatis masuk ke Tabungan pada mode tersebut. Admin dapat memilih peserta VIP dari dropdown Tabungan mode turnamen; 1 VIP baru dipotong saat peserta berhasil ditambahkan.
   - Mode turnamen tersedia untuk SOLO/TIM; tombol master dapat menyembunyikan atau menampilkan kembali bracket setelah turnamen dimulai.

---

## 🛠️ Pengaturan di TikTok Live Studio

1. Buka TikTok Live Studio.
2. Klik **Tambah Sumber (Add Source)** $\rightarrow$ **Tautan / Web (Browser Source)**.
3. Masukkan URL: `http://localhost:8000/overlay.html`
4. Atur Resolusi Portrait:
   - **Lebar (Width):** `400`
   - **Tinggi (Height):** `740` (atau `720` - `780`)
5. Simpan dan letakkan overlay di pojok kanan bawah atau area kosong live stream Anda.

### Overlay KotH Landscape (1280×536)

1. Tambahkan browser source baru dengan URL `http://localhost:8000/overlay-landscape.html`.
2. Atur ukuran source ke **1280 × 536**.
3. `NOTE` dan `TOP WS` (beserta badge `MODE`) berada di paling atas, diikuti `ARENA` penuh di bawahnya, dan antrean terbagi 50% kiri (`SROBOT` dan `VIP`) dan 50% kanan (`FREE`).

### Overlay Pengumuman Pendaftaran

1. Tambahkan browser source baru dengan URL: `http://localhost:8000/announcement-overlay.html`.
2. Atur ukuran source ke **400 × 740** seperti overlay KotH (atau sesuaikan antara 720–780 px).
3. Pengumuman berisi cara daftar FREE/VIP/SROBOT, challenge 10 WS = 10× VIP, dan daftar karakter yang scroll berulang otomatis.

### Overlay Pengumuman Pendaftaran (Landscape 1280×536)

1. Tambahkan browser source baru dengan URL: `http://localhost:8000/announcement-overlay-landscape.html`.
2. Atur ukuran source ke **1280 × 536** agar sesuai ukuran optimal overlay.
3. Versi landscape menampilkan cara daftar 3 baris 1 kolom (`FREE`, `VIP`, `SROBOT` dengan tarif otomatis mengikuti mode `SOLO` atau `TIM` yang dipilih di Panel Admin), daftar karakter VIP/SROBOT 1 kolom dengan auto-scroll vertikal (tahan 3 detik di awal, 3 detik di akhir, dan 3 detik setelah kembali ke awal), banner `CHAR DILARANG` tetap di bawah, serta ticker Sociabuzz/Donate selebar overlay di bagian bawah.

### Overlay Turnamen (Lanskap 16:9)

1. Tambahkan browser source baru dengan URL `http://localhost:8000/tournament-overlay.html`.
2. Atur ukuran source ke **1920 × 1080** agar sesuai rasio 16:9.
3. Isi peserta dari `http://localhost:8000/tournament.html`. Overlay menampilkan daftar peserta dan memperlihatkan proses undian ketika admin memulai turnamen.
