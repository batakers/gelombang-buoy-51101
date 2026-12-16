// Dasar yang dipakai halaman dan pekerja laut 3D (laut3d.js).
"use strict";

// Satu palet untuk semua visual: garis terang di atas laut malam. Putih = swell, kuning = buoy dan jam yang sedang dilihat.
const WARNA = {
  malam: "#061a2b", panel: "#123049", garis: "#1c3a51", redup: "#3f6079", tepi: "#6f90a8", tinta: "#f2f7fb", tinta2: "#b9cfdf",
  gelombang: "#519ced", angin: "#e0733a", periode: "#2fa58f", swell: "#ffffff", buoy: "#ffc21a",
};

const jeda = (ms = 0) => new Promise(f => setTimeout(f, ms));
