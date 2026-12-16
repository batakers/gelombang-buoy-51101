# Arah desain dashboard buoy 51101

Dicatat dari pilihan pemilik proyek: referensi Pinterest "data visualization waves and wind" (15 Desember 2026), jawaban atas pertanyaan gaya (peta aliran badai, lanskap gelombang, poster cuaca melingkar), lalu permintaan supaya semua visual lain mengikuti gaya itu.

**Dibaca sebagai:** dashboard cerita data kelautan untuk dosen dan teman sekelas, bergaya peta laut malam dengan garis aliran.
**Dial:** ENERGY 3 / RHYTHM 3 / MOTION 2

## Satu bahasa gambar

Semua visual memakai tanda yang sama, baik yang digambar di canvas, SVG, maupun Plotly:

| Tanda | Arti |
|---|---|
| Garis tipis dengan titik di ujungnya | Satu satuan data: satu hari di poster, satu jam di rincian kejadian, satu kejadian, satu bulan, atau satu kelompok nilai |
| Garis terang yang bercahaya | Ringkasan: rata-rata bulanan, moving average, model |
| Garis bertumpuk | Laut di pembuka dan di permainan tebak, baris bulan di lanskap |
| Titik tanpa garis | Satu jam di awan 3D, satu kelompok jam di grafik angin dan gelombang |
| Garis aliran jingga | Angin, di pembuka dan di peta badai |
| Titik-titik putih di atas garis gelombang | Gelombang 4 m atau lebih |

## Keputusan dan alasannya

| Keputusan | Alasan |
|---|---|
| Satu latar laut malam (`#061a2b`) untuk seluruh halaman | Garis tipis terang butuh dasar gelap agar terbaca, dan visual yang satu bisa langsung dibandingkan dengan yang lain |
| Biru = gelombang, oranye = angin, hijau = periode | Warna menandai variabel, sama dengan notebook, jadi pembaca tidak perlu belajar ulang |
| Garis putih = swell, garis biru = periode di bawah 12 detik | Aturan yang sama di poster, mawar arah, kejadian, dan porsi swell per bulan |
| Makin terang = makin besar nilainya | Berlaku di peta, lanskap, garis di belakang penggeser waktu, titik periode, dan kalender |
| Kuning hanya untuk buoy dan jam atau kejadian yang sedang dilihat | Warna cat buoy asli; satu aksen supaya mata langsung menemukan posisinya |
| Tombol terpilih putih, tindakan utama biru | Kuning tidak dipakai di kendali supaya artinya tidak kabur |
| Sofia Sans Extra Condensed untuk judul, Sofia Sans untuk teks | Huruf sempit tebal meniru tulisan nomor di lambung buoy |
| Tanpa kartu, bayangan, atau ikon | Tiap bagian berisi satu visual besar; jarak antarbagian cukup sebagai pembatas |
| Bola dunia, bukan peta datar | Jalur terpendek gelombang dan jarak badai terbaca benar di permukaan bumi |
| 3D hanya bila sumbu ketiganya berisi data | Laut 3D menambah arah datang gelombang dan angin; awan 3D menambah periode, yang memisahkan swell dari gelombang setempat. Tampilan samping tetap tersedia untuk membaca tingginya |
| Gerakan terus-menerus hanya di ilustrasi laut, aliran peta, dan ayunan pelan awan 3D | Di laut dan peta, geraknya adalah datanya (periode gelombang, kecepatan angin). Di awan 3D, ayunan membuat kedalamannya terbaca dan berhenti begitu pengunjung memutarnya. Ada tombol untuk menghentikan semuanya |

Nilai warna disimpan di dua tempat yang harus sama: `WARNA` di `site/dasar.js` dan `:root` di `site/style.css`.

## Huruf

| Dipakai untuk | Huruf dan ukuran |
|---|---|
| Judul, angka besar | Sofia Sans Extra Condensed, 24 sampai 72 piksel. Yang terbesar selalu judul resmi topik, bukan kalimat temuan |
| Pembuka bagian | Sofia Sans 19 piksel |
| Isi dan tombol | Sofia Sans 17 piksel |
| Keterangan, legenda, label kendali, tabel | Sofia Sans 15 piksel |

