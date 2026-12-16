// Memuat halaman bertahap: pembuka lebih dulu, bagian lain baru dimuat saat pengunjung mendekatinya.
// Tanpa ini, HP harus mengunduh dan menghitung semua grafik sebelum bisa dipakai.
"use strict";

// Nilai yang berat dihitung saat pertama kali dipakai, lalu disimpan. Pemakaiannya sama seperti variabel biasa
function malas(nama, hitung) {
  Object.defineProperty(globalThis, nama, {
    configurable: true,
    get() { const v = hitung(); Object.defineProperty(globalThis, nama, { value: v, configurable: true, writable: true }); return v; },
  });
}

const berkas = {};
const muatBerkas = src => (berkas[src] ??= new Promise((ya, gagal) => {
  const s = document.createElement("script");
  s.src = src; s.onload = ya; s.onerror = () => { delete berkas[src]; s.remove(); gagal(new Error("Gagal memuat " + src)); };
  document.head.append(s);
}));

// ---------- Pekerjaan yang menunggu elemennya didekati ----------
const menunggu = new Map();                                                // elemen -> daftar pekerjaan
let pengamat = null, siap = [], sibuk = null, jarakAmat = "0px";
function amati() {
  pengamat?.disconnect();
  pengamat = new IntersectionObserver(daftar => daftar.forEach(e => { if (e.isIntersecting) giliran(e.target); }), { rootMargin: jarakAmat });
  for (const e of menunggu.keys()) pengamat.observe(e);
}
function saatDekat(elemen, kerjakan) {
  if (menunggu.has(elemen)) menunggu.get(elemen).push(kerjakan); else menunggu.set(elemen, [kerjakan]);
  pengamat?.observe(elemen);
}
function giliran(elemen) {
  const daftar = menunggu.get(elemen); if (!daftar) return;
  menunggu.delete(elemen); pengamat.unobserve(elemen);
  siap.push(...daftar.map(f => ({ elemen, f }))); sibuk ??= jalankan();
}
const jauhDariLayar = e => { const r = e.getBoundingClientRect(); return Math.max(0, r.top - innerHeight, -r.bottom); };
async function jalankan() {
  while (siap.length) {
    // Satu per satu, yang paling dekat dengan layar didahulukan; di sela-selanya halaman tetap bisa digulir
    const jarak = siap.map(p => jauhDariLayar(p.elemen)), [p] = siap.splice(jarak.indexOf(Math.min(...jarak)), 1);
    p.elemen.removeAttribute("data-gagal");
    try { await p.f(); } catch (galat) {
      console.error(galat); p.elemen.setAttribute("data-gagal", "");
      setTimeout(() => saatDekat(p.elemen, p.f), 5000);                    // dicoba lagi, misalnya sesudah internetnya tersambung
    }
    await jeda();
  }
  sibuk = null;
}
// Memuat semuanya sekarang juga, tanpa menunggu digulir
async function muatSemua() {
  while (menunggu.size || sibuk) { [...menunggu.keys()].forEach(giliran); await sibuk; }
}

// ---------- Tata letak yang dicicil ----------
// Di style.css, bagian di luar layar belum ditata sehingga pembuka tampil lebih cepat. Sesudah itu tiap bagian ditata satu per satu.
// Bila pengunjung langsung melompat ke suatu bagian, semuanya ditata saat itu juga supaya letaknya tepat
const belumDitata = [...document.querySelectorAll("main > section")];
const tata = (banyak = belumDitata.length) => belumDitata.splice(0, banyak).forEach(b => { b.style.contentVisibility = "visible"; });
const nanti = f => (typeof requestIdleCallback === "undefined" ? setTimeout(f, 60) : requestIdleCallback(f, { timeout: 500 }));
const cicil = () => { tata(1); if (belumDitata.length) nanti(cicil); };
if (location.hash || performance.getEntriesByType("navigation")[0]?.type !== "navigate") tata(); else addEventListener("load", () => nanti(cicil));
document.querySelector(".menu").addEventListener("click", () => tata(), true);

// ---------- Berkas tiap bagian ----------
const PLOTLY = "vendor/plotly-cartesian.min.js";
const BAGIAN = [
  ["#badai", "badai.js"], [".lanskap", "lanskap.js"], ["#g-waktu", PLOTLY, "grafik.js"], ["#tebak", "tebak.js"], ["#angin", PLOTLY, "grafik.js"], ["#awan", "awan.js"],
  ["#arah", "arah.js"], ["#hari", "poster.js"], ["#ekstrem", PLOTLY, "grafik.js"], ["#tren", PLOTLY, "grafik.js"], ["#jelajah", "jelajah.js"],
];
addEventListener("DOMContentLoaded", () => {
  for (const [letak, ...daftar] of BAGIAN) saatDekat(document.querySelector(letak), async () => { for (const b of daftar) await muatBerkas(b); });
  amati();
  // Begitu halaman mulai digulir, bagian berikutnya disiapkan dari jauh supaya sudah jadi saat sampai di sana
  addEventListener("scroll", () => {
    jarakAmat = "150% 0px"; amati();
    for (const b of new Set(BAGIAN.flatMap(([, ...daftar]) => daftar))) if (!berkas[b]) fetch(b, { priority: "low" }).catch(() => {});
  }, { once: true, passive: true });
});
