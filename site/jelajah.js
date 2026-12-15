// Bagian "Saring sendiri": lima grafik yang saling terhubung dan kalender 1.827 hari.
// Menyaring di satu grafik langsung mengubah semua grafik lain (brushing and linking).
"use strict";

(() => {
  const baris = lengkap.filter(i => mwd[i] !== null), J = baris.length;
  // Tiga grafik pertama disaring dengan rentang (diseret), dua terakhir dengan pilihan (diklik)
  const DIMENSI = [
    { id: "tinggi", judul: "Tinggi gelombang", satuan: "m", arr: wvht, min: 0, maks: 8.5, lebar: .25, tanda: [0, 2, 4, 6, 8], warna: WARNA.gelombang, d: 2 },
    { id: "angin", judul: "Kecepatan angin", satuan: "m/s", arr: wspd, min: 0, maks: 20, lebar: .5, tanda: [0, 5, 10, 15, 20], warna: WARNA.angin, d: 1 },
    { id: "periode", judul: "Periode gelombang", satuan: "detik", arr: dpd, min: 4, maks: 24, lebar: 2, tanda: [4, 8, 12, 16, 20, 24], warna: WARNA.periode, d: 0 },
    { id: "bulan", judul: "Bulan", label: BULAN, nama: BULAN_PENUH, ambil: i => bulanKe[i], warna: WARNA.tinta2 },
    { id: "arah", judul: "Arah datang gelombang", label: ["U", "TL", "T", "TG", "S", "BD", "B", "BL"], nama: ARAH.map(awalBesar), ambil: i => sektorArah(mwd[i]), warna: WARNA.gelombang },
  ];
  for (const D of DIMENSI) {
    D.n = D.label ? D.label.length : Math.round((D.maks - D.min) / D.lebar);
    D.kotak = Uint8Array.from(baris, i => (D.label ? D.ambil(i) : Math.min(D.n - 1, Math.max(0, Math.floor((D.arr[i] - D.min) / D.lebar)))));
    D.semua = new Array(D.n).fill(0);
    D.kotak.forEach(k => D.semua[k]++);
    D.rentang = null;                                       // saringan rentang: [kotak awal, kotak akhir)
    D.dipilih = new Set();                                  // saringan pilihan: bulan atau arah
  }
  const aktif = D => (D.label ? D.dipilih.size > 0 : D.rentang !== null);
  const batas = (D, k) => D.min + k * D.lebar;
  const ribuan = v => v.toLocaleString("id-ID");

  const CONTOH = {
    lemah: { teks: "Gelombang tinggi, angin lemah", tinggi: [4, 8.5], angin: [0, 8] },
    swell: { teks: "Swell musim dingin", periode: [12, 24], bulan: [11, 0, 1] },
    panas: { teks: "Swell musim panas", periode: [12, 24], bulan: [5, 6, 7] },
    tenang: { teks: "Laut tenang", tinggi: [0, 1.25] },
  };

  // ---------- Menyaring ----------
  const lolos = new Uint8Array(J);
  let cocok = 0, hariCocok = new Uint8Array(N / 24);
  function saring() {
    const dipakai = DIMENSI.filter(aktif);
    for (const D of DIMENSI) D.hitung = new Array(D.n).fill(0);
    cocok = 0; hariCocok = new Uint8Array(N / 24);
    for (let k = 0; k < J; k++) {
      const ya = dipakai.every(D => (D.label ? D.dipilih.has(D.kotak[k]) : D.kotak[k] >= D.rentang[0] && D.kotak[k] < D.rentang[1]));
      lolos[k] = ya;
      if (!ya) continue;
      cocok++; hariCocok[Math.floor(baris[k] / 24)]++;
      for (const D of DIMENSI) D.hitung[D.kotak[k]]++;
    }
  }
  let perlu = false;
  function segarkan() {
    if (!perlu) return;
    perlu = false;
    saring(); DIMENSI.forEach(gambar); gambarKalender(); ringkas();
  }
  function perbarui() {                                     // paling banyak sekali per bingkai supaya seretan tetap lancar
    if (perlu) return;
    perlu = true;
    requestAnimationFrame(segarkan); setTimeout(segarkan, 150);
  }

  // ---------- Menggambar satu grafik: garis undak = semua jam, garis bertitik = jam yang cocok ----------
  const T = 188, DASAR = T - 26, ATAS = 10, TEPI = 8;
  function gambar(D) {
    const L = D.svg.clientWidth || 320, lb = (L - 2 * TEPI) / D.n, px = k => TEPI + k * lb;
    D.lb = lb; D.px = px;
    const a = D.semua.map(v => v / J), b = D.hitung.map(v => (cocok ? v / cocok : 0)), maks = Math.max(...a, ...b), y = v => v / maks * (DASAR - ATAS);
    const isi = [svg("path", { d: `M${TEPI} ${DASAR}` + a.map((v, k) => `V${(DASAR - y(v)).toFixed(1)}H${px(k + 1).toFixed(1)}`).join("") + `V${DASAR}`, fill: "#0d2a41", stroke: WARNA.tepi, "stroke-width": 1.2 })];
    const jari = Math.min(5, Math.max(2, lb * .28));
    b.forEach((v, k) => {
      if (!v) return;
      const x = px(k + .5), atas = DASAR - Math.max(1.5, y(v));
      isi.push(svg("path", { d: `M${x} ${DASAR}V${atas}`, stroke: D.warna, "stroke-width": 1.6 }), svg("circle", { cx: x, cy: atas, r: jari, fill: D.warna }));
    });
    isi.push(svg("path", { d: `M${TEPI} ${DASAR}H${L - TEPI}`, stroke: WARNA.redup, "stroke-width": 1.5 }));
    if (D.label) {
      D.label.forEach((h, k) => isi.push(svg("text", { x: px(k) + lb / 2, y: T - 6, "text-anchor": "middle", class: "t-sumbu" + (D.dipilih.has(k) ? " kuat" : "") }, lb < 30 && D.id === "bulan" ? h[0] : h)));
      if (D.fokus !== undefined) isi.push(svg("rect", { x: px(D.fokus) + 1, y: 2, width: lb - 2, height: T - 4, fill: "none", stroke: WARNA.tinta, "stroke-width": 2 }));
    } else {
      D.tanda.forEach(v => isi.push(svg("text", { x: px((v - D.min) / D.lebar), y: T - 6, "text-anchor": v === D.min ? "start" : v === D.maks ? "end" : "middle", class: "t-sumbu" }, v)));
      if (D.rentang) {
        const [x0, x1] = D.rentang.map(px);
        isi.push(svg("rect", { x: x0, y: 0, width: x1 - x0, height: DASAR, fill: WARNA.tinta, "fill-opacity": .08 }));
        for (const x of [x0, x1]) isi.push(svg("path", { d: `M${x} 0V${DASAR}`, stroke: WARNA.tinta, "stroke-width": 1.5 }), svg("circle", { cx: x, cy: DASAR / 2, r: 7.5, fill: WARNA.tinta }));
      }
    }
    D.svg.setAttribute("viewBox", `0 0 ${L} ${T}`);
    D.svg.replaceChildren(...isi);
    D.hapus.hidden = !aktif(D);
    D.teks.textContent = D.label ? [...D.dipilih].sort((p, q) => p - q).map(k => D.label[k]).join(", ")
      : D.rentang ? `${angka(batas(D, D.rentang[0]), D.d)} sampai ${angka(batas(D, D.rentang[1]), D.d)}\u00a0${D.satuan}` : "";
  }

  // ---------- Kendali: mouse, sentuhan, dan keyboard ----------
  const jepit = (v, a, b) => Math.max(a, Math.min(b, v));
  const posisi = (D, e) => e.clientX - D.svg.getBoundingClientRect().left;
  const kotakDi = (D, e) => jepit(Math.floor((posisi(D, e) - TEPI) / D.lb), 0, D.n - 1);
  function keterangan(D, e) {
    const k = kotakDi(D, e);
    petik.tampil(e, [D.label ? D.nama[k] : `${angka(batas(D, k), D.d)} sampai ${angka(batas(D, k + 1), D.d)} ${D.satuan}`, `${ribuan(D.hitung[k])} jam cocok`, `${ribuan(D.semua[k])} jam di seluruh data`]);
  }
  function kendaliPilihan(D) {
    const ganti = k => {
      if (!D.dipilih.delete(k)) D.dipilih.add(k);
      if (D.dipilih.size === D.n) D.dipilih.clear();        // semua dipilih sama dengan tanpa saringan
      perbarui();
    };
    D.svg.addEventListener("pointermove", e => keterangan(D, e));
    D.svg.addEventListener("click", e => { D.fokus = undefined; ganti(kotakDi(D, e)); });
    D.svg.addEventListener("keydown", e => {
      if (e.key === "ArrowRight" || e.key === "ArrowLeft") { D.fokus = ((D.fokus ?? (e.key === "ArrowRight" ? -1 : 0)) + (e.key === "ArrowRight" ? 1 : -1) + D.n) % D.n; gambar(D); }
      else if ((e.key === " " || e.key === "Enter") && D.fokus !== undefined) ganti(D.fokus);
      else if (e.key === "Escape") { D.dipilih.clear(); perbarui(); }
      else return;
      e.preventDefault();
    });
    D.svg.addEventListener("blur", () => { D.fokus = undefined; gambar(D); });
  }
  function kendaliRentang(D) {
    let mode = null, jangkar = 0, awal = null, mulaiX = 0;
    D.svg.addEventListener("pointerdown", e => {
      const x = posisi(D, e), k = (x - TEPI) / D.lb, r = D.rentang, dekat = e.pointerType === "touch" ? 22 : 10;
      D.svg.setPointerCapture(e.pointerId); mulaiX = x;
      if (r && Math.abs(x - D.px(r[0])) < dekat) { mode = "ubah"; jangkar = r[1]; }
      else if (r && Math.abs(x - D.px(r[1])) < dekat) { mode = "ubah"; jangkar = r[0]; }
      else if (r && k > r[0] && k < r[1]) { mode = "geser"; jangkar = k; awal = r; }
      else { mode = "baru"; jangkar = kotakDi(D, e); }
    });
    D.svg.addEventListener("pointermove", e => {
      if (!mode) return keterangan(D, e);
      petik.tutup();
      const x = posisi(D, e), k = (x - TEPI) / D.lb;
      if (mode !== "ubah" && Math.abs(x - mulaiX) < 4) return;
      if (mode === "geser") {
        const d = jepit(Math.round(k - jangkar), -awal[0], D.n - awal[1]);
        D.rentang = awal.map(v => v + d);
      } else if (mode === "baru") {
        const u = kotakDi(D, e);
        D.rentang = [Math.min(u, jangkar), Math.max(u, jangkar) + 1];
      } else {
        let u = jepit(Math.round(k), 0, D.n);
        if (u === jangkar) u = jangkar < D.n ? jangkar + 1 : jangkar - 1;
        D.rentang = [Math.min(u, jangkar), Math.max(u, jangkar)];
      }
      perbarui();
    });
    D.svg.addEventListener("pointerup", e => {              // klik biasa di luar rentang = hapus saringan
      const diam = Math.abs(posisi(D, e) - mulaiX) < 4;
      if (mode === "baru" && diam && D.rentang) { D.rentang = null; perbarui(); }
      else if (diam && e.pointerType === "touch") keterangan(D, e);
      mode = null;
    });
    D.svg.addEventListener("pointercancel", () => { mode = null; });
    D.svg.addEventListener("keydown", e => {
      const g = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0, r = D.rentang, seperempat = Math.ceil(D.n / 4);
      if (e.key === "Escape") D.rentang = null;
      else if (!g) return;
      else if (!r) D.rentang = g > 0 ? [0, seperempat] : [D.n - seperempat, D.n];
      else if (e.shiftKey) D.rentang = [r[0], jepit(r[1] + g, r[0] + 1, D.n)];
      else if (r[0] + g >= 0 && r[1] + g <= D.n) D.rentang = r.map(v => v + g);
      e.preventDefault(); perbarui();
    });
  }
  for (const D of DIMENSI) {
    const kotak = document.createElement("div"), kepala = document.createElement("div"), judul = document.createElement("h3");
    kotak.className = "saring"; kepala.className = "saring-kepala"; judul.textContent = D.judul;
    D.teks = document.createElement("span");
    D.hapus = document.createElement("button");
    D.hapus.type = "button"; D.hapus.textContent = "Hapus"; D.hapus.setAttribute("aria-label", "Hapus saringan " + D.judul.toLowerCase());
    D.hapus.addEventListener("click", () => { D.rentang = null; D.dipilih.clear(); perbarui(); D.svg.focus({ preventScroll: true }); });
    D.svg = svg("svg", { tabindex: 0, role: "group", class: D.label ? "pilih" : "seret", "aria-label": D.judul + (D.label
      ? ". Klik salah satu untuk memilih. Dengan keyboard: panah kiri dan kanan berpindah, spasi memilih."
      : ". Seret untuk memilih rentang. Dengan keyboard: panah menggeser rentang, Shift dan panah mengubah lebarnya, Escape menghapus.") });
    saatPergi(D.svg, () => petik.tutup());
    (D.label ? kendaliPilihan : kendaliRentang)(D);
    kepala.append(judul, D.teks, D.hapus); kotak.append(kepala, D.svg);
    el(D.label ? "saring-pilihan" : "saring-rentang").append(kotak);
  }

  // ---------- Kalender: satu baris per tahun, satu kolom per hari ----------
  const kal = el("kalender"), g = kal.getContext("2d");
  const TB = 34, KIRI = 44, KEPALA = 24;                    // tinggi baris, ruang nama tahun, ruang nama bulan
  // Kolom memakai kalender tahun kabisat supaya bulan sejajar antartahun
  const kolomTanggal = (bulan, tgl) => (Date.UTC(2020, bulan, tgl) - Date.UTC(2020, 0, 1)) / HARI;
  const KOLOM = harianWvht.map((_, d) => kolomTanggal(waktu[d * 24].getUTCMonth(), waktu[d * 24].getUTCDate()));
  const adaData = new Uint8Array(N / 24);
  baris.forEach(i => { adaData[Math.floor(i / 24)] = 1; });
  const warnaHari = n => (n === 0 ? "#173550" : n <= 6 ? "#2f6cae" : n <= 15 ? "#6fb0f2" : "#e0effd");        // makin terang, makin banyak jam cocok
  let hariSorot = -1;
  function gambarKalender() {
    const L = kal.clientWidth, H = KEPALA + 5 * TB, dpr = Math.min(devicePixelRatio || 1, 2), lb = (L - KIRI) / 366;
    if (!L) return;
    if (kal.width !== Math.round(L * dpr)) { kal.width = Math.round(L * dpr); kal.height = H * dpr; }
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, L, H);
    g.font = '15px "Sofia Sans", sans-serif'; g.fillStyle = WARNA.tinta2; g.textBaseline = "middle";
    BULAN.forEach((b, m) => g.fillText(L < 600 ? b[0] : b, KIRI + kolomTanggal(m, 1) * lb, 10));
    for (let y = 0; y < 5; y++) g.fillText(2020 + y, 0, KEPALA + y * TB + (TB - 5) / 2);
    const kotak = d => [KIRI + KOLOM[d] * lb, KEPALA + (waktu[d * 24].getUTCFullYear() - 2020) * TB, Math.max(lb - (lb > 2.4 ? .6 : 0), .9), TB - 5];
    hariCocok.forEach((n, d) => { if (adaData[d]) { g.fillStyle = warnaHari(n); g.fillRect(...kotak(d)); } });
    const lingkari = (d, warna) => { const [x, y, w, h] = kotak(d); g.strokeStyle = warna; g.lineWidth = 3; g.strokeRect(x - 2, y - 2, w + 4, h + 4); };
    lingkari(Math.floor(pilih.i / 24), WARNA.buoy);
    if (hariSorot >= 0) lingkari(hariSorot, WARNA.tinta);
  }
  function hariDi(e) {
    const r = kal.getBoundingClientRect(), kolom = Math.floor((e.clientX - r.left - KIRI) / ((r.width - KIRI) / 366)), y = Math.floor((e.clientY - r.top - KEPALA) / TB);
    if (kolom < 0 || kolom > 365 || y < 0 || y > 4) return -1;
    const t = new Date(Date.UTC(2020, 0, 1 + kolom)), d = Math.round((Date.UTC(2020 + y, t.getUTCMonth(), t.getUTCDate()) - MULAI) / HARI);
    return KOLOM[d] === kolom ? d : -1;                     // 29 Februari tidak ada di tahun biasa
  }
  function jamPuncak(d) {                                   // jam bergelombang tertinggi di hari itu, mengutamakan jam yang cocok
    const hari = baris.map((i, k) => [i, lolos[k]]).filter(([i]) => Math.floor(i / 24) === d), pas = hari.filter(([, ya]) => ya);
    return (pas.length ? pas : hari).reduce((a, [i]) => (a < 0 || wvht[i] > wvht[a] ? i : a), -1);
  }
  kal.addEventListener("pointermove", e => {
    const d = hariDi(e);
    if (d !== hariSorot) { hariSorot = d; gambarKalender(); }
    if (d < 0) return petik.tutup();
    petik.tampil(e, [tanggal(waktu[d * 24], true), adaData[d] ? `${hariCocok[d]} jam cocok` : "Tidak ada data", harianWvht[d] === null ? "" : `Rata-rata gelombang ${angka(harianWvht[d], 2)} m`]);
  });
  saatPergi(kal, () => { hariSorot = -1; petik.tutup(); gambarKalender(); });
  kal.addEventListener("click", e => {
    const d = hariDi(e);
    if (d >= 0 && adaData[d]) { petik.tutup(); pilih.ubah(jamPuncak(d)); keLaut(); }
  });

  // ---------- Ringkasan angka ----------
  const RATA = { tinggi: rata(baris.map(i => wvht[i])), angin: rata(baris.map(i => wspd[i])) };
  const jamCocok = () => baris.filter((_, k) => lolos[k]);
  function ringkas() {
    const idx = jamCocok(), hari = hariCocok.reduce((s, v) => s + (v > 0), 0), ada = DIMENSI.some(aktif);
    el("s-jam").textContent = ribuan(cocok);
    el("s-jam-arti").textContent = `jam cocok, ${angka(100 * cocok / J, cocok && cocok / J < .1 ? 1 : 0)}% dari data`;
    el("s-tinggi").textContent = cocok ? angka(rata(idx.map(i => wvht[i])), 2) + " m" : "Kosong";
    el("s-tinggi-arti").textContent = `rata-rata gelombang (semua data ${angka(RATA.tinggi, 2)} m)`;
    el("s-angin").textContent = cocok ? angka(rata(idx.map(i => wspd[i])), 1) + " m/s" : "Kosong";
    el("s-angin-arti").textContent = `rata-rata angin (semua data ${angka(RATA.angin, 1)} m/s)`;
    el("s-arti").textContent = !ada ? "Belum ada saringan, jadi semua jam ditampilkan. Seret di salah satu grafik untuk mulai."
      : cocok ? `Jam yang cocok tersebar di ${ribuan(hari)} hari. Klik satu hari di kalender untuk melihat lautnya.`
        : "Tidak ada jam yang cocok. Perlebar salah satu saringan, atau hapus semuanya.";
    el("s-lihat").disabled = !cocok; el("s-hapus").disabled = !ada;
    document.querySelectorAll("[data-contoh]").forEach(b => b.setAttribute("aria-pressed", samaDengan(CONTOH[b.dataset.contoh])));
  }

  // ---------- Contoh saringan ----------
  const keKotak = (D, r) => r.map(v => Math.round((v - D.min) / D.lebar));
  const urutkan = s => [...s].sort((a, b) => a - b).join();
  const samaDengan = c => DIMENSI.every(D => (D.label ? urutkan(D.dipilih) === urutkan(c[D.id] ?? []) : String(D.rentang) === String(c[D.id] ? keKotak(D, c[D.id]) : null)));
  function pakai(c) {
    for (const D of DIMENSI) {
      D.rentang = !D.label && c[D.id] ? keKotak(D, c[D.id]) : null;
      D.dipilih = new Set(D.label ? c[D.id] : []);
    }
    perbarui();
  }
  Object.entries(CONTOH).forEach(([id, c]) => {
    const b = document.createElement("button");
    b.type = "button"; b.textContent = c.teks; b.dataset.contoh = id;
    b.addEventListener("click", () => pakai(c)); el("contoh").append(b);
  });
  el("s-hapus").addEventListener("click", () => pakai({}));
  el("s-lihat").addEventListener("click", () => { const idx = jamCocok(); pilih.ubah(idx[Math.floor(Math.random() * idx.length)]); keLaut(); });

  let tunda = 0;
  addEventListener("resize", () => { clearTimeout(tunda); tunda = setTimeout(perbarui, 120); });
  pilih.saatBerubah(gambarKalender);
  pakai(CONTOH.lemah);
  document.fonts?.ready.then(perbarui);
})();