Angka selebar sama (tabular) hanya dipakai bila angkanya berubah di tempat atau berjajar ke bawah. Di kalimat dan judul angkanya rapat seperti huruf.

## Komponen

| Komponen | Bentuk | Artinya |
|---|---|---|
| Pilihan (`.gugus`) | Tombol menyatu dalam satu bingkai, yang terpilih putih | Pilih salah satu |
| Tindakan utama (`.utama`) | Biru penuh, paling banyak satu per baris kendali | Hal yang paling layak dicoba di bagian itu |
| Tindakan lain | Bingkai tipis | Lihat laut, unduh, hapus |
| Label kendali (`.ket`) | Teks 15 piksel di kiri kendali | Dipakai bila satu baris berisi lebih dari satu pilihan |
| Bilah menu | Menempel di atas, bagian yang dibaca bergaris bawah | Juga memuat satu-satunya tombol "Hentikan gerakan" |

Urutan tiap bagian selalu sama: judul di kiri dan penjelasan di kanan, kendali, legenda, grafik, lalu artinya. Legenda selalu di atas grafiknya. Di HP, tiap pilihan selebar layar dan label kendalinya sejajar dalam satu kolom.

## Layar sentuh

- Usapan tegak selalu menggulir halaman, dari visual mana pun jari mulai. Hanya titik putih dan buoy di bagian "Tebak" yang menahannya.
- Sekadar menggulir tidak boleh mengubah nilai penggeser, dan seluruh jalur penggeser bisa diseret (`site/sentuh.js`).
- Efek hover hanya untuk tetikus. Di layar sentuh, tombol bereaksi saat ditekan: mengecil sedikit dan menjadi lebih terang.
- Saat HP mendatar, visual yang bisa diputar tidak lebih tinggi dari layar, dan isi halaman tetap di luar lekukan kamera.

## Kecepatan

- Isi awal pembuka ditulis langsung di `index.html`, jadi tulisan dan angkanya tampil sebelum kodenya selesai dimuat. Bila data berubah, isi awal ini ikut diperbarui.
- Bagian di bawah pembuka baru dimuat saat didekati (`site/muat.js`), satu per satu, dan ruangnya sudah dipesan supaya halaman tidak bergeser.
- Laut 3D digambar di web worker. Browser lama menggambarnya di halaman seperti biasa.
- Hitungan yang berat memakai `malas()`: baru dijalankan saat pertama kali diperlukan.

## Gerakan di grafik

Grafik bergerak hanya saat pengunjung menekan sesuatu, dan setiap bingkainya tetap berisi data atau hasil hitungan:

| Grafik | Gerakan | Yang diperlihatkan |
|---|---|---|
| Kejadian gelombang tinggi | Jam demi jam terbuka dari 3 hari sebelum sampai 3 hari sesudah puncak | Gelombang naik sementara anginnya tetap biasa, atau sebaliknya |
| Angin dan gelombang | Titik membesar dan mengecil saat bulan berganti | Awannya rapat menanjak di musim panas, menyebar di musim dingin |
| Moving average | Window bergeser melewati semua ukuran di antaranya | Musim menghilang sedikit demi sedikit |
| Model | Garis melengkung ke model baru, selisihnya ikut berubah panjang | Kesalahan model memendek saat musim dimasukkan |

Tidak dipakai: grafik garis atau batang 3D (bagian yang jauh tampak lebih kecil dan sulit dibaca), dan animasi muncul saat digulir (memperlambat tanpa menambah informasi).

## Batasan

- Angka hanya dari buoy NDBC atau model yang disebut namanya. Nilai model selalu diberi kata "model".
- Referensi dipakai sebagai inspirasi teknik (garis aliran, relief titik dan garis, susunan radial), bukan ditiru tata letaknya.
- Di layar sempit, garis per jam digambar tiap 3 jam supaya tidak menyatu, dan keterangannya menyebutkan itu.
