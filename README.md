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

2. **Bonus Win Streak (WS 5x = +1 Tiket)**:
   - Setiap kali pemain mencapai kelipatan 5x Win Streak (5x, 10x, 15x, dst), sistem otomatis memberikan **+1 Tiket Pertandingan** ke sisa tiket pemain.
   - Pada Live Overlay akan muncul badge animasi **`🎁 +1 TIKET`**.
   - Muncul notifikasi popup perayaan di Panel Admin.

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

### Overlay KotH Landscape (16:9)

1. Tambahkan browser source baru dengan URL `http://localhost:8000/overlay-landscape.html`.
2. Atur ukuran source ke **1920 × 1080** atau ukuran lain dengan rasio **16:9**.
3. Tampilan arena berada di bagian atas. Pada antrean, SROBOT dan VIP ada di kiri, sedangkan FREE di kanan.

### Overlay Pengumuman Pendaftaran

1. Tambahkan browser source baru dengan URL: `http://localhost:8000/announcement-overlay.html`.
2. Atur ukuran source ke **400 × 740** seperti overlay KotH (atau sesuaikan antara 720–780 px).
3. Pengumuman berisi cara daftar FREE/VIP/SROBOT, bonus 5 WS, dan daftar karakter yang scroll berulang otomatis.

### Overlay Pengumuman Pendaftaran (Landscape 16:9)

1. Tambahkan browser source baru dengan URL: `http://localhost:8000/announcement-overlay-landscape.html`.
2. Atur ukuran source ke **1920 × 1080** atau ukuran lain dengan rasio **16:9**.
3. Versi landscape menampilkan cara daftar yang lebih lebar, kartu VIP dan SROBOT pada baris terpisah, serta daftar karakter satu kolom yang scroll vertikal otomatis. Scroll berhenti 3 detik di awal dan di bagian bawah sebelum kembali ke awal; CHAR DILARANG tetap di bagian bawah dan tidak ikut scroll.
4. Kartu FREE menjelaskan batas pendaftaran satu kali hingga antrean FREE kosong. Ticker Sociabuzz/Donate tampil selebar overlay di bagian bawah dan scroll satu arah dalam loop jika teks terlalu panjang, dengan jarak antarulangan yang lebar. Ticker berhenti 3 detik di awal dan ujung, lalu berhenti 3 detik lagi setelah kembali ke awal.

### Overlay Turnamen (Lanskap 16:9)

1. Tambahkan browser source baru dengan URL `http://localhost:8000/tournament-overlay.html`.
2. Atur ukuran source ke **1920 × 1080** agar sesuai rasio 16:9.
3. Isi peserta dari `http://localhost:8000/tournament.html`. Overlay menampilkan daftar peserta dan memperlihatkan proses undian ketika admin memulai turnamen.
