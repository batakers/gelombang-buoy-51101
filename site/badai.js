// Bagian "Asal badai": bola dunia dengan medan gelombang (WaveWatch III) dan garis aliran angin (ERA5).
// Datanya dibuat oleh buat_data_badai.py dan baru dimuat saat bagian ini hampir terlihat.
"use strict";

(() => {
  const RAD = Math.PI / 180, BUOY_LETAK = [197.927, 24.34];            // bujur timur 0-360, lintang
  const peta = el("b-peta"), K = Object.fromEntries(["medan", "darat", "aliran", "tanda"].map(n => [n, el("b-" + n)]));
  const G = Object.fromEntries(Object.entries(K).map(([n, k]) => [n, k.getContext("2d")]));
  const geser = el("b-geser"), tombolPutar = el("b-putar"), status = el("b-status"), garis = el("b-garis");

  // Titik asal dan periode untuk hitungan jarak tempuh: puncak gelombang di model pada 21 Januari 00.00 UTC
  const KISAH = {
    jan: {
      judul: "Ombak 8,44 meter itu dikirim badai 1.900 km jauhnya",
      teks: "Di Pasifik Utara, angin badai membangun gelombang belasan meter. Buoy saat itu masih tenang. Sekitar satu setengah hari kemudian gelombangnya tiba, sementara angin di buoy biasa saja.",
      mulaiJam: 84, perjalanan: { dariJam: 72, periode: 19.05 },
    },
    feb: {
      judul: "Sebulan kemudian, badainya lewat di dekat buoy",
      teks: "Pada 16 Februari 2023 pusat badai melintas kurang dari 220 km dari buoy. Tekanan udara di buoy turun ke sekitar 1.006 hPa, arah anginnya berbalik dari utara ke timur, dan kecepatannya mencapai 19,8 m/s. Kali ini gelombang dan angin naik bersama.",
      mulaiJam: 102,
    },
  };

  // ---------- Data ----------
  const bongkar = (teks, Jenis) => new Jenis(Uint8Array.from(atob(teks), c => c.charCodeAt(0)).buffer);
  const siap = {};
  function siapkan(nama) {
    const b = BADAI[nama], d = { ...KISAH[nama], jumlah: b.jumlah, langkah: b.langkahJam, jamAwal: (b.mulai * 1000 - MULAI) / JAM };
    d.gel = { lat: b.gelombang.lat, lon: b.gelombang.lon }; d.ang = { lat: b.angin.lat, lon: b.angin.lon };
    d.tinggi = bongkar(b.tinggi, Uint8Array); d.arah = bongkar(b.arah, Uint8Array);
    d.u = bongkar(b.u, Int8Array); d.v = bongkar(b.v, Int8Array);
    d.maksJam = (d.jumlah - 1) * d.langkah;
    d.puncak = Array.from({ length: d.jumlah }, (_, t) => {             // gelombang tertinggi di peta tiap langkah, utara 20° LU
      const n = d.gel.lat[2] * d.gel.lon[2]; let p = 20 * d.gel.lon[2];
      for (let k = p; k < n; k++) { const h = d.tinggi[t * n + k]; if (h < 255 && h > d.tinggi[t * n + p]) p = k; }
      return { tinggi: d.tinggi[t * n + p] / 12, lintang: Math.floor(p / d.gel.lon[2]), bujur: 120 + p % d.gel.lon[2] };
    });
    siap[nama] = d;
  }

  // Nilai di antara titik grid (bilinear). Daratan (255) dilewati.
  function tinggiDi(d, jam, lintang, bujur) {
    const [a0, da, na] = d.gel.lat, [o0, dO, no] = d.gel.lon, y = (lintang - a0) / da, x = (bujur - o0) / dO;
    if (y < 0 || x < 0 || y > na - 1 || x > no - 1) return null;
    const t = Math.min(d.jumlah - 1, jam / d.langkah), t0 = Math.floor(t), ft = t - t0, i = Math.min(na - 2, Math.floor(y)), j = Math.min(no - 2, Math.floor(x));
    let s = 0, w = 0;
    for (const [dt, bt] of [[0, 1 - ft], [1, ft]]) {
      if (!bt) continue;
      const dasar = (t0 + dt) * na * no;
      for (const [di, dj, b] of [[0, 0, (1 - y + i) * (1 - x + j)], [0, 1, (1 - y + i) * (x - j)], [1, 0, (y - i) * (1 - x + j)], [1, 1, (y - i) * (x - j)]]) {
        const h = d.tinggi[dasar + (i + di) * no + j + dj];
        if (h < 255) { s += h * b * bt; w += b * bt; }
      }
    }
    return w > .35 ? s / w / 12 : null;
  }
  function arahDi(d, jam, lintang, bujur) {                              // arah datang gelombang dari titik grid terdekat
    const t = Math.min(d.jumlah - 1, Math.round(jam / d.langkah)), i = Math.round(lintang), j = Math.round(bujur - 120), no = d.gel.lon[2];
    if (i < 0 || j < 0 || i >= d.gel.lat[2] || j >= no) return null;
    const k = t * d.gel.lat[2] * no + i * no + j;
    return d.tinggi[k] === 255 ? null : d.arah[k] * 360 / 256;
  }
  function anginDi(d, jam, lintang, bujur) {
    const [a0, da, na] = d.ang.lat, [o0, dO, no] = d.ang.lon, y = (lintang - a0) / da, x = (bujur - o0) / dO;
    if (y < 0 || x < 0 || y > na - 1 || x > no - 1) return null;
    const t = Math.min(d.jumlah - 1, jam / d.langkah), t0 = Math.floor(t), t1 = Math.min(d.jumlah - 1, t0 + 1), ft = t - t0;
    const i = Math.min(na - 2, Math.floor(y)), j = Math.min(no - 2, Math.floor(x)), fy = y - i, fx = x - j, n = na * no, k = i * no + j;
    const ambil = (m, p) => ((m[p + k] * (1 - fx) + m[p + k + 1] * fx) * (1 - fy) + (m[p + k + no] * (1 - fx) + m[p + k + no + 1] * fx) * fy) / 3;
    return [ambil(d.u, t0 * n) * (1 - ft) + ambil(d.u, t1 * n) * ft, ambil(d.v, t0 * n) * (1 - ft) + ambil(d.v, t1 * n) * ft];
  }
  function jarak([o1, a1], [o2, a2]) {
    const c = Math.sin(a1 * RAD) * Math.sin(a2 * RAD) + Math.cos(a1 * RAD) * Math.cos(a2 * RAD) * Math.cos((o1 - o2) * RAD);
    return 6371 * Math.acos(Math.min(1, Math.max(-1, c)));
  }
  function jalur([o1, a1], [o2, a2], f) {                                // titik pada jalur terpendek di permukaan bumi, f dari 0 sampai 1
    const v = (o, a) => [Math.cos(a * RAD) * Math.cos(o * RAD), Math.cos(a * RAD) * Math.sin(o * RAD), Math.sin(a * RAD)];
    const p = v(o1, a1), q = v(o2, a2), w = jarak([o1, a1], [o2, a2]) / 6371, A = Math.sin((1 - f) * w) / Math.sin(w), B = Math.sin(f * w) / Math.sin(w);
    const [x, y, z] = p.map((n, k) => n * A + q[k] * B);
    return [(Math.atan2(y, x) / RAD + 360) % 360, Math.asin(z) / RAD];
  }

  // ---------- Proyeksi ortografis: bumi seperti dilihat dari luar angkasa ----------
  const pusat = { bujur: 193, lintang: 34 };
  let L = 0, T = 0, R = 1, CX = 0, CY = 0, sf = 0, cf = 1;
  function maju(bujur, lintang) {
    const a = lintang * RAD, o = (bujur - pusat.bujur) * RAD, ca = Math.cos(a), sa = Math.sin(a), co = Math.cos(o);
    return [CX + R * ca * Math.sin(o), CY - R * (cf * sa - sf * ca * co), sf * sa + cf * ca * co];
  }
  function balik(x, y) {
    const X = (x - CX) / R, Y = (CY - y) / R, r2 = X * X + Y * Y;
    if (r2 >= 1) return null;
    const z = Math.sqrt(1 - r2);
    return [(Math.atan2(X, z * cf - Y * sf) / RAD + pusat.bujur + 360) % 360, Math.asin(z * sf + Y * cf) / RAD, z];
  }

  // Skala warna tinggi gelombang 0-14 m, dari air gelap ke buih terang
  const SKALA = [[0, 9, 34, 56], [.14, 11, 58, 110], [.36, 27, 100, 190], [.58, 81, 156, 237], [.78, 157, 200, 247], [1, 244, 249, 253]];
  const WARNA_TINGGI = Array.from({ length: 256 }, (_, k) => {
    const p = k / 255, j = Math.max(1, SKALA.findIndex(s => s[0] >= p)), a = SKALA[j - 1], b = SKALA[j], f = (p - a[0]) / (b[0] - a[0]);
    return [1, 2, 3].map(c => a[c] + (b[c] - a[c]) * f);
  });
  const MAKS_TINGGI = 14;

  // ---------- Medan gelombang: digambar di kanvas kecil lalu diperbesar halus ----------
  const kecil = document.createElement("canvas"), gk = kecil.getContext("2d");
  let piksel = null, citra = null;
  function petakanPiksel() {
    const w = kecil.width = Math.ceil(L / 3), h = kecil.height = Math.ceil(T / 3);
    piksel = new Float32Array(w * h * 4); citra = gk.createImageData(w, h);
    for (let y = 0, k = 0; y < h; y++) for (let x = 0; x < w; x++, k += 4) {
      const p = balik(x * 3 + 1.5, y * 3 + 1.5);
      if (!p) { piksel[k + 2] = -1; continue; }
      const tepi = Math.min((p[0] - 120) / 9, (250 - p[0]) / 9, (p[1] - 0) / 7, (65 - p[1]) / 4);   // memudar di batas wilayah data
      piksel[k] = p[1]; piksel[k + 1] = p[0]; piksel[k + 2] = p[2]; piksel[k + 3] = Math.max(0, Math.min(1, tepi));
    }
  }
  function gambarMedan() {
    const px = citra.data;
    for (let k = 0; k < piksel.length; k += 4) {
      const z = piksel[k + 2];
      if (z < 0) { px[k + 3] = 0; continue; }
      const h = piksel[k + 3] > 0 ? tinggiDi(d, jam, piksel[k], piksel[k + 1]) : null;
      const c = WARNA_TINGGI[h === null ? 0 : Math.min(255, Math.round(h * piksel[k + 3] / MAKS_TINGGI * 255))], terang = .45 + .55 * Math.sqrt(z);
      px[k] = c[0] * terang; px[k + 1] = c[1] * terang; px[k + 2] = c[2] * terang; px[k + 3] = 255;
    }
    gk.putImageData(citra, 0, 0);
    const g = G.medan;
    g.clearRect(0, 0, L, T); g.save(); g.beginPath(); g.arc(CX, CY, R - 1, 0, 7); g.clip();
    g.imageSmoothingQuality = "high"; g.drawImage(kecil, 0, 0, kecil.width * 3, kecil.height * 3); g.restore();
  }

  // ---------- Daratan dan garis lintang bujur ----------
  function gambarDarat() {
    const g = G.darat; g.clearRect(0, 0, L, T);
    g.strokeStyle = "rgba(200,225,245,.13)"; g.lineWidth = 1; g.beginPath();
    const lintasan = titik => { let pena = false; for (const [o, a] of titik) { const [x, y, c] = maju(o, a); if (c <= 0) { pena = false; continue; } if (pena) g.lineTo(x, y); else g.moveTo(x, y); pena = true; } };
    for (let o = 0; o < 360; o += 15) lintasan(Array.from({ length: 53 }, (_, k) => [o, -78 + k * 3]));
    for (let a = -60; a <= 75; a += 15) lintasan(Array.from({ length: 121 }, (_, k) => [k * 3, a]));
    g.stroke();
    g.beginPath();
    for (const p of DARAT) {
      let tampak = false; const s = [];
      for (let k = 0; k < p.length; k += 2) {
        let [x, y, c] = maju(p[k], p[k + 1]);
        if (c > 0) tampak = true; else { const n = Math.hypot(x - CX, y - CY) || 1; x = CX + (x - CX) / n * R; y = CY + (y - CY) / n * R; }   // sisi belakang ditarik ke tepi bola
        s.push(x, y);
      }
      if (!tampak) continue;
      g.moveTo(s[0], s[1]); for (let k = 2; k < s.length; k += 2) g.lineTo(s[k], s[k + 1]); g.closePath();
    }
    g.fillStyle = "#1a3247"; g.fill("evenodd"); g.strokeStyle = "#6f90a8"; g.lineWidth = 1; g.stroke();
    g.beginPath(); g.arc(CX, CY, R - 1, 0, 7); g.strokeStyle = "rgba(157,200,247,.45)"; g.lineWidth = 1.5; g.stroke();
    g.font = '600 15px "Sofia Sans", sans-serif'; g.fillStyle = "#c4d8e7"; g.textAlign = "center";
    for (const [nama, o, a] of [["Jepang", 138.2, 36.6], ["Alaska", 207, 64.5], ["Kanada", 238, 55], ["Hawaii", 205.6, 17]]) {
      const [x, y, c] = maju(o, a); if (c > .25 && x > (L > 1000 ? 600 : 40) && x < L - 40 && y > 14) g.fillText(nama, x, y);
    }
  }

  // ---------- Garis aliran ----------
  let d = null, jam = 0, lapisan = "angin", partikel = [];
  const acak = () => ({ bujur: 121 + Math.random() * 128, lintang: 2 + Math.random() * 61, umur: Math.random() * 90 });
  const KUAT = [["rgba(255,190,150,.28)", 1], ["rgba(255,196,160,.5)", 1.1], ["rgba(255,208,180,.78)", 1.4], ["rgba(255,236,224,1)", 1.9]];
  function langkahAngin(n, pudar) {
    const g = G.aliran;
    if (pudar) { g.globalCompositeOperation = "destination-in"; g.fillStyle = "rgba(0,0,0,.95)"; g.fillRect(0, 0, L, T); g.globalCompositeOperation = "source-over"; }
    const jalan = KUAT.map(() => new Path2D());
    for (let k = 0; k < n; k++) {
      const p = partikel[k], w = p.umur > 0 && anginDi(d, jam, p.lintang, p.bujur);
      if (!w) { Object.assign(p, acak(), { umur: 40 + Math.random() * 60 }); continue; }
      const a = maju(p.bujur, p.lintang), s = Math.hypot(w[0], w[1]);
      p.lintang += w[1] * .0135; p.bujur += w[0] * .0135 / Math.cos(p.lintang * RAD); p.umur--;
      const b = maju(p.bujur, p.lintang);
      if (a[2] < .05 || b[2] < .05) { p.umur = 0; continue; }
      const j = jalan[s < 7 ? 0 : s < 12 ? 1 : s < 18 ? 2 : 3]; j.moveTo(a[0], a[1]); j.lineTo(b[0], b[1]);
    }
    g.lineCap = "round";
    jalan.forEach((j, k) => { g.strokeStyle = KUAT[k][0]; g.lineWidth = KUAT[k][1]; g.stroke(j); });
  }
  // Muka gelombang: garis pendek tegak lurus arah rambat, makin panjang makin tinggi gelombangnya
  function langkahGelombang(n, pudar) {
    const g = G.aliran;
    if (pudar) { g.globalCompositeOperation = "destination-in"; g.fillStyle = "rgba(0,0,0,.8)"; g.fillRect(0, 0, L, T); g.globalCompositeOperation = "source-over"; }
    const j = new Path2D();
    for (let k = 0; k < n; k++) {
      const p = partikel[k], h = p.umur > 0 ? tinggiDi(d, jam, p.lintang, p.bujur) : null, dari = h === null ? null : arahDi(d, jam, p.lintang, p.bujur);
      if (dari === null) { Object.assign(p, acak(), { umur: 40 + Math.random() * 60 }); continue; }
      const ke = (dari + 180) * RAD, cepat = .035 + h * .006;
      p.lintang += Math.cos(ke) * cepat; p.bujur += Math.sin(ke) * cepat / Math.cos(p.lintang * RAD); p.umur--;
      const [x, y, c] = maju(p.bujur, p.lintang), [x2, y2] = maju(p.bujur + Math.sin(ke) * .1 / Math.cos(p.lintang * RAD), p.lintang + Math.cos(ke) * .1);
      if (c < .05) { p.umur = 0; continue; }
      const m = Math.hypot(x2 - x, y2 - y) || 1, l = 1.5 + h * .8, tx = -(y2 - y) / m * l, ty = (x2 - x) / m * l;
      j.moveTo(x - tx, y - ty); j.lineTo(x + tx, y + ty);
    }
    g.strokeStyle = "rgba(255,255,255,.62)"; g.lineWidth = 1.4; g.lineCap = "round"; g.stroke(j);
  }
  const jumlahPartikel = () => (lapisan === "angin" ? (L < 700 ? 1100 : 2800) : (L < 700 ? 420 : 1100));
  const langkah = pudar => (lapisan === "angin" ? langkahAngin : langkahGelombang)(jumlahPartikel(), pudar);
  function gambarDiam() {                                                // tanpa gerakan: garis aliran digambar utuh sekali saja
    G.aliran.clearRect(0, 0, L, T);
    partikel.forEach(p => Object.assign(p, acak(), { umur: 60 }));
    for (let k = 0; k < (lapisan === "angin" ? 34 : 1); k++) langkah(false);
  }

  // ---------- Penanda: buoy, puncak gelombang, dan jarak tempuh ----------
  function tulis(g, teks, x, y, rata, ukuran = 16) {
    g.font = `650 ${ukuran}px "Sofia Sans", sans-serif`; g.textAlign = rata; g.textBaseline = "middle"; g.lineJoin = "round";
    g.strokeStyle = "rgba(6,26,43,.85)"; g.lineWidth = 5; g.strokeText(teks, x, y); g.fillText(teks, x, y);
  }
  function gambarTanda() {
    const g = G.tanda; g.clearRect(0, 0, L, T);
    const p = d.puncak[Math.round(jam / d.langkah)], [px, py, pc] = maju(p.bujur, p.lintang), [bx, by] = maju(...BUOY_LETAK);
    if (d.perjalanan) {
      const a = d.puncak[d.perjalanan.dariJam / d.langkah], asal = [a.bujur, a.lintang], total = jarak(asal, BUOY_LETAK);
      const cepat = 9.81 * d.perjalanan.periode / (4 * Math.PI) * 3.6, f = Math.max(0, Math.min(1, (jam - d.perjalanan.dariJam) * cepat / total));   // km/jam
      g.lineWidth = 2; g.strokeStyle = "rgba(255,255,255,.4)"; g.beginPath();
      for (let k = 0; k <= 40; k++) { const [x, y] = maju(...jalur(asal, BUOY_LETAK, k / 40)); if (k) g.lineTo(x, y); else g.moveTo(x, y); } g.stroke();
      if (f > 0) {
        g.lineWidth = 4; g.strokeStyle = "#fff"; g.beginPath();
        for (let k = 0; k <= 40; k++) { const [x, y] = maju(...jalur(asal, BUOY_LETAK, f * k / 40)); if (k) g.lineTo(x, y); else g.moveTo(x, y); } g.stroke();
        const [x, y] = maju(...jalur(asal, BUOY_LETAK, f)); g.fillStyle = "#fff"; g.beginPath(); g.arc(x, y, 7, 0, 7); g.fill();
      }
    }
    if (pc > .1) {
      g.strokeStyle = "#fff"; g.lineWidth = 2; g.beginPath(); g.arc(px, py, 15, 0, 7); g.stroke();
      g.fillStyle = "#fff"; tulis(g, angka(p.tinggi, 1) + " m", px + (px > L - 110 ? -22 : 22), py, px > L - 110 ? "right" : "left", 18);
    }
    g.fillStyle = WARNA.buoy; g.strokeStyle = WARNA.malam; g.lineWidth = 2; g.beginPath(); g.arc(bx, by, 8, 0, 7); g.fill(); g.stroke();
    g.fillStyle = WARNA.buoy; tulis(g, "Buoy 51101", bx + 16, by + 4, "left", 17);
  }

  // ---------- Angka di samping peta ----------
  function bacaan() {
    const i = d.jamAwal + Math.round(jam), p = d.puncak[Math.round(jam / d.langkah)], t = waktu[i];
    el("b-waktu").textContent = `${tanggal(t, true)}, ${pukul(t)}`;
    el("b-tinggi").textContent = wvht[i] === null ? "tidak ada data" : angka(wvht[i], 2) + " m";
    el("b-angin").textContent = wspd[i] === null ? "tidak ada data" : angka(wspd[i], 1) + " m/s";
    el("b-puncak").textContent = angka(p.tinggi, 1) + " m";
    el("b-jarak").textContent = `${(Math.round(jarak([p.bujur, p.lintang], BUOY_LETAK) / 10) * 10).toLocaleString("id-ID")} km`;
    geser.value = Math.round(jam); geser.setAttribute("aria-valuetext", el("b-waktu").textContent);
  }
  function gambarGaris() {                                               // gelombang terukur di buoy sepanjang kejadian, di belakang penggeser
    const w = garis.clientWidth || 600, h = 72, jalan = JENJANG_TINGGI.map(() => "");   // satu garis tegak per jam, makin terang makin tinggi
    for (let k = 0; k <= d.maksJam; k++) {
      const v = wvht[d.jamAwal + k]; if (v === null) continue;
      jalan[JENJANG_TINGGI.findIndex(j => v <= j.sampai)] += `M${(1 + k / d.maksJam * (w - 2)).toFixed(1)} ${h}V${(h - v / 9 * h).toFixed(1)}`;
    }
    garis.setAttribute("viewBox", `0 0 ${w} ${h}`);
    garis.replaceChildren(...JENJANG_TINGGI.map((j, n) => svg("path", { d: jalan[n], stroke: j.warna, "stroke-width": w < 700 ? 1.2 : 2, "stroke-linecap": "round" })));
    const hari = el("b-hari"); hari.replaceChildren(...Array.from({ length: Math.ceil((d.maksJam + 1) / 24) }, (_, k) => { const x = document.createElement("span"); x.textContent = tanggal(waktu[d.jamAwal + k * 24]).replace(/ \d{4}$/, ""); return x; }));
  }

  // ---------- Tata letak ----------
  function ukur() {
    if (!d || !peta.clientWidth || !peta.clientHeight) return;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    L = peta.clientWidth; T = peta.clientHeight;
    for (const [n, k] of Object.entries(K)) { k.width = L * dpr; k.height = T * dpr; G[n].setTransform(dpr, 0, 0, dpr, 0, 0); }
    if (L > 1000) { R = T * .8; CX = L * .68; CY = T * .52; } else { R = Math.max(Math.min(L * .86, T * 1.15), T * .72); CX = L * .5; CY = T * .52; }
    putarBola(); gambarGaris();
  }
  function putarBola() {
    sf = Math.sin(pusat.lintang * RAD); cf = Math.cos(pusat.lintang * RAD);
    petakanPiksel(); gambarDarat(); G.aliran.clearRect(0, 0, L, T); gambarWaktu();
  }
  function gambarWaktu() { gambarMedan(); gambarTanda(); bacaan(); if (!gerak.jalan) gambarDiam(); }

  // ---------- Putaran animasi ----------
  let tampak = false, berjalan = false, lalu = 0, memutar = false, sejakPeta = 0, sejakAlir = 0;
  function putaran(t) {
    if (!tampak || (!gerak.jalan && !memutar)) { berjalan = false; return; }
    const dt = Math.min(.1, (t - lalu) / 1000); lalu = t;
    if (memutar) {
      jam = Math.min(d.maksJam, jam + dt * 9);                           // 9 jam data per detik
      sejakPeta += dt;
      if (sejakPeta > .045 || jam >= d.maksJam) { sejakPeta = 0; gambarWaktu(); }
      if (jam >= d.maksJam) hentikan();
    }
    sejakAlir += dt;                                                     // 60 langkah per detik, sama cepat di layar 60 Hz maupun 165 Hz
    if (gerak.jalan && sejakAlir > 1 / 62) { sejakAlir = 0; langkah(true); }
    requestAnimationFrame(putaran);
  }
  function nyalakan() { if (d && !berjalan && tampak && (gerak.jalan || memutar)) { berjalan = true; requestAnimationFrame(t => { lalu = t; putaran(t); }); } }
  function hentikan() { memutar = false; tombolPutar.textContent = "Putar badainya"; }
  tombolPutar.addEventListener("click", () => {
    if (memutar) return hentikan();
    if (jam >= d.maksJam - 1) jam = 0;
    memutar = true; tombolPutar.textContent = "Jeda"; nyalakan();
  });
  gerak.saatBerubah(() => { if (!d) return; if (gerak.jalan) { G.aliran.clearRect(0, 0, L, T); nyalakan(); } else { hentikan(); gambarDiam(); } });
  new IntersectionObserver(([e]) => { tampak = e.isIntersecting; nyalakan(); }).observe(peta);

  // ---------- Kendali ----------
  geser.addEventListener("input", () => { hentikan(); jam = +geser.value; gambarWaktu(); });
  el("b-lapisan").addEventListener("click", e => {
    const v = e.target.dataset.lapisan; if (!v || !d) return;
    lapisan = v; e.currentTarget.querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", b.dataset.lapisan === v));
    el("b-ket-angin").hidden = v !== "angin"; el("b-ket-gelombang").hidden = v !== "gelombang";
    G.aliran.clearRect(0, 0, L, T); if (!gerak.jalan) gambarDiam();
  });
  el("b-kejadian").addEventListener("click", e => { if (e.target.dataset.badai) buka(e.target.dataset.badai); });
  el("b-laut").addEventListener("click", () => { hentikan(); pilih.ubah(d.jamAwal + Math.round(jam)); keLaut(); });
  el("b-ulang").addEventListener("click", () => buka(diminta));

  // Seret untuk memutar bola dunia; arahkan atau ketuk untuk membaca nilai model
  let seret = null;
  const jepit = (v, a, b) => Math.max(a, Math.min(b, v));
  function arahkan(db, dl) { pusat.bujur = jepit(pusat.bujur + db, 165, 220); pusat.lintang = jepit(pusat.lintang + dl, 18, 50); putarBola(); }
  function keterangan(e) {
    const r = peta.getBoundingClientRect(), p = balik(e.clientX - r.left, e.clientY - r.top);
    if (!d || !p || p[0] < 120 || p[0] > 250 || p[1] < 0 || p[1] > 65) return petik.tutup();
    const h = tinggiDi(d, jam, p[1], p[0]), w = anginDi(d, jam, p[1], p[0]), s = w && Math.hypot(...w);
    petik.tampil(e, [`${angka(p[1], 0)}° LU, ${p[0] > 180 ? angka(360 - p[0], 0) + "° BB" : angka(p[0], 0) + "° BT"}`, h === null ? "Daratan" : `Gelombang ${angka(h, 1)} m (model)`,
      w && `Angin ${angka(s, 1)} m/s dari ${namaArah((Math.atan2(-w[0], -w[1]) / RAD + 360) % 360)} (model)`, `${jarak([p[0], p[1]], BUOY_LETAK).toLocaleString("id-ID", { maximumFractionDigits: 0 })} km dari buoy`]);
  }
  peta.addEventListener("pointerdown", e => { if (!d) return; seret = [e.clientX, e.clientY, false]; keterangan(e); });
  peta.addEventListener("pointermove", e => {
    if (!seret) return keterangan(e);
    const dx = e.clientX - seret[0], dy = e.clientY - seret[1];
    if (!seret[2] && Math.hypot(dx, dy) < 5) return;
    if (!seret[2]) { peta.setPointerCapture(e.pointerId); petik.tutup(); }
    arahkan(-dx / R / RAD, e.pointerType === "touch" ? 0 : dy / R / RAD); seret = [e.clientX, e.clientY, true];
  });
  ["pointerup", "pointercancel"].forEach(n => peta.addEventListener(n, () => { seret = null; }));
  saatPergi(peta, () => petik.tutup());
  peta.addEventListener("keydown", e => {
    const g = { ArrowLeft: [-4, 0], ArrowRight: [4, 0], ArrowUp: [0, 4], ArrowDown: [0, -4] }[e.key];
    if (g && d) { e.preventDefault(); arahkan(...g); }
  });
  let tunda = 0;
  new ResizeObserver(() => { clearTimeout(tunda); tunda = setTimeout(() => { if (peta.clientWidth !== L || peta.clientHeight !== T) ukur(); }, 120); }).observe(peta);

  // ---------- Memuat data ----------
  let diminta = "jan";
  const berkas = {};
  const muat = src => (berkas[src] ??= new Promise((ya, gagal) => {
    const s = document.createElement("script");
    s.src = src; s.onload = ya; s.onerror = () => { delete berkas[src]; s.remove(); gagal(new Error(src)); };
    document.head.append(s);
  }));
  async function buka(nama) {
    diminta = nama; hentikan();
    document.querySelectorAll("[data-badai]").forEach(b => b.setAttribute("aria-pressed", b.dataset.badai === nama));
    el("b-judul").textContent = KISAH[nama].judul; el("b-teks").textContent = KISAH[nama].teks;
    el("b-ket-jalur").hidden = !KISAH[nama].perjalanan;
    if (!siap[nama]) { status.hidden = false; status.firstElementChild.textContent = "Memuat data badai"; el("b-ulang").hidden = true; }
    try { await Promise.all([muat("darat.js"), muat(`data_badai_${nama}.js`)]); } catch {
      if (diminta === nama) { status.hidden = false; status.firstElementChild.textContent = "Data badai gagal dimuat. Periksa koneksi internet, lalu coba lagi."; el("b-ulang").hidden = false; }
      return;
    }
    if (!siap[nama]) siapkan(nama);
    if (diminta !== nama) return;                                       // pengunjung sudah berpindah pilihan
    status.hidden = true; d = siap[nama]; jam = d.mulaiJam; geser.max = d.maksJam;
    if (!partikel.length) partikel = Array.from({ length: 2800 }, acak);
    document.querySelectorAll("#badai [disabled]").forEach(x => { x.disabled = false; });
    ukur(); nyalakan();
  }
  const intip = new IntersectionObserver(([e]) => { if (e.isIntersecting) { intip.disconnect(); buka("jan"); } }, { rootMargin: "900px" });
  intip.observe(peta);
})();
