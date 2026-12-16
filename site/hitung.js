// Data dan perhitungan. Aturannya sama dengan notebook Final_Project_NDBC_51101.ipynb.
"use strict";

const JAM = 3600e3, HARI = 24 * JAM;
const MULAI = Date.parse(BUOY.mulai), N = BUOY.jumlah;
const BULAN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
const BULAN_PENUH = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];

// Bilangan bulat di data.js dikembalikan ke satuan aslinya
const skala = (arr, kali) => arr.map(v => (v === null ? null : v / kali));
const wvht = skala(BUOY.wvht, 100);   // tinggi gelombang signifikan (m)
const wspd = skala(BUOY.wspd, 100);   // kecepatan angin (m/s)
const dpd = skala(BUOY.dpd, 100);     // periode dominan (detik)
const { mwd, wdir } = BUOY;           // arah datang gelombang dan angin (derajat dari utara)

const saat = i => new Date(MULAI + i * JAM);               // waktu jam ke-i
malas("waktu", () => Array.from({ length: N }, (_, i) => saat(i)));
malas("iso", () => {                                       // "2020-01-01T00:00", disusun per hari karena toISOString 43.848 kali terlalu lambat di HP
  const pukulIso = Array.from({ length: 24 }, (_, j) => `T${String(j).padStart(2, "0")}:00`), hasil = [];
  for (let i = 0; i < N; i += 24) { const h = saat(i).toISOString().slice(0, 10); for (let j = 0; j < 24 && i + j < N; j++) hasil.push(h + pukulIso[j]); }
  return hasil;
});
malas("bulanKe", () => {                                   // 0 = Januari
  const hasil = new Array(N);
  for (let i = 0; i < N; i += 24) hasil.fill(saat(i).getUTCMonth(), i, Math.min(N, i + 24));
  return hasil;
});
const indeksJam = teks => Math.round((Date.parse(teks + "Z") - MULAI) / JAM);

// ---------- Format Indonesia ----------
const FORMAT = [];                                         // dibuat sekali per jumlah desimal; toLocaleString membuatnya lagi di tiap panggilan dan itu lambat di HP
const angka = (v, d = 1) => (FORMAT[d] ??= new Intl.NumberFormat("id-ID", { minimumFractionDigits: d, maximumFractionDigits: d })).format(v);
const tanggal = (t, penuh = false) => `${t.getUTCDate()} ${(penuh ? BULAN_PENUH : BULAN)[t.getUTCMonth()]} ${t.getUTCFullYear()}`;
const pukul = t => String(t.getUTCHours()).padStart(2, "0") + ".00 UTC";

// ---------- Statistik dasar ----------
const rata = arr => {
  let n = 0, s = 0;
  for (const v of arr) if (v !== null) { s += v; n++; }
  return n ? s / n : null;
};
const simpanganBaku = arr => {
  const a = arr.filter(v => v !== null), m = rata(a);
  return Math.sqrt(a.reduce((s, v) => s + (v - m) ** 2, 0) / (a.length - 1));
};
function korelasi(idx) {                                   // Pearson r antara angin dan gelombang
  let n = 0, sx = 0, sy = 0, sxx = 0, syy = 0, sxy = 0;
  for (const i of idx) {
    const x = wspd[i], y = wvht[i];
    n++; sx += x; sy += y; sxx += x * x; syy += y * y; sxy += x * y;
  }
  return (n * sxy - sx * sy) / Math.sqrt((n * sxx - sx * sx) * (n * syy - sy * sy));
}

// Jam yang punya gelombang, angin, dan periode sekaligus
malas("lengkap", () => {
  const hasil = [];
  for (let i = 0; i < N; i++) if (wvht[i] !== null && wspd[i] !== null && dpd[i] !== null) hasil.push(i);
  return hasil;
});

function ringkasBulan(daftarBulan) {
  const idx = daftarBulan ? lengkap.filter(i => daftarBulan.includes(bulanKe[i])) : lengkap;
  return { idx, r: korelasi(idx), swell: 100 * idx.filter(i => dpd[i] >= 12).length / idx.length };
}

// ---------- Rata-rata harian (minimal 18 dari 24 jam terisi) ----------
function harianDari(arr) {
  const hasil = [];
  for (let i = 0; i < N; i += 24) {
    const hari = arr.slice(i, i + 24).filter(v => v !== null);
    hasil.push(hari.length >= 18 ? rata(hari) : null);
  }
  return hasil;
}
malas("harianWvht", () => harianDari(wvht)); malas("harianWspd", () => harianDari(wspd)); malas("harianDpd", () => harianDari(dpd));
malas("tanggalHarian", () => harianWvht.map((_, d) => iso[d * 24].slice(0, 10)));

// Moving average w hari ke belakang: minimal 70% window terisi, w-1 hari pertama dibiarkan kosong
function movingAverage(seri, w) {
  const minimal = Math.ceil(0.7 * w);
  let s = 0, n = 0;
  return seri.map((v, i) => {
    if (v !== null) { s += v; n++; }
    const lama = i >= w ? seri[i - w] : null;
    if (lama !== null) { s -= lama; n--; }
    return i < w - 1 || n < minimal ? null : s / n;
  });
}

