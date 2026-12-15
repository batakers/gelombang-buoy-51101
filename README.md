# Gelombang dan angin di buoy NDBC 51101, 2020-2024

Dashboard interaktif untuk Final Project Visualisasi Data (CAK4XBB3), Kelompok Laut: Jehezkiel Beny Brian, Shidqi Amarulloh, Bagus Adi Saputra, Muchammad Izza Haikal Rochman, dan Achmad Faiz Siregar.

Datanya adalah tinggi gelombang, kecepatan angin, periode, dan arah per jam dari [stasiun 51101](https://www.ndbc.noaa.gov/station_page.php?station=51101) milik NDBC, NOAA, di barat laut Hawaii.

## Isi

| Berkas | Fungsi |
|---|---|
| `site/index.html`, `site/style.css` | Halaman dan tampilannya |
| `site/hitung.js` | Membaca data dan semua perhitungan |
| `site/laut.js` | Ilustrasi laut dan garis waktu di bagian atas |
| `site/grafik.js` | Grafik Plotly: lima tahun, angin dan gelombang, gelombang tinggi, tren |
| `site/tebak.js` | Permainan menebak tinggi gelombang |
| `site/arah.js` | Mawar arah gelombang dan angin |
| `site/jelajah.js` | Saring sendiri dan kalender |
| `site/data.js`, `site/buoy_51101_per_jam.csv` | Data siap pakai, dibuat oleh `buat_data_web.py` |

## Menjalankan di komputer

Buka `site/index.html` langsung di browser, atau:

```
python -m http.server 8051 --directory site
```

## Membuat ulang data

1. Unduh `51101h2020.txt.gz` sampai `51101h2024.txt.gz` dari https://www.ndbc.noaa.gov/data/historical/stdmet/ ke folder `data/`.
2. Jalankan `python buat_data_web.py` (membutuhkan pandas dan numpy).

## Deploy

Folder `site/` adalah halaman statis tanpa proses build. Setiap push ke `main` otomatis di-deploy oleh Vercel.

Pustaka pihak ketiga yang disimpan di repo: Plotly.js (lisensi MIT) dan huruf Sofia Sans (lisensi SIL OFL).
