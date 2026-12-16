# Data gelombang dan angin buoy NDBC 51101, 2020-2024

Repo ini berisi data tinggi gelombang, periode gelombang, kecepatan angin, dan arah datangnya, **per jam selama lima tahun**, dari satu buoy di laut lepas barat laut Hawaii. Data utamanya hasil pengukuran alat, bukan perkiraan model.

Data ini dipakai untuk Final Project Visualisasi Data (CAK4XBB3) berjudul **Dinamika Tinggi Gelombang Signifikan dan Kecepatan Angin di Buoy NDBC 51101, Samudra Pasifik (2020-2024)**, oleh Kelompok Laut: Jehezkiel Beny Brian, Shidqi Amarulloh, Bagus Adi Saputra, Muchammad Izza Haikal Rochman, dan Achmad Faiz Siregar. Visualisasinya bisa dilihat di https://gelombang-buoy-51101.vercel.app.

## Sekilas

| | |
|---|---|
| **Sumber** | Standard Meteorological Data, National Data Buoy Center (NDBC), NOAA |
| **Stasiun** | [51101](https://www.ndbc.noaa.gov/station_page.php?station=51101), sekitar 186 mil laut di barat laut Pulau Kauai, Hawaii |
| **Koordinat** | 24,340° LU, 162,073° BB; kedalaman laut 4.847 m |
| **Periode** | 1 Januari 2020 pukul 00.00 sampai 31 Desember 2024 pukul 23.00 (UTC) |
| **Jumlah** | 43.848 baris, satu baris untuk tiap jam |
| **Kelengkapan** | 98,8% jam punya data gelombang dan angin sekaligus |
| **File data** | [`site/buoy_51101_per_jam.csv`](site/buoy_51101_per_jam.csv) |

## Isi data

Contoh empat baris, di sekitar gelombang tertinggi dalam lima tahun:

| waktu_utc | tinggi_gelombang_m | kecepatan_angin_m_s | periode_dominan_s | arah_gelombang_derajat | arah_angin_derajat |
|---|---:|---:|---:|---:|---:|
| 2023-01-22 09:00 | 6.96 | 7.32 | 16.0 | 296 | 56 |
| 2023-01-22 10:00 | 7.8 | 7.4 | 17.39 | 293 | 57 |
| 2023-01-22 11:00 | 8.44 | 7.27 | 19.05 | 302 | 59 |
| 2023-01-22 12:00 | 8.19 | 7.23 | 17.39 | 293 | 57 |

Arti tiap kolom:

| Kolom | Nama asli | Arti | Satuan | Terendah | Rata-rata | Tertinggi | Terisi |
|---|---|---|---|---:|---:|---:|---:|
| `waktu_utc` | | Awal jam pengukuran, waktu UTC | | | | | 100% |
| `tinggi_gelombang_m` | `WVHT` | Tinggi gelombang signifikan | meter | 0,80 | 2,28 | 8,44 | 98,8% |
| `kecepatan_angin_m_s` | `WSPD` | Kecepatan angin, diukur 3,8 m di atas permukaan laut | m/s | 0,00 | 6,61 | 19,83 | 99,5% |
| `periode_dominan_s` | `DPD` | Selang waktu antarpuncak pada gelombang yang energinya paling besar | detik | 4,55 | 10,63 | 23,53 | 98,8% |
| `arah_gelombang_derajat` | `MWD` | Arah **datang** gelombang dominan | derajat dari utara | 0 | | 359 | 98,8% |
| `arah_angin_derajat` | `WDIR` | Arah **datang** angin | derajat dari utara | 1 | | 360 | 99,5% |

Sel yang kosong berarti buoy tidak mengirim data pada jam itu. Arah tidak diberi rata-rata karena hasilnya menyesatkan: rata-rata dari 350° dan 10° adalah 180° (selatan), padahal keduanya hampir utara.

## Cara membacanya

- **Tinggi gelombang signifikan** adalah rata-rata sepertiga gelombang tertinggi selama 20 menit pengukuran. Gelombang tunggal bisa lebih tinggi dari angka ini.
- **Periode dominan** memberi petunjuk asal gelombang. Periode pendek biasanya dibentuk angin setempat. Periode panjang menandakan *swell*, yaitu gelombang kiriman dari badai yang jauh. Proyek ini memakai batas 12 detik.
- **Arah** dihitung searah jarum jam: 0° utara, 90° timur, 180° selatan, 270° barat. Nilai 302° berarti gelombang datang dari barat laut.

## Dari data mentah ke data per jam

Data mentah NDBC berisi 261.366 baris dan 18 kolom. Ada tiga hal yang dirapikan:

1. **Kode kosong dihapus.** NDBC menulis data yang hilang sebagai 99, 999, atau 9999. Kalau dibiarkan, `99.00` terbaca sebagai gelombang setinggi 99 meter.
2. **Langkah waktu disamakan.** Angin dicatat tiap 10 menit, sedangkan gelombang sekitar sekali per jam. Kecepatan angin per jam adalah rata-rata catatan di jam itu. Nilai gelombang per jam adalah catatan terakhir di jam itu, umumnya menit ke-40.
3. **Data hilang dibiarkan kosong.** Tidak ada nilai yang ditebak atau diisi.

Kolom lain di data mentah (embusan angin, periode rata-rata, tekanan, suhu udara, suhu air, titik embun, jarak pandang, dan pasang surut) tidak dipakai. Dua yang terakhir memang kosong seluruhnya.

Kelengkapan per tahun:

| Tahun | Tinggi gelombang | Kecepatan angin |
|---|---:|---:|
| 2020 | 97,9% | 99,4% |
| 2021 | 97,7% | 98,1% |
| 2022 | 98,8% | 99,9% |
| 2023 | 99,9% | 100,0% |
| 2024 | 100,0% | 100,0% |

Jeda terpanjang data gelombang adalah 9 sampai 15 Maret 2021.

## Yang terlihat dari data

- **Gelombang punya musim yang jelas.** Rata-rata Januari 3,18 m, hampir dua kali Juni (1,66 m).
- **Gelombang tinggi umumnya kiriman dari jauh.** Dari 1.921 jam dengan gelombang 4 m atau lebih, 1.406 jam (73%) berupa swell.
- **Angin setempat hanya menjelaskan sebagian.** Korelasi kecepatan angin dan tinggi gelombang 0,43. Bila dipisah, 0,63 untuk periode di bawah 12 detik dan 0,37 untuk swell.
- **Gelombang tertinggi, 8,44 m pada 22 Januari 2023,** terjadi saat angin di buoy hanya 7,3 m/s.

## Data pendukung untuk peta badai

Buoy hanya mengukur satu titik. Untuk memperlihatkan badai yang jauh dari buoy, dua kejadian (18-23 Januari dan 12-17 Februari 2023) dilengkapi data **model**, tiap 6 jam, untuk wilayah Pasifik Utara:

| Data | Isi | Sumber |
|---|---|---|
| WaveWatch III | Tinggi dan arah gelombang, tiap 1° | PacIOOS, University of Hawaii |
| ERA5 | Angin 10 m di atas permukaan, tiap 2° | ECMWF dan Copernicus, lewat ARCO-ERA5 |
| Natural Earth | Garis pantai | naturalearthdata.com |

Model ini meremehkan puncak Januari: 5,9 m di titik buoy, padahal buoy mengukur 8,44 m. Karena itu angka di peta sebaiknya dibaca sebagai perkiraan.

## Keterbatasan

- Data mewakili satu titik laut, bukan seluruh Pasifik.
- Lima tahun terlalu pendek untuk menyimpulkan perubahan iklim.
- Batas 12 detik untuk swell adalah aturan praktis. Dengan batas 10 detik, porsi 73% di atas menjadi 96%; dengan batas 14 detik menjadi 43%.

## Mengambil data dari sumbernya

Data mentah tidak disimpan di repo ini. Unduh `51101h2020.txt.gz` sampai `51101h2024.txt.gz` dari https://www.ndbc.noaa.gov/data/historical/stdmet/ ke folder `data/`, lalu jalankan `python buat_data_web.py` untuk menghasilkan CSV yang sama. Data peta badai dibuat dengan `python buat_data_badai.py`.

---

Visualisasi memakai Plotly.js (lisensi MIT) dan huruf Sofia Sans (lisensi SIL OFL).
