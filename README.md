# Sorot — Static Story Viewer

Halaman ini memakai HTML, CSS, dan JavaScript biasa. Seluruh konten yang tampil berasal dari `data/stories.json`. Urutan kategori dan Story di dalam JSON menentukan urutan pemutaran. Konfigurasi saat ini hanya memuat UNPAID ADS dengan KLERO.

## Menambahkan Story

1. Taruh media di `assets/stories/`, dalam subfolder yang sesuai dengan kategori.
2. Buka `data/stories.json`. Setiap objek dalam `categories` memiliki `name` dan array `stories`. Gunakan nama selain `Unpaid Ads` untuk kategori utama.
3. Isi `stories` dengan objek yang memakai jalur relatif pada `src`. Durasi, teks, dan posisi mengikuti tabel di bawah. Gunakan `type` bernilai `image` atau `video`, atau biarkan viewer mengenali ekstensi.
4. Simpan, uji lewat HTTP, lalu deploy ulang. Urutan kategori dan Story mengikuti urutan di JSON.

## Menyisipkan Unpaid Ads

Kategori `UNPAID ADS` memuat semua promosi. Huruf besar dan kecil tidak berpengaruh pada pengenalan nama kategori. Beri setiap promosi `id` berupa teks unik dan tetap, misalnya `"id": "klero"`. Nilai `adId` harus cocok persis dengan `id`. Kolom `url` yang valid menghasilkan tombol **Kunjungi situs**. Tombol membuka tab baru dan menjeda viewer.

Gunakan `adPlacements` di tingkat paling atas, sejajar dengan `defaults` dan `categories`. Untuk menampilkan KLERO sesudah Story utama kedua, ganti isi array kosong dengan konfigurasi berikut.

```json
"adPlacements": [
  { "after": 2, "adId": "klero" }
]
```

Untuk menempatkan beberapa iklan, tambahkan baris sesuai urutan yang diinginkan. Contoh berikut memakai tiga ID yang harus terdaftar lebih dulu di kategori promosi.

```json
"adPlacements": [
  { "after": 2, "adId": "iklan-a" },
  { "after": 4, "adId": "iklan-b" },
  { "after": 5, "adId": "iklan-c" }
]
```

- `after` adalah nomor Story utama mulai dari 1, dihitung lintas kategori. Sisipan tidak ikut dihitung. Jika penempatan berada di batas kategori, iklan diputar sebelum kategori selanjutnya. Setiap iklan mendapat segmen progres sendiri.
- Untuk beberapa iklan pada posisi yang sama, urutannya mengikuti array. Pasangan posisi dan ID yang identik hanya diputar satu kali. ID yang sama pada dua posisi berbeda akan diputar di kedua posisi tersebut.
- ID tidak dikenal, posisi di luar rangkaian, dan angka selain bilangan bulat positif dilewati. Tidak ada pemilihan acak atau batas jumlah dari aplikasi.
- Kosongkan `adPlacements` atau hilangkan field tersebut untuk menonaktifkan sisipan. Saat ada Story utama, kategori promosi dapat dibuka sendiri melalui koleksi dan tidak diputar ulang sebagai kategori tambahan di akhir.
- Konfigurasi bawaan hanya memiliki KLERO di kategori Unpaid Ads. Tanpa Story utama, viewer tetap dapat menayangkan kategori ini secara mandiri. Setelah Story utama ditambahkan, hanya penempatan yang diatur di JSON yang masuk ke rangkaian utama.
- **Mulai dari Awal** memutar ulang rangkaian utama dan seluruh sisipan dari posisi pertama.

Semua media dan thumbnail disimpan di dalam folder `assets/`. Semua jalur media dihitung dari folder `index.html`. Gunakan garis miring biasa, perhatikan huruf besar dan kecil, dan hindari awalan garis miring. File yang hanya ditaruh di folder tidak otomatis muncul. Jika konten hendak ditarik dari publikasi, hapus entri JSON dan file medianya dari hosting.

## Mengatur tampilan dan durasi

| Kolom | Cara pakai |
| --- | --- |
| `src` | Gambar JPG, JPEG, PNG, WEBP atau video MP4, WEBM. Kosongkan atau hilangkan untuk Story teks. |
| `title`, `description`, `caption` | Judul atau nama aplikasi, deskripsi, dan teks kecil di atas judul. |
| `pin` | Gunakan `true` untuk ikon lokasi pada caption. |
| `url` | Alamat HTTP atau HTTPS lengkap untuk tombol kunjungan. Hilangkan jika tidak ada. |
| `duration` | Detik, angka positif. Foto dan teks mengikuti nilai di `defaults` jika dihilangkan. Video mengikuti panjang asli jika dihilangkan. Durasi lebih pendek memotong pemutaran dan durasi lebih panjang mengulang video. |
| `thumbnail` | Gambar opsional untuk video, misalnya `assets/thumbnails/klip.webp`. Field lama `poster` tetap didukung. |
| `position` | `top`, `middle`, atau `bottom`. |
| `align` | `left`, `center`, atau `right`. |
| `background`, `color` | Warna latar dan teks dalam format heksadesimal, misalnya `#262433`. |
| `fit` | `cover` memenuhi bingkai 9:16 atau `contain` menampilkan seluruh media. |
| `shade` | Gunakan `true` untuk gradasi gelap di belakang teks pada media. |

## Kategori dan thumbnail

Tambahkan objek ke `categories` dengan `name` dan daftar `stories`. Kategori kosong tampil nonaktif di koleksi dan dilewati saat pemutaran. Jika `categories` kosong, halaman menampilkan pesan tanpa membuat kategori baru.

Untuk mengganti sampul, tambahkan `thumbnail` sejajar dengan `name` pada kategori. Tanpa sampul yang valid, viewer otomatis memakai gambar Story pertama. Jika yang pertama video, viewer memeriksa `thumbnail` atau `poster` milik video, lalu mengambil frame awal jika diperlukan. Jika sumber tidak tersedia, lingkaran menampilkan inisial kategori. Untuk memperbarui sampul otomatis, pindahkan Story yang diinginkan ke urutan pertama dan hapus `thumbnail` tingkat kategori.

## Pratinjau dan deployment

Untuk pratinjau lokal, jalankan `python -m http.server 8080` dari folder hasil ekstraksi, lalu buka `http://localhost:8080/`. Membuka HTML langsung melalui `file://` bisa memblokir pembacaan JSON.

Untuk Vercel, Netlify atau hosting statis lain, gunakan folder hasil ekstraksi yang berisi `index.html` sebagai root publik. Tidak ada perintah build, dependensi, database, atau variabel lingkungan. Pertahankan struktur folder dan pastikan server menyajikan JSON, CSS, JS, font, gambar dan video sebagai file asli. Jika dipasang di subfolder, gunakan URL folder berakhiran `/` atau buka `index.html` di folder tersebut.

## Kontrol

Ketuk sisi kiri atau kanan untuk berpindah, geser horizontal di layar sentuh, atau gunakan tombol panah. Ketuk tengah untuk jeda dan lanjutkan. Tahan untuk menjeda sementara. Spasi mengubah status pemutaran, M mengatur suara video, dan Esc keluar dari layar penuh atau kembali ke pilihan kategori.

Setelah Story terakhir, pemutaran berhenti. **Mulai dari Awal** mereset progres dan memutar rangkaian dari awal. **Kembali ke Beranda** membuka koleksi tanpa memutar Story.
