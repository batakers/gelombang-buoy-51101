// Bagian "Arah": dua mawar arah (gelombang dan angin) yang bisa diputar dari Januari sampai Desember.
"use strict";

(() => {
  const R = 118, MAKS = 80;                                 // jari-jari cincin terluar = 80% jam
  // Luas kelopak sebanding dengan porsi jam, jadi jari-jarinya memakai akar. Dengan skala lurus, arah yang sering tampak berlebihan.
  const jari = persen => Math.sqrt(persen / MAKS) * R;
  const HURUF = [["U", 0], ["T", 90], ["S", 180], ["B", 270]];
  const geser = el("arah-bulan"), tombolPutar = el("arah-putar"), tombolSemua = el("arah-semua");

  // Titik pada arah d (derajat dari utara, searah jarum jam) sejauh r dari pusat
  const xy = (d, r) => [Math.sin(d * Math.PI / 180) * r, -Math.cos(d * Math.PI / 180) * r];
  const titik = (d, r) => xy(d, r).map(v => v.toFixed(2)).join(" ");
  // Satu kelopak = kipas garis tipis selebar 38 derajat, dengan titik di ujungnya seperti garis harian di poster.
  // Makin dekat ke pusat makin sedikit garisnya, supaya tidak menggumpal.
  const PUSAT = 5, KIPAS = Array.from({ length: 13 }, (_, k) => ({ a: -19 + k * 38 / 12, mulai: k % 4 === 0 ? PUSAT : k % 2 === 0 ? 14 : 28 }));
  const garis = (d, r0, r1) => KIPAS.map(({ a, mulai }) => { const m = Math.max(r0, mulai); return r1 - m < .3 ? "" : `M${titik(d + a, m)}L${titik(d + a, r1)}`; }).join("");
  const ujung = (d, r) => KIPAS.map(({ a, mulai }) => (r - mulai < .3 ? "" : `M${titik(d + a, r)}h.01`)).join("");

  const MAWAR = [
    { wadah: el("mawar-gelombang"), arah: mwd, nilai: wvht, besar: i => dpd[i] >= 12, warna: [WARNA.gelombang, WARNA.swell], satuan: "m", nama: "gelombang", desimal: 2 },
    { wadah: el("mawar-angin"), arah: wdir, nilai: wspd, besar: i => wspd[i] >= 8, warna: [WARNA.angin, "#ffe3d3"], satuan: "m/s", nama: "angin", desimal: 1 },
  ];

  // Jumlah jam tiap arah untuk setiap bulan (0-11) dan sepanjang tahun (12)
  const SETAHUN = 12;
  for (const m of MAWAR) {
    m.data = Array.from({ length: 13 }, () => ({ n: 0, sektor: ARAH.map(() => ({ n: 0, besar: 0, jumlah: 0 })) }));
    for (let i = 0; i < N; i++) {
      if (m.arah[i] === null || m.nilai[i] === null) continue;
      for (const k of [bulanKe[i], SETAHUN]) {
        const s = m.data[k].sektor[sektorArah(m.arah[i])];
        m.data[k].n++; s.n++; s.jumlah += m.nilai[i];
        if (m.besar(i)) s.besar++;
      }
    }
    m.tampil = ARAH.map(() => [0, 0]);                      // porsi yang sedang digambar, untuk animasi
  }
  const porsi = (m, k, s) => 100 * m.data[k].sektor[s].n / m.data[k].n;

  // ---------- Bagian gambar yang tetap ----------
  let kini = 0;
  for (const m of MAWAR) {
    const PERSEN = [5, 20, 40, 80], cincin = PERSEN.map(p => svg("circle", { r: jari(p), class: "cincin" }));
    const skala = PERSEN.map(p => svg("text", { x: xy(157.5, jari(p))[0], y: xy(157.5, jari(p))[1], class: "t-cincin" }, p + "%"));
    const huruf = HURUF.map(([h, d]) => svg("text", { x: xy(d, R + 15)[0], y: xy(d, R + 15)[1], class: "t-arah" }, h));
    // Tiap kelopak: garis lapis dalam, garis lapis luar, dan titik ujung
    m.kelopak = ARAH.map(() => [...m.warna.map(stroke => svg("path", { stroke, "stroke-width": .8, fill: "none" })), svg("path", { "stroke-width": 2.7, "stroke-linecap": "round", fill: "none" })]);
    m.penanda = svg("circle", { r: 6, fill: WARNA.buoy, stroke: WARNA.malam, "stroke-width": 1.5 });
    const redupkan = s => m.kelopak.forEach((k, j) => k.forEach(p => p.classList.toggle("redup", s !== null && j !== s)));
    const sasaran = ARAH.map((nama, s) => {                 // bidang sentuh selebar satu arah penuh, lebih besar dari kelopaknya
      const p = svg("path", { d: `M0 0L${titik(s * 45 - 22.5, R)}A${R} ${R} 0 0 1 ${titik(s * 45 + 22.5, R)}Z`, fill: "transparent" });
      const buka = e => {
        const d = m.data[kini].sektor[s];
        petik.tampil(e, [`${awalBesar(nama)}, ${kini === SETAHUN ? "sepanjang tahun" : BULAN_PENUH[kini]}`, `${angka(porsi(m, kini, s), 0)}% jam`,
          d.n ? `Rata-rata ${m.nama} ${angka(d.jumlah / d.n, m.desimal)} ${m.satuan}` : "Tidak pernah tercatat"]);
        redupkan(s);
      };
      p.addEventListener("pointermove", buka); p.addEventListener("pointerdown", buka);
      saatPergi(p, () => { petik.tutup(); redupkan(null); });
      return p;
    });
    m.wadah.append(...cincin, ...m.kelopak.flat(), ...skala, ...huruf, m.penanda, ...sasaran);
  }

  // ---------- Berpindah bulan dengan animasi ----------
  function gambar() {
    for (const m of MAWAR) m.tampil.forEach(([a, b], s) => {
      const r1 = Math.max(PUSAT, jari(a)), r2 = Math.max(PUSAT, jari(a + b)), [dalam, luar, titikUjung] = m.kelopak[s];
      dalam.setAttribute("d", garis(s * 45, PUSAT, r1));
      luar.setAttribute("d", garis(s * 45, r1, r2));
      titikUjung.setAttribute("d", ujung(s * 45, r2));
      titikUjung.setAttribute("stroke", m.warna[r2 - r1 > 1 ? 1 : 0]);
    });
  }
  let bingkai = 0, pasti = 0;
  function animasikan(k) {
    const awal = MAWAR.map(m => m.tampil), akhir = MAWAR.map(m => m.data[k].sektor.map(s => [s.n - s.besar, s.besar].map(v => 100 * v / m.data[k].n)));
    const pasang = p => {
      MAWAR.forEach((m, j) => { m.tampil = akhir[j].map((v, s) => v.map((x, b) => awal[j][s][b] + (x - awal[j][s][b]) * p)); });
      gambar();
    };
    cancelAnimationFrame(bingkai); clearTimeout(pasti);
    if (!gerak.jalan) return pasang(1);
    const mulai = performance.now(), langkah = t => {
      const p = Math.min(1, Math.max(0, (t - mulai) / 450));
      pasang(1 - (1 - p) ** 3);
      if (p < 1) bingkai = requestAnimationFrame(langkah);
    };
    bingkai = requestAnimationFrame(langkah);
    pasti = setTimeout(() => { cancelAnimationFrame(bingkai); pasang(1); }, 600);    // tetap selesai walau browser menahan animasi
  }
  function ke(k) {
    kini = k; animasikan(k);
    if (k < SETAHUN) geser.value = k + 1;
    el("arah-nama").textContent = k === SETAHUN ? "Setahun" : BULAN_PENUH[k];
    geser.setAttribute("aria-valuetext", el("arah-nama").textContent);
    tombolSemua.setAttribute("aria-pressed", k === SETAHUN);

    const [g, a] = MAWAR.map(m => {
      const s = ARAH.reduce((atas, _, j) => (m.data[k].sektor[j].n > m.data[k].sektor[atas].n ? j : atas), 0);
      return { s, teks: `${ARAH[s]} (${angka(porsi(m, k, s), 0)}% jam)` };
    });
    el("arah-arti").textContent = `${k === SETAHUN ? "Sepanjang tahun" : "Di bulan " + BULAN_PENUH[k]}, gelombang paling sering datang dari ${g.teks} dan angin dari ${a.teks}. `
      + (g.s === a.s ? "Arah utamanya sama." : "Arah utamanya berbeda, tanda bahwa banyak gelombang bukan bentukan angin setempat.");
    const isi = el("t-arah").tBodies[0];
    isi.replaceChildren();
    ARAH.forEach((nama, s) => {
      const tr = isi.insertRow();
      [awalBesar(nama), ...MAWAR.map(m => angka(porsi(m, k, s), 0) + "%")].forEach(v => { tr.insertCell().textContent = v; });
    });
  }

  // ---------- Kendali ----------
  let pemutar = null;
  const berhenti = () => { clearInterval(pemutar); pemutar = null; tombolPutar.textContent = "Putar setahun"; };
  tombolPutar.addEventListener("click", () => {
    if (pemutar) return berhenti();
    ke(0); tombolPutar.textContent = "Berhenti";
    pemutar = setInterval(() => { if (kini >= 11) berhenti(); else ke(kini + 1); }, 1100);
  });
  gerak.saatBerubah(() => { if (!gerak.jalan) berhenti(); });
  geser.addEventListener("input", () => { berhenti(); ke(+geser.value - 1); });
  tombolSemua.addEventListener("click", () => { berhenti(); ke(SETAHUN); });

  // Titik kuning di cincin luar: arah pada jam yang sedang dilihat
  const tandai = i => MAWAR.forEach(m => {
    const d = m.arah[i];
    m.penanda.style.display = d === null ? "none" : "";
    if (d !== null) { const [x, y] = xy(d, R); m.penanda.setAttribute("cx", x); m.penanda.setAttribute("cy", y); }
  });
  pilih.saatBerubah(tandai);
  tandai(pilih.i); ke(0);
})();
