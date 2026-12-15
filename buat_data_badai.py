"""Menyiapkan data peta badai untuk halaman web (folder site/).

Buoy 51101 hanya mengukur satu titik. Untuk melihat badai yang mengirim gelombangnya, peta memakai dua model:
  - gelombang: WaveWatch III global (NOAA/NCEP), lewat ERDDAP PacIOOS
  - angin    : ERA5 (Copernicus/ECMWF), lewat salinan publik ARCO-ERA5 di Google Cloud
Garis pantai: Natural Earth 1:50m (domain publik).
Membutuhkan numpy, scipy, dan numcodecs. Unduhan pertama sekitar 320 MB, hanya wilayah peta yang disimpan.

Data angin GFS di ERDDAP yang sama sempat dicoba dan ditolak: di titik buoy korelasinya dengan angin terukur
hanya 0,12 (Januari 2023) dan -0,22 (Februari 2023), sedangkan ERA5 0,86 dan 0,92.

Jalankan dari folder proyek:  python buat_data_badai.py
Unduhan mentah disimpan di data/badai/ dan dipakai ulang bila skrip dijalankan lagi.
"""
import base64
import io
import json
import struct
import time
import urllib.parse
import urllib.request
import zipfile
from concurrent.futures import ThreadPoolExecutor
from datetime import date, datetime, timedelta
from pathlib import Path

import numcodecs
import numpy as np
from scipy.io import netcdf_file

MENTAH, SITE = Path("data/badai"), Path("site")
MENTAH.mkdir(parents=True, exist_ok=True)

KEJADIAN = {"jan": ("2023-01-18", "2023-01-23"), "feb": ("2023-02-12", "2023-02-17")}   # 00.00 s.d. 18.00 UTC, tiap 6 jam
LAT_G, LON_G = np.arange(0, 66, 1.0), np.arange(120, 251, 1.0)        # gelombang, tiap 1 derajat
LAT_A, LON_A = np.arange(0, 67, 2.0), np.arange(120, 251, 2.0)        # angin, tiap 2 derajat


def unduh(url, coba=5):
    for k in range(coba):
        try:
            return urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"}), timeout=280).read()
        except Exception as e:                                         # batas pemakaian per menit: tunggu lalu ulang
            print("  ulang", k + 1, e)
            time.sleep(20 * (k + 1))
    raise SystemExit("gagal mengunduh " + url[:120])


def gelombang(nama, a, b):
    f = MENTAH / f"ww3_{nama}.nc"
    if not f.exists():
        irisan = f"[({a}T00:00:00Z):6:({b}T18:00:00Z)][(0.0)][(0.0):2:(65.0)][(120.0):2:(250.0)]"
        q = urllib.parse.quote(",".join(v + irisan for v in ("Thgt", "Tdir")), safe=",:=")
        f.write_bytes(unduh("https://pae-paha.pacioos.hawaii.edu/erddap/griddap/ww3_global.nc?" + q))
    nc = netcdf_file(str(f), mmap=False)
    assert np.allclose(nc.variables["latitude"][:], LAT_G) and np.allclose(nc.variables["longitude"][:], LON_G)
    tinggi, arah = (nc.variables[v][:, 0].astype(float) for v in ("Thgt", "Tdir"))
    tinggi[~(np.abs(tinggi) < 50)] = np.nan                           # daratan
    return nc.variables["time"][:].astype(np.int64), tinggi, arah


