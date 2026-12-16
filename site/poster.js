// Poster melingkar: 60 bulan, tiap garis adalah satu hari pada jam gelombang tertingginya.
// Garis bisa disusun menurut tanggal (searah jarum jam) atau menurut arah datang gelombang.
"use strict";

(() => {
  const kanvas = el("poster"), g = kanvas.getContext("2d"), pilihBulan = el("p-bulan");
  const WARNA_POSTER = { latar: "#061a2b", cincin: "rgba(196,216,231,.28)", pendek: "#519ced", swell: "#ffffff", teks: "#c4d8e7" };
  const lingkar = 2 * Math.PI;

  // Satu hari diwakili jam bergelombang tertinggi, jadi arah dan periodenya hasil pengukuran, bukan rata-rata
  const bulanData = Array.from({ length: 60 }, (_, b) => ({ tahun: 2020 + Math.floor(b / 12), bulan: b % 12, hari: [], jumlahHari: new Date(Date.UTC(2020, b + 1, 0)).getUTCDate() }));
  for (let d = 0; d < N / 24; d++) {
    let p = -1;
    for (let i = d * 24; i < d * 24 + 24; i++) if (wvht[i] !== null && mwd[i] !== null && dpd[i] !== null && (p < 0 || wvht[i] > wvht[p])) p = i;
    if (p < 0) continue;
    const t = waktu[d * 24], m = bulanData[(t.getUTCFullYear() - 2020) * 12 + t.getUTCMonth()];
    const tgl = (t.getUTCDate() - 1) / m.jumlahHari * lingkar, arah = mwd[p] / 360 * lingkar;
    m.hari.push({ i: p, tgl, beda: ((arah - tgl + 3 * Math.PI) % lingkar) - Math.PI, tinggi: wvht[p], swell: dpd[p] >= 12 });   // beda: putaran terpendek
  }
  const jumlahHari = bulanData.reduce((s, m) => s + m.hari.length, 0);

  // ---------- Gambar (dipakai untuk layar dan untuk berkas PNG) ----------
  let campur = 0, L = 0, tata = null;                                    // campur: 0 = menurut tanggal, 1 = menurut arah
  function susun(lebar, tegak, kiri, atas) {
    const kolom = tegak ? 5 : 12, sel = (lebar - kiri) / kolom, tinggiSel = sel * (tegak ? 1.2 : 1.16);
    return { kolom, sel, tinggiSel, kiri, atas, tegak, tinggi: atas + tinggiSel * (tegak ? 12 : 5) + sel * .1, letak: b => { const y = Math.floor(b / 12), m = b % 12; return tegak ? [kiri + (y + .5) * sel, atas + (m + .5) * tinggiSel] : [kiri + (m + .5) * sel, atas + (y + .5) * tinggiSel]; } };
  }
  const R0 = .15, SKALA = .5 / 8.6;                                    // lingkaran dalam dan panjang garis per meter, relatif terhadap lebar sel
  const ujung = (h, p) => { const a = h.tgl + h.beda * p; return [Math.sin(a), -Math.cos(a)]; };
  function lukis(c, s, p, sorotBulan = -1, sorotHari = null) {
    const tebal = Math.max(1, s.sel * .0125);
    c.font = `600 ${Math.max(14, s.sel * .13)}px "Sofia Sans", sans-serif`; c.fillStyle = WARNA_POSTER.teks; c.textAlign = "center"; c.textBaseline = "middle";
    for (let k = 0; k < 12; k++) { const [x, y] = s.letak(k); if (s.tegak) { c.textAlign = "left"; c.fillText(BULAN[k], 0, y); } else c.fillText(BULAN_PENUH[k].length > 5 && s.sel < 90 ? BULAN[k] : BULAN_PENUH[k], x, s.atas * .5); }
    for (let k = 0; k < 5; k++) { const [x, y] = s.letak(k * 12); if (s.tegak) { c.textAlign = "center"; c.fillText(2020 + k, x, s.atas * .5); } else { c.textAlign = "left"; c.fillText(2020 + k, 0, y); } }
    bulanData.forEach((m, b) => {
      const [x, y] = s.letak(b), redup = sorotBulan >= 0 && sorotBulan !== b;
      c.globalAlpha = redup ? .35 : 1;
      c.strokeStyle = WARNA_POSTER.cincin; c.lineWidth = 1; c.beginPath(); c.arc(x, y, s.sel * R0, 0, 7); c.stroke();
      for (const swell of [false, true]) {
        c.strokeStyle = c.fillStyle = swell ? WARNA_POSTER.swell : WARNA_POSTER.pendek; c.lineWidth = tebal; c.beginPath();
        const bulat = new Path2D();
        for (const h of m.hari) {
          if (h.swell !== swell) continue;
          const [ux, uy] = ujung(h, p), r = s.sel * (R0 + h.tinggi * SKALA);
          c.moveTo(x + ux * s.sel * R0, y + uy * s.sel * R0); c.lineTo(x + ux * r, y + uy * r);
          bulat.moveTo(x + ux * r + tebal * 1.35, y + uy * r); bulat.arc(x + ux * r, y + uy * r, tebal * 1.35, 0, 7);
        }
        c.stroke(); c.fill(bulat);
      }
      c.globalAlpha = 1;
    });
    if (sorotHari) {
      const [x, y] = s.letak(sorotHari.b), [ux, uy] = ujung(sorotHari.h, p), r = s.sel * (R0 + sorotHari.h.tinggi * SKALA);
      c.strokeStyle = c.fillStyle = WARNA.buoy; c.lineWidth = tebal * 3; c.beginPath(); c.moveTo(x + ux * s.sel * R0, y + uy * s.sel * R0); c.lineTo(x + ux * r, y + uy * r); c.stroke();
      c.beginPath(); c.arc(x + ux * r, y + uy * r, tebal * 3.2, 0, 7); c.fill();
    }
  }

  let sorotHari = null;
  const bulanDipilih = () => +pilihBulan.value;
  function gambar() {
    if (!tata) return;
    g.clearRect(0, 0, L, tata.tinggi);
    const b = Math.floor((waktu[pilih.i].getUTCFullYear() - 2020) * 12 + waktu[pilih.i].getUTCMonth()), hari = Math.floor(pilih.i / 24), h = bulanData[b].hari.find(x => Math.floor(x.i / 24) === hari);
    lukis(g, tata, campur, sorotHari ? sorotHari.b : bulanDipilih(), sorotHari ?? (h ? { b, h } : null));
  }
  function ukur() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    L = kanvas.clientWidth; tata = susun(L, L < 700, L < 700 ? 38 : 52, 34);
    kanvas.style.height = tata.tinggi + "px"; kanvas.width = L * dpr; kanvas.height = tata.tinggi * dpr;
    g.setTransform(dpr, 0, 0, dpr, 0, 0); gambar();
  }

  // ---------- Menyusun ulang garis ----------
  let bingkai = 0, pasti = 0;
  function ke(tujuan) {
    const awal = campur, mulai = performance.now(), lama = 1100;
    cancelAnimationFrame(bingkai); clearTimeout(pasti);
    const pasang = p => { campur = awal + (tujuan - awal) * (p < .5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2); gambar(); };
    if (!gerak.jalan) return pasang(1);
    const langkah = t => { const p = Math.min(1, Math.max(0, (t - mulai) / lama)); pasang(p); if (p < 1) bingkai = requestAnimationFrame(langkah); };
    bingkai = requestAnimationFrame(langkah);
    pasti = setTimeout(() => { cancelAnimationFrame(bingkai); pasang(1); }, lama + 250);
  }
  const ARTI = [
    "Tiap lingkaran dibaca seperti jam: tanggal 1 di atas, lalu berputar searah jarum jam. Garis panjang berarti gelombang tinggi.",
    "Garis yang sama kini menunjuk ke arah datangnya gelombang, dengan utara di atas. Di musim dingin garisnya mengumpul ke barat laut, di musim panas ke timur.",
  ];
  el("p-susun").addEventListener("click", e => {
    const v = e.target.dataset.susun; if (v === undefined) return;
    e.currentTarget.querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", b.dataset.susun === v));
    el("p-arti").textContent = ARTI[v]; ke(+v);
  });

  // ---------- Membaca satu bulan atau satu hari ----------
  pilihBulan.replaceChildren(new Option("Semua bulan", -1), ...bulanData.map((m, b) => new Option(`${BULAN_PENUH[m.bulan]} ${m.tahun}`, b)));
  pilihBulan.addEventListener("change", () => { ringkas(); gambar(); });
  function ringkas() {
    const b = bulanDipilih();
    if (b < 0) { el("p-ringkas").textContent = `${jumlahHari.toLocaleString("id-ID")} dari ${(N / 24).toLocaleString("id-ID")} hari punya data gelombang. Pilih satu bulan atau arahkan kursor ke satu garis untuk membacanya.`; return; }
    const m = bulanData[b], puncak = m.hari.reduce((a, h) => (h.tinggi > a.tinggi ? h : a)), n = ARAH.map((_, s) => m.hari.filter(h => sektorArah(mwd[h.i]) === s).length), s = n.indexOf(Math.max(...n));
    el("p-ringkas").textContent = `${BULAN_PENUH[m.bulan]} ${m.tahun}: gelombang tertinggi ${angka(puncak.tinggi, 2)} m pada tanggal ${waktu[puncak.i].getUTCDate()}. Pada ${n[s]} dari ${m.hari.length} hari, gelombang tertingginya datang dari ${ARAH[s]}. Swell ${m.hari.filter(h => h.swell).length} hari.`;
  }
  function cari(e) {
    const r = kanvas.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    for (let b = 0; b < 60; b++) {
      const [cx, cy] = tata.letak(b), dx = x - cx, dy = y - cy;
      if (Math.abs(dx) > tata.sel / 2 || Math.abs(dy) > tata.tinggiSel / 2) continue;
      let a = null, j = Infinity;                                        // garis dengan jarak terdekat ke kursor
      for (const h of bulanData[b].hari) {
        const [ux, uy] = ujung(h, campur), t = Math.max(tata.sel * R0, Math.min(tata.sel * (R0 + h.tinggi * SKALA), dx * ux + dy * uy)), s = Math.hypot(dx - ux * t, dy - uy * t);
        if (s < j) { j = s; a = h; }
      }
      return a && { b, h: a };
    }
    return null;
  }
  function keterangan(e) {
    const s = cari(e); if (s?.h !== sorotHari?.h) { sorotHari = s; gambar(); }
    if (!s) return petik.tutup();
    const h = s.h;
    petik.tampil(e, [`${tanggal(waktu[h.i], true)}, ${pukul(waktu[h.i])}`, `Gelombang ${angka(h.tinggi, 2)} m dari ${namaArah(mwd[h.i])}`, `Periode ${angka(dpd[h.i], 1)} detik${h.swell ? ", swell" : ""}`]);
  }
  kanvas.addEventListener("pointermove", keterangan);
  kanvas.addEventListener("pointerdown", keterangan);
  saatPergi(kanvas, () => { sorotHari = null; petik.tutup(); gambar(); });
  kanvas.addEventListener("click", e => { const s = cari(e); if (s && matchMedia("(hover: hover)").matches) { petik.tutup(); pilih.ubah(s.h.i); keLaut(); } });

  // ---------- Unduh sebagai gambar ----------
  el("p-unduh").addEventListener("click", async () => {
    await document.fonts.ready;
    const W = 3600, tepi = 150, kepala = 520, s = susun(W - 2 * tepi, false, 170, 110), H = Math.round(kepala + s.tinggi + 250);
    const k = document.createElement("canvas"), c = k.getContext("2d"); k.width = W; k.height = H;
    c.fillStyle = WARNA_POSTER.latar; c.fillRect(0, 0, W, H);
    c.fillStyle = "#fff"; c.textBaseline = "alphabetic"; c.font = '800 210px "Sofia Sans Extra Condensed", sans-serif'; c.fillText("Setiap garis adalah satu hari", tepi, 290);
    c.font = '46px "Sofia Sans", sans-serif'; c.fillStyle = WARNA_POSTER.teks;
    c.fillText(`Gelombang tertinggi harian di buoy NDBC 51101, barat laut Hawaii, 2020-2024. ${campur > .5 ? "Garis menunjuk ke arah datangnya gelombang, utara di atas." : "Garis berputar menurut tanggal, tanggal 1 di atas."}`, tepi, 380);
    const ket = [[WARNA_POSTER.swell, "Swell, periode 12 detik atau lebih"], [WARNA_POSTER.pendek, "Periode di bawah 12 detik"]]; let x = tepi;
    for (const [w, t] of ket) { c.fillStyle = c.strokeStyle = w; c.lineWidth = 7; c.beginPath(); c.moveTo(x, 452); c.lineTo(x + 70, 452); c.stroke(); c.beginPath(); c.arc(x + 70, 452, 11, 0, 7); c.fill(); c.fillStyle = WARNA_POSTER.teks; c.fillText(t, x + 100, 468); x += 160 + c.measureText(t).width; }
    c.save(); c.translate(tepi, kepala); lukis(c, s, campur); c.restore();
    c.textAlign = "left"; c.textBaseline = "alphabetic"; c.font = '42px "Sofia Sans", sans-serif'; c.fillStyle = WARNA_POSTER.teks;
    c.fillText("Data: National Data Buoy Center (NDBC), NOAA. Panjang garis sebanding dengan tinggi gelombang, tertinggi 8,44 m.", tepi, H - 90);
    k.toBlob(b => { const a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = `poster-buoy-51101-${campur > .5 ? "arah" : "tanggal"}.png`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }, "image/png");
  });

  let tunda = 0, tundaHari = 0;
  addEventListener("resize", () => { clearTimeout(tunda); tunda = setTimeout(ukur, 120); });
  pilih.saatBerubah(() => { clearTimeout(tundaHari); tundaHari = setTimeout(gambar, 200); });
  el("p-arti").textContent = ARTI[0]; ringkas(); ukur(); document.fonts?.ready.then(gambar);
})();
