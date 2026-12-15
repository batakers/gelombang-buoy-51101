"""Menyiapkan data untuk halaman web (folder site/).

Langkah pembersihannya sama dengan Final_Project_NDBC_51101.ipynb:
kode kosong -> NaN, angin dirata-ratakan per jam, gelombang diambil dari catatan terakhir tiap jam.

Jalankan dari folder proyek:  python buat_data_web.py
Hasil:  site/data.js (dibaca halaman web) dan site/buoy_51101_per_jam.csv (untuk diunduh)
"""
import json
from pathlib import Path

import numpy as np
import pandas as pd

STASIUN, TAHUN = "51101", range(2020, 2025)
KOSONG = {"WDIR": 999, "WSPD": 99, "WVHT": 99, "DPD": 99, "MWD": 999}
SITE = Path("site")

# ---- 1. Baca dan bersihkan ----
mentah = pd.concat([pd.read_csv(f"data/{STASIUN}h{y}.txt.gz", sep=r"\s+", skiprows=[1]) for y in TAHUN])
mentah.index = pd.to_datetime(mentah[["#YY", "MM", "DD", "hh", "mm"]]
                              .set_axis(["year", "month", "day", "hour", "minute"], axis=1))
df = mentah.sort_index()[list(KOSONG)].astype(float)
for kol, kode in KOSONG.items():
    df.loc[df[kol] >= kode, kol] = np.nan

# ---- 2. Samakan menjadi per jam ----
jam_penuh = pd.date_range("2020-01-01", "2024-12-31 23:00", freq="h")
jam = df[["WVHT", "DPD", "MWD"]].resample("h").last().reindex(jam_penuh)
jam["WSPD"] = df["WSPD"].resample("h").mean()
# arah angin pada menit yang sama dengan pengukuran gelombang; jika tidak ada, catatan terakhir jam itu
jam["WDIR"] = df["WDIR"].where(df["WVHT"].notna()).resample("h").last()
jam["WDIR"] = jam["WDIR"].fillna(df["WDIR"].resample("h").last())

# ---- 3. Model tren pada 60 rata-rata bulanan (bagian 5.2 notebook) ----
bulanan = jam["WVHT"].resample("MS").mean()
x = (np.arange(60) + 0.5) / 12


def r2(yhat):
    return float(1 - ((bulanan - yhat) ** 2).sum() / ((bulanan - bulanan.mean()) ** 2).sum())


musiman = np.column_stack([np.ones(60), x, np.cos(2 * np.pi * x), np.sin(2 * np.pi * x)])
koef, *_ = np.linalg.lstsq(musiman, bulanan.values, rcond=None)
p1, p3 = np.polyfit(x, bulanan, 1), np.polyfit(x, bulanan, 3)
model = {
    "linear": {"koef": p1.tolist(), "r2": r2(np.polyval(p1, x))},
    "polinomial": {"koef": p3.tolist(), "r2": r2(np.polyval(p3, x))},
    "musiman": {"koef": koef.tolist(), "r2": r2(musiman @ koef)},
}


# ---- 4. Tulis hasil ----
def bulat(seri, kali):
    """Angka disimpan sebagai bilangan bulat (mis. 8,44 m -> 844) supaya file kecil; kosong -> null."""
    return [None if pd.isna(v) else int(round(v * kali)) for v in seri]


data = {
    "mulai": "2020-01-01T00:00:00Z", "jumlah": len(jam),
    "wvht": bulat(jam["WVHT"], 100), "wspd": bulat(jam["WSPD"], 100), "dpd": bulat(jam["DPD"], 100),
    "mwd": bulat(jam["MWD"], 1), "wdir": bulat(jam["WDIR"], 1), "model": model,
}
SITE.mkdir(exist_ok=True)
(SITE / "data.js").write_text("// Dibuat oleh buat_data_web.py, jangan diedit manual.\nwindow.BUOY = "
                              + json.dumps(data, separators=(",", ":")) + ";\n", encoding="utf-8")

unduh = jam[["WVHT", "WSPD", "DPD", "MWD", "WDIR"]].round(2)
unduh.columns = ["tinggi_gelombang_m", "kecepatan_angin_m_s", "periode_dominan_s", "arah_gelombang_derajat", "arah_angin_derajat"]
unduh.to_csv(SITE / f"buoy_{STASIUN}_per_jam.csv", index_label="waktu_utc", date_format="%Y-%m-%d %H:%M")
print(f"{len(jam):,} jam ditulis |", ", ".join(f"{f.name} {f.stat().st_size / 1e6:.2f} MB" for f in SITE.glob("*.*")))