def angin(nama, a, b):
    """Angin 10 m ERA5 (komponen ke timur dan ke utara). Tiap berkas di sumbernya berisi satu jam untuk seluruh dunia, 0,25 derajat."""
    f = MENTAH / f"era5_{nama}.npz"
    if not f.exists():
        sumber = "https://storage.googleapis.com/gcp-public-data-arco-era5/ar/full_37-1h-0p25deg-chunk-1.zarr-v3/"
        jam = [int((datetime.fromisoformat(a) + timedelta(hours=h) - datetime(1900, 1, 1)).total_seconds() // 3600)
               for h in range(0, 24 * (date.fromisoformat(b) - date.fromisoformat(a)).days + 24, 6)]
        baris, kolom = np.round((90 - LAT_A) * 4).astype(int), np.round(LON_A * 4).astype(int)

        def satu(tugas):
            var, j = tugas
            penuh = np.frombuffer(numcodecs.Blosc().decode(unduh(f"{sumber}{var}/{j}.0.0")), "<f4").reshape(721, 1440)
            # rata-rata 1 derajat di sekitar titik, supaya badai kecil tidak terlewat di antara titik grid
            return np.mean([penuh[np.ix_(np.clip(baris + p, 0, 720), kolom + q)] for p in (-2, 0, 2) for q in (-2, 0, 2)], axis=0)

        with ThreadPoolExecutor(10) as ex:
            u, v = (np.array(list(ex.map(satu, [(var, j) for j in jam]))) for var in ("10m_u_component_of_wind", "10m_v_component_of_wind"))
        np.savez_compressed(f, u=u, v=v)
    isi = np.load(f)
    return isi["u"], isi["v"]


def kode(a):
    return base64.b64encode(a.tobytes()).decode()


def tulis_kejadian(nama, a, b):
    waktu, tinggi, arah = gelombang(nama, a, b)
    u, v = angin(nama, a, b)
    assert len(waktu) == len(u) and np.isfinite(u).all()
    data = {
        "mulai": int(waktu[0]), "langkahJam": 6, "jumlah": len(waktu),
        "gelombang": {"lat": [0, 1, len(LAT_G)], "lon": [120, 1, len(LON_G)]},
        "angin": {"lat": [0, 2, len(LAT_A)], "lon": [120, 2, len(LON_A)]},
        # tinggi: bilangan x 1/12 m, 255 = daratan; arah datang: x 360/256 derajat; u dan v: x 1/3 m/s
        "tinggi": kode(np.where(np.isfinite(tinggi), np.clip(np.round(np.nan_to_num(tinggi) * 12), 0, 254), 255).astype(np.uint8)),
        "arah": kode((np.round(np.nan_to_num(arah) / 360 * 256) % 256).astype(np.uint8)),
        "u": kode(np.clip(np.round(u * 3), -127, 127).astype(np.int8)), "v": kode(np.clip(np.round(v * 3), -127, 127).astype(np.int8)),
    }
    f = SITE / f"data_badai_{nama}.js"
    f.write_text(f"// Dibuat oleh buat_data_badai.py, jangan diedit manual.\n(window.BADAI ??= {{}}).{nama} = " + json.dumps(data, separators=(",", ":")) + ";\n", encoding="utf-8")
    print(f.name, f"{f.stat().st_size / 1e3:.0f} KB, {len(waktu)} langkah waktu")


def sederhanakan(p, batas):
    """Douglas-Peucker: buang titik yang menyimpang kurang dari batas (derajat)."""
    if len(p) < 3:
        return p
    d = p[-1] - p[0]
    r = p - p[0]
    panjang = np.hypot(*d)
    jauh = np.abs(d[0] * r[:, 1] - d[1] * r[:, 0]) / panjang if panjang > 1e-9 else np.hypot(r[:, 0], r[:, 1])
    i = int(jauh.argmax())
    if jauh[i] < batas:
        return p[[0, -1]]
    return np.vstack([sederhanakan(p[:i + 1], batas)[:-1], sederhanakan(p[i:], batas)])


def tulis_darat():
    f = MENTAH / "ne_50m_land.zip"
    if not f.exists():
        f.write_bytes(unduh("https://naciscdn.org/naturalearth/50m/physical/ne_50m_land.zip"))
    isi = zipfile.ZipFile(io.BytesIO(f.read_bytes())).read("ne_50m_land.shp")
    cincin, i = [], 100                                               # kepala berkas shapefile 100 byte
    while i < len(isi):
        panjang = struct.unpack(">i", isi[i + 4:i + 8])[0] * 2
        r = isi[i + 8:i + 8 + panjang]
        i += 8 + panjang
        n_bagian, n_titik = struct.unpack("<2i", r[36:44])
        awal = [*struct.unpack(f"<{n_bagian}i", r[44:44 + 4 * n_bagian]), n_titik]
        titik = np.frombuffer(r[44 + 4 * n_bagian:], "<f8", n_titik * 2).reshape(-1, 2)
        cincin += [titik[p:q] for p, q in zip(awal, awal[1:])]
    hasil = []
    for p in cincin:
        p = p.copy()
        if not ((p[:, 1] > -25) & (p[:, 1] < 85) & ((p[:, 0] > 85) | (p[:, 0] < -80))).any():
            continue                                                  # jauh dari Pasifik Utara, tidak pernah terlihat
        ukuran = np.ptp(p, axis=0).max()
        hawaii = ((p[:, 0] > -161) & (p[:, 0] < -154) & (p[:, 1] > 18) & (p[:, 1] < 23)).all()
        if ukuran < .6 and not hawaii:
            continue
        s = sederhanakan(p, .02 if hawaii else .18)
        if len(s) >= 4:
            hasil.append([round(float(x), 2 if hawaii else 1) for x in s.ravel()])
    f = SITE / "darat.js"
    f.write_text("// Garis pantai Natural Earth 1:50m, disederhanakan oleh buat_data_badai.py. Urutan: bujur, lintang, ...\nwindow.DARAT = "
                 + json.dumps(hasil, separators=(",", ":")) + ";\n", encoding="utf-8")
    print(f.name, f"{f.stat().st_size / 1e3:.0f} KB, {len(hasil)} daratan")


if __name__ == "__main__":
    tulis_darat()
    for nama, (a, b) in KEJADIAN.items():
        tulis_kejadian(nama, a, b)
