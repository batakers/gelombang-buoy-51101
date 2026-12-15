# Gelombang dan angin di buoy NDBC 51101, 2020-2024

Dashboard interaktif untuk Final Project Visualisasi Data (CAK4XBB3), Kelompok Laut: Jehezkiel Beny Brian, Shidqi Amarulloh, Bagus Adi Saputra, Muchammad Izza Haikal Rochman, dan Achmad Faiz Siregar.

Datanya adalah tinggi gelombang, kecepatan angin, periode, dan arah per jam dari [stasiun 51101](https://www.ndbc.noaa.gov/station_page.php?station=51101) milik NDBC, NOAA, di barat laut Hawaii.

## Isi

| Berkas | Fungsi |
|---|---|
| `site/index.html`, `site/style.css` | Halaman dan tampilannya |
| `site/hitung.js` | Membaca data dan semua perhitungan |
| `site/laut.js` | Laut di bagian atas (tampilan samping), garis waktu, dan pergantian tampilannya |
| `site/laut3d.js` | Laut 3D yang bisa diputar dan dinaiki dari atas buoy |
| `site/awan.js` | Awan 3D 43.340 jam: angin-tinggi-periode, spiral waktu, dan arah datang |
| `site/tiga.js` | Bantuan WebGL 2 untuk kedua visual 3D, tanpa pustaka tambahan |
| `site/badai.js` | Bola dunia dengan medan gelombang dan garis aliran angin |
| `site/lanskap.js` | Relief 60 bulan yang bisa diputar |
| `site/poster.js` | Poster melingkar harian, termasuk unduhan PNG |
| `site/grafik.js` | Grafik Plotly: lima tahun, angin dan gelombang, gelombang tinggi, tren |
| `site/tebak.js` | Permainan menebak tinggi gelombang |
| `site/arah.js` | Mawar arah gelombang dan angin |
| `site/jelajah.js` | Saring sendiri dan kalender |
| `site/menu.js` | Menandai bagian yang sedang dibaca di bilah menu |
| `site/data.js`, `site/buoy_51101_per_jam.csv` | Data buoy siap pakai, dibuat oleh `buat_data_web.py` |
| `site/data_badai_*.js`, `site/darat.js` | Data peta badai, dibuat oleh `buat_data_badai.py` |

Arah desain dan alasannya dicatat di `DESIGN.md`.

## Menjalankan di komputer

Buka `site/index.html` langsung di browser, atau:

```
python -m http.server 8051 --directory site
```

## Membuat ulang data

1. Unduh `51101h2020.txt.gz` sampai `51101h2024.txt.gz` dari https://www.ndbc.noaa.gov/data/historical/stdmet/ ke folder `data/`.
2. Jalankan `python buat_data_web.py` (membutuhkan pandas dan numpy).
3. Untuk peta badai, jalankan `python buat_data_badai.py` (membutuhkan numpy, scipy, dan numcodecs). Skrip ini mengunduh sekitar 320 MB.

## Sumber data peta badai

Buoy hanya mengukur satu titik, jadi peta memakai model: WaveWatch III global (NOAA/NCEP, lewat ERDDAP PacIOOS) untuk gelombang dan ERA5 (Copernicus Climate Change Service, ECMWF, lewat ARCO-ERA5 di Google Cloud) untuk angin. Garis pantai dari Natural Earth. Angka "di buoy" selalu hasil pengukuran NDBC.

## Deploy

Folder `site/` adalah halaman statis tanpa proses build. Setiap push ke `main` otomatis di-deploy oleh Vercel.

Pustaka pihak ketiga yang disimpan di repo: Plotly.js (lisensi MIT) dan huruf Sofia Sans (lisensi SIL OFL).