// ---------- Rata-rata bulanan dan model tren ----------
malas("bulanan", () => {
  const hasil = [];
  for (let y = 2020; y < 2025; y++) for (let m = 0; m < 12; m++) {
    const a = (Date.UTC(y, m, 1) - MULAI) / JAM, b = (Date.UTC(y, m + 1, 1) - MULAI) / JAM;
    hasil.push({ t: new Date(Date.UTC(y, m, 15)), wvht: rata(wvht.slice(a, b)), wspd: rata(wspd.slice(a, b)) });
  }
  return hasil;
});
const polinom = (koef, x) => koef.reduce((s, k) => s * x + k, 0);
const MODEL = {
  linear: x => polinom(BUOY.model.linear.koef, x),
  polinomial: x => polinom(BUOY.model.polinomial.koef, x),
  musiman: x => {
    const [a, b, c, d] = BUOY.model.musiman.koef;
    return a + b * x + c * Math.cos(2 * Math.PI * x) + d * Math.sin(2 * Math.PI * x);
  },
};

// ---------- Kejadian gelombang >= 4 m; jeda lebih dari 48 jam = kejadian baru ----------
malas("kejadian", () => {
  const hasil = []; let grup = [];
  const tutup = () => {
    if (!grup.length) return;
    const p = grup.reduce((a, b) => (wvht[b] > wvht[a] ? b : a));
    hasil.push({ i: p, tinggi: wvht[p], lama: grup.length, angin12: rata(wspd.slice(Math.max(0, p - 12), p + 1)), periode: dpd[p] });
    grup = [];
  };
  for (let i = 0; i < N; i++) {
    if (wvht[i] === null || wvht[i] < 4) continue;
    if (grup.length && i - grup[grup.length - 1] > 48) tutup();
    grup.push(i);
  }
  tutup();
  return hasil;
});

// ---------- Momen pilihan ----------
const cariEkstrem = (arr, lebih) => arr.reduce((a, v, i) => (v !== null && (a < 0 || lebih(v, arr[a])) ? i : a), -1);
const MOMEN = {
  rekor: cariEkstrem(wvht, (a, b) => a > b),
  douglas: indeksJam("2020-07-27T22:00"),
  angin: cariEkstrem(wspd, (a, b) => a > b),
  tenang: cariEkstrem(wvht, (a, b) => a < b),
};

const ARAH = ["utara", "timur laut", "timur", "tenggara", "selatan", "barat daya", "barat", "barat laut"];
const sektorArah = d => Math.round(d / 45) % 8;          // 0 = utara, lalu searah jarum jam tiap 45 derajat
const namaArah = d => ARAH[sektorArah(d)];

// ---------- Jam yang sedang dilihat, dipakai bersama oleh ilustrasi dan semua grafik ----------
const pendengar = [];
const pilih = {
  i: MOMEN.rekor,
  ubah(i) { this.i = Math.max(0, Math.min(N - 1, i)); pendengar.forEach(f => f(this.i)); },
  saatBerubah(f) { pendengar.push(f); },
};

// ---------- Gerakan: satu tombol untuk semua animasi, dan mati sejak awal bila diminta perangkat ----------
const gerak = {
  jalan: !matchMedia("(prefers-reduced-motion: reduce)").matches,
  pendengar: [],
  saatBerubah(f) { this.pendengar.push(f); },
  atur(jalan) {
    this.jalan = jalan;
    document.querySelectorAll("[data-gerak]").forEach(b => { const kata = jalan ? "Hentikan" : "Jalankan"; b.firstElementChild.textContent = kata; b.setAttribute("aria-label", kata + " gerakan"); });      // di HP hanya kata pertamanya yang tampil
    this.pendengar.forEach(f => f());
  },
};
document.querySelectorAll("[data-gerak]").forEach(b => b.addEventListener("click", () => gerak.atur(!gerak.jalan)));
if (!gerak.jalan) gerak.atur(false);

// ---------- Bantuan tampilan yang dipakai semua bagian ----------
// Garis di belakang kedua penggeser waktu: makin terang, makin tinggi gelombangnya (meter)
const JENJANG_TINGGI = [{ sampai: 2.5, warna: "#2f6cae" }, { sampai: 4, warna: "#6fb0f2" }, { sampai: Infinity, warna: "#f2f9ff" }];
const el = id => document.getElementById(id);
const awalBesar = teks => teks[0].toUpperCase() + teks.slice(1);
const keLaut = () => document.querySelector(".kepala").scrollIntoView();
function svg(jenis, atribut = {}, teks) {
  const e = document.createElementNS("http://www.w3.org/2000/svg", jenis);
  for (const [k, v] of Object.entries(atribut)) e.setAttribute(k, v);
  if (teks !== undefined) e.textContent = teks;
  return e;
}
// Kotak keterangan kecil di dekat kursor atau jari
const petik = {
  tampil(e, baris) {
    const k = el("petik");
    k.replaceChildren(...baris.filter(Boolean).map((t, n) => {
      const p = document.createElement(n ? "span" : "strong");
      p.textContent = t;
      return p;
    }));
    k.hidden = false;
    const { width, height } = k.getBoundingClientRect(), atas = e.clientY - height - 14;
    k.style.left = Math.max(8, Math.min(innerWidth - width - 8, e.clientX + 14)) + "px";
    k.style.top = (atas < 8 ? e.clientY + 22 : atas) + "px";
  },
  tutup() { el("petik").hidden = true; },
};
// Menjalankan f saat kursor meninggalkan elemen. Di layar sentuh, "meninggalkan" terjadi begitu jari diangkat,
// jadi f ditunda sampai ketukan berikutnya atau sampai halaman digulir. Tanpa ini keterangan langsung hilang.
let tertunda = null;
const saatPergi = (elemen, f) => elemen.addEventListener("pointerleave", e => { if (e.pointerType === "touch") tertunda = f; else f(); });
const jalankanTertunda = () => { const f = tertunda; tertunda = null; f?.(); };
addEventListener("pointerdown", jalankanTertunda, true);
addEventListener("scroll", jalankanTertunda, { passive: true });
