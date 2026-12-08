# Panduan Integrasi SociaBuzz Webhook → Auto VIP Antrean

Panduan ini menghubungkan donasi **SociaBuzz TRIBE** secara otomatis ke antrean **VIP** di Panel Admin (`index.html`) melalui serverless endpoint di Vercel (`api/sociabuzz-webhook.js`) + MQTT.

---

## 1. Aturan Konversi Otomatis

- **Mode SOLO:** `Rp1.000 = 1x VIP` *(donasi `Rp5.000` otomatis masuk **5x VIP**)*
- **Mode TIM:** `Rp2.000 = 1x VIP` *(donasi `Rp10.000` otomatis masuk **5x VIP**)*
- **Sisa Nominal:** Jika ada sisa (misal donasi `Rp3.000` di mode TIM → `1x VIP`, sisa `Rp1.000`), sisa saldo otomatis ditabung per donatur dan digabung di donasi berikutnya.
- **Upgrade SROBOT:** Pemain VIP yang sudah punya minimal **6x VIP** bisa upgrade lewat command `!sb` di chat TikTok Live (jika pesan donasi menyertakan `@username` TikTok-nya) atau manual oleh admin.
- **Pesan Donasi (Opsional):**
  - Jika donatur menulis nama karakter valid (misal `NARUTO` atau `KIBA (KECIL)`), karakter langsung terpasang. Jika hanya ucapan biasa, karakter diset `TBA`.
  - Jika donatur menyertakan `@username` TikTok-nya di pesan (misal `@herzg1209 Naruto`), akunnya otomatis tertaut agar bisa lanjut pakai `!vip [char]` / `!char [char]` / `!sb` di chat TikTok Live.

---

## 2. Deploy Endpoint Webhook ke Vercel (Gratis, URL Permanen)

1. Push perubahan terbaru repo ini ke GitHub (`hervandisipada/naruto`).
2. Buka [vercel.com](https://vercel.com) dan login menggunakan akun **GitHub** Anda.
3. Klik **Add New... → Project** → pilih repository **`hervandisipada/naruto`** → klik **Import**.
4. Sebelum klik **Deploy**, buka bagian **Environment Variables** dan tambahkan:
   - **`SOCIABUZZ_WEBHOOK_TOKEN`** = isi dengan **Webhook Token** dari halaman SociaBuzz Anda (contoh: `sbwhook-...`).
   - **`KOTH_ROOM`** = `hervandisipada` *(harus sama dengan `?room=` di web panel Anda)*.
5. Klik **Deploy** dan tunggu sekitar 30–60 detik sampai selesai.
6. Anda akan mendapatkan domain permanen, misalnya `https://naruto-xxxx.vercel.app`.
   - URL Webhook Anda adalah:
     ```text
     https://naruto-xxxx.vercel.app/api/sociabuzz-webhook
     ```
   - *(Opsional cek cepat: buka URL tersebut di browser; jika muncul JSON `"ok": true`, endpoint sudah aktif.)*

---

## 3. Pasang URL ke Dashboard SociaBuzz

1. Buka **SociaBuzz → TRIBE → Edit & Settings → Integrations → Webhook**.
2. Ubah **Aktifkan Integrasi Webhook** menjadi **On**.
3. Isi **Webhook URL** dengan URL Vercel Anda:
   `https://naruto-xxxx.vercel.app/api/sociabuzz-webhook`
4. Pastikan **Webhook Token** sama persis dengan `SOCIABUZZ_WEBHOOK_TOKEN` yang Anda masukkan di Vercel.
5. Simpan pengaturan, lalu klik tombol **Test Notifikasi**.
6. Periksa kotak **Webhook HTTP Test Response** di SociaBuzz dan pastikan Panel Admin (`index.html`) memiliki badge **`MQTT: Terhubung`** serta checkbox **Auto-Join TikTok Live & SociaBuzz** dalam keadaan tercentang.

> **Keamanan Token:** Jika Anda pernah membagikan screenshot token Webhook sebelumnya, sebaiknya klik buat/ubah **Webhook Token** baru yang lebih rahasia di SociaBuzz, lalu samakan nilainya di Environment Variables Vercel.
