// Lanskap 5 tahun: 60 bulan dijajarkan ke belakang, tiap garis adalah satu bulan data per 4 jam.
"use strict";

(() => {
  const kanvas = el("lanskap"), g = kanvas.getContext("2d");
  const BARIS = 60, KOLOM = 186, JAM_KOLOM = 4;                          // 31 hari x 24 jam / 4 jam
  const MAKS = { gelombang: 8.6, angin: 20 }, DASAR = "#061a2b";
  const awalBulan = Array.from({ length: BARIS + 1 }, (_, b) => (Date.UTC(2020, b, 1) - MULAI) / JAM);

  // Rata-rata tiap 4 jam, dibagi nilai maksimum supaya gelombang dan angin memakai ruang yang sama
  const padatkan = (arr, maks) => Array.from({ length: BARIS }, (_, b) => Array.from({ length: KOLOM }, (_, k) => {
    const a = awalBulan[b] + k * JAM_KOLOM;
    if (a >= awalBulan[b + 1]) return null;
    const v = rata(arr.slice(a, a + JAM_KOLOM));
    return v === null ? null : v / maks;
  }));
  const DATA = { gelombang: padatkan(wvht, MAKS.gelombang), angin: padatkan(wspd, MAKS.angin) };

  const ramp = daftar => Array.from({ length: 10 }, (_, k) => {
    const p = k / 9 * (daftar.length - 1), i = Math.min(daftar.length - 2, Math.floor(p)), f = p - i;
    return daftar[i].map((v, c) => v + (daftar[i + 1][c] - v) * f);
  });
  const WARNA_BIRU = ramp([[36, 86, 140], [52, 130, 214], [120, 184, 243], [222, 239, 252], [255, 255, 255]]);
  const WARNA_JINGGA = ramp([[110, 58, 34], [196, 92, 40], [244, 138, 82], [252, 205, 176], [255, 246, 240]]);

  // ---------- Kamera ----------
  const PANDANG = { miring: { putar: -20, tunduk: 32 }, samping: { putar: 0, tunduk: 12 }, atas: { putar: 0, tunduk: 80 } };
  const k = { ...PANDANG.miring, campur: 0, tinggi: 1 };                 // campur: 0 = gelombang, 1 = angin
  let L = 0, T = 0, proyeksi = null, sorot = null;
  function siapkanKamera() {
    const a = k.putar * Math.PI / 180, p = k.tunduk * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a), cp = Math.cos(p), sp = Math.sin(p);
    const dasar = (x, y, z) => {
      const x1 = x * ca + z * sa, z1 = -x * sa + z * ca, m = 5.2 / (5.2 - z1 * cp - y * sp);
      return [x1 * m, (z1 * sp - y * cp) * m];
    };
    // Skala dan letak dihitung dari kedelapan sudut relief, jadi selalu pas di kanvas dari sudut mana pun
    const sudut = [-X2, X2].flatMap(x => [-Z2, Z2].flatMap(z => [0, TEGAK].map(y => dasar(x, y, z)))), xs = sudut.map(s => s[0]), ys = sudut.map(s => s[1]);
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)], kiri = L < 700 ? 44 : 64, bawah = 40;
    const S = Math.min((L - kiri - 24) / (x1 - x0), (T - bawah - 12) / (y1 - y0)), cx = kiri + (L - kiri - 24 - (x0 + x1) * S) / 2, cy = 12 + (T - bawah - 12 - (y0 + y1) * S) / 2;
    proyeksi = (x, y, z) => { const [u, v] = dasar(x, y, z); return [cx + u * S, cy + v * S]; };
  }
  let X2 = 1.5, Z2 = .82;                                                // setengah lebar dan setengah kedalaman; lebih sempit di HP
  const TEGAK = .62;                                                     // tinggi relief untuk nilai maksimum
  const posX = kolom => (kolom / (KOLOM - 1) * 2 - 1) * X2, posZ = b => (b / (BARIS - 1) * 2 - 1) * Z2;

  function nilai(b, kol) {
    const p = DATA.gelombang[b][kol], q = DATA.angin[b][kol];
    if (k.campur === 0) return p; if (k.campur === 1) return q;
    return p === null || q === null ? null : p + (q - p) * k.campur;
  }

  // ---------- Gambar ----------
  let titikLayar = [];
  function gambar() {
    if (!L) return;
    siapkanKamera();
    g.clearRect(0, 0, L, T); titikLayar = new Array(BARIS);
    const warna = WARNA_BIRU.map((w, n) => `rgb(${w.map((v, c) => Math.round(v + (WARNA_JINGGA[n][c] - v) * k.campur)).join()})`);
    const tebal = L < 700 ? 1 : 1.35;
    for (let b = 0; b < BARIS; b++) {                                    // dari bulan terjauh (Januari 2020) ke terdekat
      const z = posZ(b), t = new Array(KOLOM), alas = [];
      for (let c = 0; c < KOLOM; c++) { const v = nilai(b, c); t[c] = v === null ? null : [...proyeksi(posX(c), v * TEGAK * k.tinggi, z), v]; }
      titikLayar[b] = t;
      // bidang gelap di bawah garis menutupi baris di belakangnya, sehingga terlihat seperti relief
      g.fillStyle = DASAR; g.beginPath(); let mulai = -1;
      for (let c = 0; c <= KOLOM; c++) {
        if (c < KOLOM && t[c]) { if (mulai < 0) { mulai = c; const [x, y] = proyeksi(posX(c), 0, z); g.moveTo(x, y + 1.5); } g.lineTo(t[c][0], t[c][1]); }
        else if (mulai >= 0) { const [x, y] = proyeksi(posX(c - 1), 0, z); g.lineTo(x, y + 1.5); g.closePath(); mulai = -1; }
      }
      g.fill();
      const jalan = warna.map(() => new Path2D());
      for (let c = 1; c < KOLOM; c++) if (t[c] && t[c - 1]) {
        const j = jalan[Math.min(9, Math.floor((t[c][2] + t[c - 1][2]) / 2 * 12))];
        j.moveTo(t[c - 1][0], t[c - 1][1]); j.lineTo(t[c][0], t[c][1]);
        if (k.campur < .5 && t[c][2] * MAKS.gelombang >= 4) alas.push(t[c]);
      }
      g.lineCap = "round"; g.lineWidth = tebal;
      jalan.forEach((j, n) => { g.strokeStyle = warna[n]; g.stroke(j); });
      if (alas.length) { g.fillStyle = `rgba(255,255,255,${1 - k.campur * 2})`; for (const [x, y] of alas) { g.beginPath(); g.arc(x, y, tebal * 1.25, 0, 7); g.fill(); } }
    }
    gambarLabel();
    if (sorot) {
      g.strokeStyle = "#fff"; g.lineWidth = 2.6; g.beginPath(); let pena = false;
      for (const t of titikLayar[sorot.b]) { if (!t) { pena = false; continue; } if (pena) g.lineTo(t[0], t[1]); else g.moveTo(t[0], t[1]); pena = true; }
      g.stroke();
    }
    const b = awalBulan.findLastIndex(a => a <= pilih.i), p = titikLayar[b]?.[Math.floor((pilih.i - awalBulan[b]) / JAM_KOLOM)];
    if (p) { g.fillStyle = WARNA.buoy; g.strokeStyle = WARNA.malam; g.lineWidth = 2; g.beginPath(); g.arc(p[0], p[1], 7, 0, 7); g.fill(); g.stroke(); }
  }
  function gambarLabel() {
    g.fillStyle = "#c4d8e7"; g.font = `${L < 700 ? 14 : 16}px "Sofia Sans", sans-serif`; g.textBaseline = "middle"; g.textAlign = "right";
    g.strokeStyle = DASAR; g.lineWidth = 7; g.lineJoin = "round";
    for (let y = 0; y < 5; y++) { const [x, sy] = proyeksi(posX(0) - .05, .07, posZ(y * 12)); g.strokeText(2020 + y, x, sy); g.fillText(2020 + y, x, sy); }
    g.textAlign = "center"; g.textBaseline = "top";
    for (const h of [1, 10, 20, 31]) { const [x, y] = proyeksi(posX((h - .5) * 6), 0, posZ(BARIS - 1)); g.fillText(h === 1 ? "tanggal 1" : h, x + (h === 1 ? 14 : 0), y + 9); }
  }

  // ---------- Perpindahan halus saat tombol ditekan ----------
  let bingkai = 0, pasti = 0;
  function ke(ubah, lama = 750) {
    const tujuan = { tinggi: 1, ...ubah };                               // relief selalu berakhir pada tinggi sebenarnya
    const awal = { ...k }, mulai = performance.now();
    cancelAnimationFrame(bingkai); clearTimeout(pasti);
    const pasang = p => { const e = p < .5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2; for (const n of Object.keys(tujuan)) k[n] = awal[n] + (tujuan[n] - awal[n]) * e; gambar(); };
    if (!gerak.jalan) return pasang(1);
    const langkah = t => { const p = Math.min(1, Math.max(0, (t - mulai) / lama)); pasang(p); if (p < 1) bingkai = requestAnimationFrame(langkah); };
    bingkai = requestAnimationFrame(langkah);
    pasti = setTimeout(() => { cancelAnimationFrame(bingkai); pasang(1); }, lama + 250);
  }
  const tekan = (wadah, cocok) => wadah.querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", cocok(b)));
  el("l-variabel").addEventListener("click", e => {
    const v = e.target.dataset.variabel; if (!v) return;
    tekan(e.currentTarget, b => b.dataset.variabel === v); ke({ campur: v === "angin" ? 1 : 0 }); jelaskan(v);
  });
  el("l-pandang").addEventListener("click", e => {
    const v = e.target.dataset.pandang; if (!v) return;
    tekan(e.currentTarget, b => b.dataset.pandang === v); ke(PANDANG[v]);
  });
  function jelaskan(v) {
    el("l-arti").textContent = v === "angin"
      ? "Dengan angin, punggungan musimannya hilang: garis yang tinggi tersebar di semua bulan. Garis tertinggi 20 m/s."
      : "Lima punggungan tinggi adalah lima musim dingin. Titik putih menandai rata-rata 4 jam yang mencapai 4 m atau lebih.";
  }

  // ---------- Seret untuk memutar, arahkan untuk membaca, klik untuk melihat lautnya ----------
  let seret = null;
  const jepit = (v, a, b) => Math.max(a, Math.min(b, v));
  function putar(dx, dy) {
    k.putar = jepit(k.putar + dx, -68, 68); k.tunduk = jepit(k.tunduk + dy, 6, 86);
    tekan(el("l-pandang"), () => false); gambar();
  }
  function terdekat(e) {
    const r = kanvas.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; let a = null, j = 22 ** 2;
    titikLayar.forEach((t, b) => t.forEach((p, c) => { if (!p) return; const s = (p[0] - x) ** 2 + (p[1] - y) ** 2; if (s <= j) { j = s; a = { b, c }; } }));
    return a;
  }
  const jamDari = s => awalBulan[s.b] + s.c * JAM_KOLOM;
  function keterangan(e) {
    const s = terdekat(e);
    if (s?.b !== sorot?.b) { sorot = s; gambar(); } else sorot = s;
    if (!s) return petik.tutup();
    const i = jamDari(s), w = rata(wvht.slice(i, i + JAM_KOLOM)), a = rata(wspd.slice(i, i + JAM_KOLOM));
    petik.tampil(e, [`${tanggal(waktu[i], true)}, ${pukul(waktu[i])}`, w === null ? "Gelombang tidak ada data" : `Gelombang ${angka(w, 2)} m`, a === null ? "Angin tidak ada data" : `Angin ${angka(a, 1)} m/s`]);
  }
  kanvas.addEventListener("pointerdown", e => { seret = [e.clientX, e.clientY, false]; });
  kanvas.addEventListener("pointermove", e => {
    if (!seret) return keterangan(e);
    const dx = e.clientX - seret[0], dy = e.clientY - seret[1];
    if (!seret[2]) { if (Math.hypot(dx, dy) < 5) return; kanvas.setPointerCapture(e.pointerId); petik.tutup(); sorot = null; }
    putar(dx * .35, e.pointerType === "touch" ? 0 : dy * .3); seret = [e.clientX, e.clientY, true];
  });
  kanvas.addEventListener("pointerup", e => {
    const geser = seret?.[2]; seret = null; if (geser) return;
    const s = terdekat(e); if (!s) return;
    if (e.pointerType === "touch") return keterangan(e);                 // di HP, ketukan menampilkan nilainya
    petik.tutup(); pilih.ubah(jamDari(s)); keLaut();
  });
  kanvas.addEventListener("pointercancel", () => { seret = null; });
  saatPergi(kanvas, () => { petik.tutup(); if (sorot) { sorot = null; gambar(); } });
  kanvas.addEventListener("keydown", e => {
    const a = { ArrowLeft: [-6, 0], ArrowRight: [6, 0], ArrowUp: [0, 5], ArrowDown: [0, -5] }[e.key];
    if (a) { e.preventDefault(); putar(...a); }
  });

  function ukur() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    L = kanvas.clientWidth; T = kanvas.clientHeight; kanvas.width = L * dpr; kanvas.height = T * dpr;
    [X2, Z2] = L < 700 ? [.72, .86] : [1.5, .82];
    g.setTransform(dpr, 0, 0, dpr, 0, 0); gambar();
  }
  let tunda = 0, tundaTitik = 0;
  addEventListener("resize", () => { clearTimeout(tunda); tunda = setTimeout(ukur, 120); });
  pilih.saatBerubah(() => { clearTimeout(tundaTitik); tundaTitik = setTimeout(gambar, 200); });
  jelaskan("gelombang"); ukur(); document.fonts?.ready.then(gambar);

  // Sekali saja, saat pertama terlihat: relief naik dari permukaan datar, supaya jelas bahwa tinggi garis = nilai
  if (gerak.jalan) {
    const intip = new IntersectionObserver(([e]) => { if (e.isIntersecting) { intip.disconnect(); k.tinggi = .02; ke({ tinggi: 1 }, 1500); } }, { threshold: .05 });
    intip.observe(kanvas);
  }
})();
