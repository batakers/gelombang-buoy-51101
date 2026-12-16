// Grafik interaktif dengan Plotly, digambar dengan bahasa yang sama seperti poster dan lanskap:
// data mentah = garis tipis dengan titik di ujungnya, ringkasan = satu garis terang yang bercahaya.
"use strict";

(() => {
  const C = WARNA;
  const TERANG = { gelombang: "#d6e9fd", angin: "#ffd9c4" };             // versi terang untuk garis ringkasan
  const SKALA_PERIODE = [[0, "#1f7468"], [.33, "#2fa58f"], [.66, "#8edccb"], [1, "#e6f9f4"]];
  const HURUF = '"Sofia Sans", sans-serif';
  const sentuh = matchMedia("(pointer: coarse)").matches;

  Plotly.register({
    moduleType: "locale", name: "id",
    dictionary: {},
    format: {
      days: ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"], shortDays: ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"],
      months: BULAN_PENUH, shortMonths: BULAN, decimal: ",", thousands: ".", date: "%d/%m/%Y",
    },
  });
  if (sentuh) el("petunjuk-seret").textContent = "Ketuk satu titik untuk melihat lautnya pada waktu itu.";
  const KONFIG = { responsive: true, displayModeBar: false, locale: "id", doubleClick: "reset", showTips: false };
  const TANGGAL_SUMBU = [{ dtickrange: [null, 36e5], value: "%H.%M\n%-d %b %Y" }, { dtickrange: [36e5, 864e5], value: "%H.%M\n%-d %b" }, { dtickrange: [864e5, "M1"], value: "%-d %b\n%Y" }, { dtickrange: ["M1", "M6"], value: "%b\n%Y" }, { dtickrange: ["M12", null], value: "%Y" }];
  const GARIS_BIDIK = { spikecolor: C.tinta2, spikethickness: 1, spikedash: "solid" };
  const sumbu = (judul, lain = {}) => ({
    title: judul ? { text: judul, font: { size: 14, color: C.tinta2 }, standoff: 8 } : undefined,
    gridcolor: C.garis, linecolor: C.redup, zeroline: false, tickfont: { size: 14, color: C.tinta2 }, fixedrange: true, ...lain,
  });
  const tata = lain => ({
    font: { family: HURUF, size: 15, color: C.tinta }, separators: ",.",
    paper_bgcolor: C.malam, plot_bgcolor: C.malam, margin: { l: 58, r: 12, t: 12, b: 40 }, showlegend: false,
    hoverlabel: { bgcolor: C.panel, bordercolor: C.redup, font: { family: HURUF, size: 15, color: C.tinta } },
    dragmode: sentuh ? false : "zoom", ...lain,
  });
  const garisJam = i => ({ type: "line", xref: "x", yref: "paper", x0: iso[i], x1: iso[i], y0: 0, y1: 1, line: { color: C.buoy, width: 3 }, layer: "below" });
  const tekan = (wadah, cocok) => wadah.querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", cocok(b)));
  const tooltipWaktu = (idx) => idx.map(i => [
    wvht[i] === null ? "tidak ada data" : angka(wvht[i], 2) + " m", wspd[i] === null ? "tidak ada data" : angka(wspd[i], 1) + " m/s", dpd[i] === null ? "tidak ada data" : angka(dpd[i], 1) + " detik"]);

  // ---------- Tanda yang dipakai berulang ----------
  // Garis ringkasan: satu garis terang di atas dua garis lebar yang samar, supaya tampak bercahaya
  const bercahaya = (x, y, warna, terang, lain = {}) => [[13, .1], [6, .22], [2.4, 1]].map(([width, opacity], n) => ({
    x, y, mode: "lines", opacity, hoverinfo: "skip", connectgaps: false, ...lain, line: { color: n === 2 ? terang : warna, width, ...lain.line }, ...(n === 2 ? lain.atas : {}),
  }));
  // Garis tegak dari nilai dasar sampai nilai data; titiknya digambar terpisah supaya bisa diarahkan dan diklik
  function tegak(x, y, warna, lain = {}, dasar = 0, width = 1.5) {
    const gx = [], gy = [];
    x.forEach((v, k) => { if (y[k] !== null) { gx.push(v, v, null); gy.push(dasar, y[k], null); } });
    return { x: gx, y: gy, mode: "lines", line: { color: warna, width }, hoverinfo: "skip", ...lain };
  }
  const buih = (x, y, lain = {}) => ({ x: x.filter((_, k) => y[k] >= 4), y: y.filter(v => v >= 4), mode: "markers", marker: { size: 4.5, color: C.swell }, hoverinfo: "skip", ...lain });

  // ---------- Gerakan ----------
  // Menggambar ulang grafik Plotly butuh 30 sampai 65 ms, terlalu lambat untuk gerakan halus. Selama bergerak, bagian yang
  // berubah dilukis di kanvas tipis di atas grafiknya, lalu Plotly menggambar keadaan akhirnya.
  function lapisan(wadah) {
    const k = document.createElement("canvas"), g = k.getContext("2d"); k.className = "lapisan"; k.setAttribute("aria-hidden", "true"); wadah.append(k);
    return {
      mulai() {
        const f = wadah._fullLayout, dpr = Math.min(devicePixelRatio || 1, 2), L = wadah.clientWidth, T = wadah.clientHeight;
        if (k.width !== Math.round(L * dpr) || k.height !== Math.round(T * dpr)) { k.width = Math.round(L * dpr); k.height = Math.round(T * dpr); }
        g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, L, T); g.lineCap = g.lineJoin = "round";
        return { g, f, x: v => f.xaxis._offset + f.xaxis.l2p(v), y: (v, sumbuY = "yaxis") => f[sumbuY]._offset + f[sumbuY].l2p(v) };     // tanggal dalam milidetik
      },
      selesai() { k.width = k.height = 0; wadah.querySelectorAll(".scatterlayer .trace").forEach(e => { e.style.visibility = ""; }); },
      sembunyikan(daftar) { const e = wadah.querySelectorAll(".scatterlayer .trace"); daftar.forEach(n => { if (e[n]) e[n].style.visibility = "hidden"; }); },
    };
  }
  // Menjalankan pasang(0..1) selama beberapa milidetik, lalu akhir(). Tanpa gerakan, langsung ke akhir
  function peralihan() {
    let bingkai = 0, pasti = 0;
    const batal = () => { cancelAnimationFrame(bingkai); clearTimeout(pasti); bingkai = pasti = 0; };
    return {
      batal,
      mulai(lama, pasang, akhir) {
        batal(); if (!gerak.jalan) return akhir();
        const awal = performance.now(), tutup = () => { batal(); akhir(); };
        const langkah = t => { const p = Math.min(1, Math.max(0, (t - awal) / lama)); if (p >= 1 || !gerak.jalan) return tutup(); pasang(p < .5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2); bingkai = requestAnimationFrame(langkah); };
        bingkai = requestAnimationFrame(langkah); pasti = setTimeout(tutup, lama + 300);          // tetap selesai walau browser menahan animasi
      },
    };
  }
  function lukisBercahaya(g, titik, warna, terang) {                     // pasangan kanvas dari bercahaya()
    const p = new Path2D(); let pena = false;
    for (const t of titik) { if (!t) { pena = false; continue; } if (pena) p.lineTo(t[0], t[1]); else p.moveTo(t[0], t[1]); pena = true; }
    for (const [tebal, pekat, w] of [[13, .1, warna], [6, .22, warna], [2.4, 1, terang]]) { g.globalAlpha = pekat; g.strokeStyle = w; g.lineWidth = tebal; g.stroke(p); }
    g.globalAlpha = 1;
  }

  // ---------- Urutan menggambar ----------
  // Menggambar semua grafik sekaligus membuat halaman di HP membeku beberapa detik. Karena itu tiap grafik digambar bergiliran
  // dengan jeda, supaya halaman tetap bisa digulir. Kalau kendalinya disentuh lebih dulu, grafiknya digambar saat itu juga.
  const giliran = [];
  function bergilir(gambar) {
    let sudah = false; const siapkan = () => { if (!sudah) { sudah = true; gambar(); } };
    giliran.push(siapkan); return siapkan;
  }

  // ---------- 1. Lima tahun: gelombang dan angin, dua panel dengan satu sumbu waktu ----------
  const G_WAKTU = el("g-waktu");
  const AWAL = iso[0], AKHIR = "2025-01-01T00:00";
  let modeWaktu = "";
  const LABEL_HARI = harianWvht.map((v, d) => [v === null ? "tidak ada data" : angka(v, 2) + " m", harianWspd[d] === null ? "tidak ada data" : angka(harianWspd[d], 1) + " m/s", harianDpd[d] === null ? "tidak ada data" : angka(harianDpd[d], 1) + " detik"]);
  const TEKS = { wvht: "Gelombang <b>%{customdata[0]}</b><extra></extra>", wspd: "Angin <b>%{customdata[1]}</b><extra></extra>", dpd: "Periode <b>%{customdata[2]}</b><extra></extra>", gabung: "Gelombang <b>%{customdata[0]}</b>, periode %{customdata[2]}<extra></extra>" };
  function dataWaktu(a, b) {
    // Rentang panjang: rata-rata harian. Rentang pendek (di bawah 130 hari): data per jam.
    if (b - a > 130 * 24) {
      modeWaktu = "harian";
      const tipis = (y, warna, yaxis, hovertemplate) => ({ x: tanggalHarian, y, yaxis, mode: "lines", line: { color: warna, width: 1.1 }, opacity: .75, customdata: LABEL_HARI, hovertemplate, connectgaps: false });
      const bulan = (kunci, yaxis) => bercahaya(bulanan.map(m => m.t.toISOString().slice(0, 10)), bulanan.map(m => m[kunci]), C[yaxis === "y" ? "gelombang" : "angin"], TERANG[yaxis === "y" ? "gelombang" : "angin"], { yaxis, line: { shape: "spline", smoothing: .6 } });
      return [tipis(harianWvht, C.gelombang, "y", TEKS.gabung), tipis(harianWspd, C.angin, "y2", TEKS.wspd), ...bulan("wvht", "y"), ...bulan("wspd", "y2"), buih(tanggalHarian, harianWvht)];
    }
    modeWaktu = "jam";
    a = Math.max(0, a); b = Math.min(N, b);
    const idx = Array.from({ length: b - a }, (_, k) => a + k), x = iso.slice(a, b), teks = tooltipWaktu(idx);
    const garis = (arr, warna, yaxis, hovertemplate) => ({ x, y: arr.slice(a, b), yaxis, mode: "lines", line: { color: warna, width: 1.8 }, customdata: teks, hovertemplate, connectgaps: false });
    return [garis(wvht, C.gelombang, "y", TEKS.gabung), garis(wspd, C.angin, "y2", TEKS.wspd), buih(x, wvht.slice(a, b))];
  }
  let rentang = [AWAL, AKHIR];
  function gambarWaktu() {
    const a = Math.floor((Date.parse(rentang[0] + "Z") - MULAI) / JAM), b = Math.ceil((Date.parse(rentang[1] + "Z") - MULAI) / JAM);
    const jejak = dataWaktu(a, b);
    el("resolusi").textContent = modeWaktu === "harian" ? "Garis tipis adalah rata-rata harian, garis terang rata-rata bulanan. Titik putih menandai hari dengan rata-rata 4 m atau lebih." : "Garis menunjukkan data per jam. Titik putih menandai jam dengan gelombang 4 m atau lebih.";
    Plotly.react(G_WAKTU, jejak, tata({
      hovermode: "x unified", hoversubplots: "axis",
      xaxis: sumbu("", { type: "date", range: rentang.slice(), fixedrange: sentuh, showgrid: false, anchor: "y2", tickformatstops: TANGGAL_SUMBU, ...GARIS_BIDIK, hoverformat: modeWaktu === "harian" ? "%-d %B %Y" : "%-d %B %Y, %H.%M UTC" }),
      yaxis: sumbu("Gelombang (m)", { domain: [.54, 1], range: [0, modeWaktu === "harian" ? 7 : 9], dtick: 2 }),
      yaxis2: sumbu("Angin (m/s)", { domain: [0, .44], range: [0, modeWaktu === "harian" ? 16 : 20.5], dtick: 5 }),
      shapes: [garisJam(pilih.i)],
    }), KONFIG);
  }
  const rapikan = v => new Date(typeof v === "number" ? v : Date.parse(String(v).replace(" ", "T").slice(0, 19) + (String(v).length > 10 ? "Z" : "T00:00Z"))).toISOString().slice(0, 16);
  const siapkanWaktu = bergilir(() => {
    gambarWaktu();
    G_WAKTU.on("plotly_relayout", e => {
      if (e["xaxis.range[0]"]) rentang = [rapikan(e["xaxis.range[0]"]), rapikan(e["xaxis.range[1]"])];
      else if (e["xaxis.range"]) rentang = e["xaxis.range"].map(rapikan);
      else return;
      tekan(el("rentang"), () => false); gambarWaktu();
    });
    G_WAKTU.on("plotly_doubleclick", () => { aturTahun("semua"); return false; });
    G_WAKTU.on("plotly_click", e => {
      const x = String(e.points[0].x).replace(" ", "T");
      const i = x.length > 10 ? indeksJam(x.slice(0, 16)) : indeksJam(x + "T12:00");
      pilih.ubah(i); keLaut();
    });
  });
  function aturTahun(y) {
    siapkanWaktu();
    rentang = y === "semua" ? [AWAL, AKHIR] : [`${y}-01-01T00:00`, `${+y + 1}-01-01T00:00`];
    tekan(el("rentang"), b => b.dataset.tahun === y); gambarWaktu();
  }
  el("rentang").addEventListener("click", e => { if (e.target.dataset.tahun) aturTahun(e.target.dataset.tahun); });

  // ---------- 2. Angin dan gelombang menurut bulan ----------
  const PILIHAN = [["Semua", null, "sepanjang tahun"], ["Musim dingin", [11, 0, 1], "di musim dingin (Desember sampai Februari)"], ["Musim panas", [5, 6, 7], "di musim panas (Juni sampai Agustus)"],
    ...BULAN.map((b, m) => [b, [m], "di bulan " + BULAN_PENUH[m]])];
  PILIHAN.forEach(([nama], k) => {
    const b = document.createElement("button"); b.type = "button"; b.textContent = nama; b.dataset.k = k; el(k < 3 ? "bulan-musim" : "bulan-nama").append(b);
  });
  const PER_BULAN = BULAN.map((_, m) => ringkasBulan([m]));
  let bulanPilih = 0, jamBisa = null;
  const KX = .5, KY = .25, NX = 40, NY = 36;                // tiap titik mewakili 0,5 m/s x 0,25 m
  const G_SEBAR = el("g-sebar"), pusatX = k => (k % NX + .5) * KX, pusatY = k => (Math.floor(k / NX) + .5) * KY;
  let bentukKini = null;                                    // ukuran dan periode tiap titik yang sedang tampil, untuk peralihan antarbulan
  const ringkasPilihan = k => ringkasBulan(PILIHAN[k][1]);
  function hitungBentuk(idx) {
    const n = new Uint32Array(NX * NY), s = new Float64Array(NX * NY);
    for (const i of idx) {
      const k = Math.min(NY - 1, Math.floor(wvht[i] / KY)) * NX + Math.min(NX - 1, Math.floor(wspd[i] / KX));
      n[k]++; s[k] += dpd[i];
    }
    const maks = Math.max(...n), petak = Math.min((G_SEBAR.clientWidth - 130) / NX, (G_SEBAR.clientHeight - 64) / NY);   // petak: jarak antartitik di layar
    // luas titik sebanding dengan jumlah jam; titik berisi sedikit jam dibuat minimal 2,8 piksel supaya tetap terlihat
    return { n, ukuran: Float32Array.from(n, v => (v ? Math.max(2.8, Math.sqrt(v / maks) * petak * 1.35) : 0)), periode: Float32Array.from(n, (v, k) => (v ? s[k] / v : 0)) };
  }
  function gambarSebar() { gambarTitik(ringkasPilihan(bulanPilih).idx); jelaskanBulan(); }
  function jelaskanBulan() {
    const { r, swell } = ringkasPilihan(bulanPilih), frasa = PILIHAN[bulanPilih][2];
    el("r-nilai").textContent = angka(r, 2); el("r-swell").textContent = angka(swell, 0) + "%";
    el("r-arti").textContent = `Hubungan angin dan gelombang ${frasa} ` + (r >= .6 ? "tergolong erat: saat angin kencang, gelombangnya cenderung ikut tinggi." : r >= .4 ? "tergolong sedang: angin kencang sering disertai gelombang tinggi, tetapi banyak pengecualiannya." : "tergolong longgar: gelombang tinggi sering datang walaupun anginnya lemah.");
    tekan(el("bulan"), b => +b.dataset.k === bulanPilih);
    gambarBulan();
  }
  function gambarTitik(idx) {
    const bentuk = hitungBentuk(idx), { n, ukuran, periode } = bentuk, isi = [...n.keys()].filter(k => n[k]);
    const i = pilih.i; jamBisa = idx.includes(i) ? i : null; pindahBulan.batal(); bentukKini = bentuk;
    Plotly.react(G_SEBAR, [
      { x: isi.map(pusatX), y: isi.map(pusatY), customdata: isi.map(k => [angka(n[k], 0), angka(periode[k], 1)]), mode: "markers",
        marker: { opacity: 1, size: isi.map(k => ukuran[k]), color: isi.map(k => periode[k]), colorscale: SKALA_PERIODE, cmin: 6, cmax: 18, line: { width: 0 },
          colorbar: { title: { text: "Periode (detik)", side: "right", font: { size: 14, color: C.tinta2 } }, thickness: 6, outlinewidth: 0, tickfont: { size: 14, color: C.tinta2 }, len: .9, tickvals: [6, 9, 12, 15, 18] } },
        hovertemplate: "Angin sekitar %{x:.1f} m/s<br>Gelombang sekitar %{y:.1f} m<br>Periode rata-rata %{customdata[1]} detik<br>%{customdata[0]} jam<extra></extra>" },
      { x: jamBisa === null ? [] : [wspd[i]], y: jamBisa === null ? [] : [wvht[i]], mode: "markers", marker: { size: 15, color: C.buoy, line: { color: C.malam, width: 2 } }, hovertemplate: `Jam yang sedang dilihat:<br>${tanggal(waktu[i])}, ${pukul(waktu[i])}<extra></extra>` },
    ], tata({ hovermode: "closest", xaxis: sumbu("Kecepatan angin (m/s)", { range: [0, 20], dtick: 5 }), yaxis: sumbu("Tinggi gelombang (m)", { range: [0, 9], dtick: 1 }), margin: { l: 58, r: 8, t: 12, b: 52 }, dragmode: false }), KONFIG);
    lapisanSebar?.selesai();
  }

  // Pindah bulan: tiap titik membesar atau mengecil di tempatnya, sehingga awannya tampak berubah bentuk
  const pindahBulan = peralihan(); let lapisanSebar = null;
  const RGB = SKALA_PERIODE.map(([p, hex]) => [p, [1, 3, 5].map(k => parseInt(hex.slice(k, k + 2), 16))]);
  function warnaPeriode(v) {
    const p = Math.max(0, Math.min(1, (v - 6) / 12)), k = Math.max(1, RGB.findIndex(([a]) => a >= p)), [a, w] = RGB[k - 1], [b, u] = RGB[k], f = (p - a) / (b - a);
    return `rgb(${w.map((x, n) => Math.round(x + (u[n] - x) * f)).join()})`;
  }
  function keBulan(k) {
    siapkanSebar();
    const awal = bentukKini; bulanPilih = k;
    if (!gerak.jalan) return gambarSebar();
    const { idx } = ringkasPilihan(k), akhir = hitungBentuk(idx), jam = idx.includes(pilih.i) ? pilih.i : null;
    jelaskanBulan(); lapisanSebar.sembunyikan([0, 1]);
    pindahBulan.mulai(700, p => {
      const { g, x, y } = lapisanSebar.mulai(), ukuran = new Float32Array(NX * NY), periode = new Float32Array(NX * NY);
      for (let c = 0; c < NX * NY; c++) {
        const a = awal.ukuran[c], b = akhir.ukuran[c]; if (!a && !b) continue;
        ukuran[c] = a + (b - a) * p; periode[c] = !a ? akhir.periode[c] : !b ? awal.periode[c] : awal.periode[c] + (akhir.periode[c] - awal.periode[c]) * p;
        if (ukuran[c] < .3) continue;
        g.fillStyle = warnaPeriode(periode[c]); g.beginPath(); g.arc(x(pusatX(c)), y(pusatY(c)), ukuran[c] / 2, 0, 7); g.fill();
      }
      if (jam !== null) { g.fillStyle = C.buoy; g.strokeStyle = C.malam; g.lineWidth = 2; g.beginPath(); g.arc(x(wspd[jam]), y(wvht[jam]), 7.5, 0, 7); g.fill(); g.stroke(); }
      bentukKini = { ukuran, periode };
    }, () => gambarTitik(idx));
  }
  let pemutarBulan = null;
  const tombolBulan = el("bulan-putar"), berhentiBulan = () => { clearInterval(pemutarBulan); pemutarBulan = null; tombolBulan.textContent = "Putar setahun"; };
  tombolBulan.addEventListener("click", () => {
    if (pemutarBulan) return berhentiBulan();
    keBulan(3); tombolBulan.textContent = "Berhenti";       // 3 = Januari di PILIHAN
    pemutarBulan = setInterval(() => { if (bulanPilih >= 14) berhentiBulan(); else keBulan(bulanPilih + 1); }, 1400);
  });
  function gambarBulan() {
    const daftar = PILIHAN[bulanPilih][1], aktif = m => !daftar || daftar.includes(m);
    // Garis naik untuk korelasi, garis turun untuk porsi swell; batang tak terlihat di atasnya memperluas bidang klik
    const panel = (nilai, warna, yaxis, hovertemplate) => {
      const warnai = BULAN.map((_, m) => (aktif(m) ? warna : C.redup));
      return [
        { type: "bar", x: BULAN, y: nilai, yaxis, width: .05, marker: { color: warnai }, hoverinfo: "skip" },
        { x: BULAN, y: nilai, yaxis, mode: "markers", marker: { size: 11, color: warnai }, hoverinfo: "skip" },
        { type: "bar", x: BULAN, y: nilai, yaxis, width: .9, marker: { color: "rgba(0,0,0,0)" }, hovertemplate },
      ];
    };
    Plotly.react("g-bulan", [
      ...panel(PER_BULAN.map(b => b.r), C.gelombang, "y", "%{x}: korelasi %{y:.2f}<extra></extra>"),
      ...panel(PER_BULAN.map(b => b.swell), C.swell, "y2", "%{x}: swell pada %{y:.0f}% jam<extra></extra>"),
    ], tata({
      barmode: "overlay", xaxis: sumbu("", { tickvals: BULAN, ticktext: el("g-bulan").clientWidth < 420 ? BULAN.map(b => b[0]) : BULAN, tickangle: 0, showgrid: false, anchor: "free", position: .545, side: "bottom", ticks: "", showline: false }), dragmode: false, margin: { l: 58, r: 4, t: 26, b: 6 },
      yaxis: sumbu("", { domain: [.56, 1], range: [0, .85], tickvals: [0, .4, .8] }), yaxis2: sumbu("", { domain: [0, .41], range: [75, 0], tickvals: [0, 30, 60], ticksuffix: "%" }),
      annotations: [["Korelasi angin dan gelombang", 0, 1.02, "left"], ["Porsi jam berisi swell", .54, 0, "center"]].map(([text, x, y, xanchor]) => ({ text, xref: "paper", yref: "paper", x, y, xanchor, yanchor: "bottom", showarrow: false, font: { size: 14, color: C.tinta2 } })),
    }), KONFIG);
  }
  el("bulan").addEventListener("click", e => { if (e.target.dataset.k) { berhentiBulan(); keBulan(+e.target.dataset.k); } });
  const siapkanSebar = bergilir(() => {
    gambarSebar(); lapisanSebar = lapisan(G_SEBAR);
    el("g-bulan").on("plotly_click", e => { berhentiBulan(); keBulan(3 + BULAN.indexOf(e.points[0].x)); });
  });

  // ---------- 3. Kejadian gelombang tinggi: satu garis tegak dari batas 4 m sampai puncaknya ----------
  let kPilih = kejadian.findIndex(k => k.i === MOMEN.rekor);
  const pilihan = el("pilih-kejadian");
  kejadian.map((k, n) => [k, n]).sort((a, b) => b[0].tinggi - a[0].tinggi).forEach(([k, n]) => {
    pilihan.append(new Option(`${angka(k.tinggi, 2)} m, ${tanggal(waktu[k.i], true)}`, n));
    const tr = el("t-kejadian").tBodies[0].insertRow();
    [`${tanggal(waktu[k.i])}, ${pukul(waktu[k.i]).slice(0, 5)}`, angka(k.tinggi, 2), angka(k.angin12, 1), angka(k.periode, 1), k.periode >= 12 ? "Swell" : "Periode pendek"].forEach(v => { tr.insertCell().textContent = v; });
  });
  function gambarKejadian() {
    const jejak = [[k => k.periode < 12, C.gelombang], [k => k.periode >= 12, C.swell]].flatMap(([cocok, warna]) => {
      const d = kejadian.map((k, n) => [k, n]).filter(([k]) => cocok(k)), x = d.map(([k]) => iso[k.i]), y = d.map(([k]) => k.tinggi);
      return [tegak(x, y, warna, {}, 4), { x, y, customdata: d.map(([k, n]) => [n, tanggal(waktu[k.i], true), angka(k.tinggi, 2), angka(k.angin12, 1), angka(k.periode, 1)]), mode: "markers", marker: { size: 9, color: warna, line: { width: 0 } },
        hovertemplate: "%{customdata[1]}<br>Gelombang %{customdata[2]} m<br>Angin 12 jam sebelumnya %{customdata[3]} m/s<br>Periode %{customdata[4]} detik<extra></extra>" }];
    });
    const k = kejadian[kPilih];
    jejak.push(tegak([iso[k.i]], [k.tinggi], C.buoy, {}, 4, 4), { x: [iso[k.i]], y: [k.tinggi], mode: "markers", marker: { size: 17, color: C.buoy, line: { width: 0 } }, hoverinfo: "skip" });
    Plotly.react("g-kejadian", jejak, tata({
      hovermode: "closest", hoverdistance: 24, dragmode: false, margin: { l: 58, r: 12, t: 12, b: 32 },
      xaxis: sumbu("", { type: "date", range: ["2019-12-05", "2025-01-25"], showgrid: false, dtick: "M12", tick0: "2020-01-01", tickformat: "%Y" }), yaxis: sumbu("Puncak (m)", { range: [3.8, 9], dtick: 1 }),
    }), KONFIG);
    gambarAnatomi(k);
    pilihan.value = kPilih;
  }
  const G_ANATOMI = el("g-anatomi"), BATAS = { y: 10.5, y2: 23, y3: 26 };          // batas atas tiap panel; tulisan nilainya ditaruh di situ supaya tidak menutupi titik data
  const PANEL = [[wvht, "y", 2, "m", 3], [wspd, "y2", 1, "m/s", 7], [dpd, "y3", 1, "detik", 8]];                      // data, sumbu, desimal, satuan, jarak garis bantu
  function gambarAnatomi(k) {
    berhentiKejadian(false);
    const a = Math.max(0, k.i - 72), b = Math.min(N, k.i + 73), x = iso.slice(a, b), p = k.i;
    const teks = tooltipWaktu(Array.from({ length: b - a }, (_, j) => a + j)), jarang = el("g-anatomi").clientWidth < 700 ? 3 : 1;
    const digambar = j => (a + j - p) % jarang === 0;                    // di layar sempit hanya tiap jam ketiga yang digambar, supaya garisnya tidak menyatu
    // Satu garis per jam. Pada panel gelombang, putih berarti periodenya 12 detik atau lebih (swell)
    const panel = (arr, warna, yaxis, hovertemplate) => {
      const y = arr.slice(a, b), daftar = [...new Set(x.map((_, j) => warna(a + j)))];
      return [...daftar.map(w => tegak(x, y.map((v, j) => (digambar(j) && warna(a + j) === w ? v : null)), w, { yaxis }, 0, 1.5)),
        { x, y, yaxis, mode: "markers", marker: { size: 4.5, color: x.map((_, j) => (digambar(j) ? warna(a + j) : "rgba(0,0,0,0)")), line: { width: 0 } }, customdata: teks, hovertemplate }];
    };
    el("k-petunjuk").textContent = `Di grafik atas, tiap garis adalah satu kejadian, dimulai dari batas 4 m. Di grafik bawah, tiap garis adalah satu jam${jarang > 1 ? " (digambar tiap 3 jam)" : ""}; pada gelombang, putih berarti swell.`;
    const PUNCAK = PANEL.filter(([arr]) => arr[p] !== null);
    const titikPuncak = PUNCAK.map(([arr, yaxis]) => ({ x: [x[p - a]], y: [arr[p]], yaxis, mode: "markers", marker: { size: 12, color: C.buoy, line: { color: C.malam, width: 2 } }, hoverinfo: "skip", cliponaxis: false }));
    const label = PUNCAK.map(([arr, yref, d, satuan]) => ({ x: x[p - a], y: BATAS[yref], xref: "x", yref, text: `${angka(arr[p], d)} ${satuan}`, showarrow: false, xanchor: "left", yanchor: "top", xshift: 8, yshift: 4, font: { size: 17, color: C.tinta } }));
    tandaPuncak = { shapes: [garisJam(p)], annotations: label };
    el("ke-saat").textContent = `Puncak pada ${tanggal(waktu[p], true)}, ${pukul(waktu[p])}`;
    Plotly.react(G_ANATOMI, [...panel(wvht, i => (dpd[i] >= 12 ? C.swell : C.gelombang), "y", TEKS.wvht), ...panel(wspd, () => C.angin, "y2", TEKS.wspd), ...panel(dpd, () => C.periode, "y3", TEKS.dpd), ...titikPuncak], tata({
      hovermode: "x unified", hoversubplots: "axis", dragmode: false, ...tandaPuncak,
      xaxis: sumbu("", { type: "date", range: [x[0], x[x.length - 1]], showgrid: false, anchor: "y3", dtick: 864e5, tickformat: "%-d %b", ...GARIS_BIDIK, hoverformat: "%-d %B %Y, %H.%M UTC" }),
      yaxis: sumbu("Gelombang (m)", { domain: [.71, 1], range: [0, BATAS.y], dtick: PANEL[0][4] }), yaxis2: sumbu("Angin (m/s)", { domain: [.355, .645], range: [0, BATAS.y2], dtick: PANEL[1][4] }), yaxis3: sumbu("Periode (detik)", { domain: [0, .29], range: [0, BATAS.y3], dtick: PANEL[2][4] }),
    }), KONFIG);
    const arah = mwd[p] !== null && wdir[p] !== null ? `Gelombang datang dari ${namaArah(mwd[p])}, angin dari ${namaArah(wdir[p])}. ` : "";
    const douglas = p === MOMEN.douglas ? " Saat itu pusat Hurricane Douglas berada sekitar 150 km di selatan buoy." : "";
    const sebab = k.periode >= 12 ? (k.angin12 < 8 ? "Periodenya panjang sedangkan anginnya tidak kencang, jadi gelombang ini sebagian besar kiriman dari jauh." : "Periodenya panjang, tetapi angin setempat juga cukup kencang, jadi keduanya mungkin berperan.") : "Periodenya di bawah 12 detik, lebih dekat ke gelombang bentukan angin di sekitar buoy.";
    el("k-arti").textContent = `${tanggal(waktu[p], true)}: puncak ${angka(k.tinggi, 2)} m, dengan angin rata-rata ${angka(k.angin12, 1)} m/s selama 12 jam sebelumnya. ${arah}${sebab}${douglas}`;
  }

  // Memutar kejadian: jam yang belum tiba ditutup warna latar, lalu penutupnya bergeser mengikuti waktu (6 hari dalam 9 detik)
  let tandaPuncak = null, lapisanAnatomi = null, putarKejadian = null; const tombolKejadian = el("ke-putar"), LAMA_KEJADIAN = 9000;
  function berhentiKejadian(pulihkan = true) {
    if (!putarKejadian) return;
    cancelAnimationFrame(putarKejadian.bingkai); clearTimeout(putarKejadian.pasti); putarKejadian = null;
    lapisanAnatomi.selesai(); tombolKejadian.textContent = "Putar kejadiannya";
    const p = kejadian[kPilih].i; el("ke-saat").textContent = `Puncak pada ${tanggal(waktu[p], true)}, ${pukul(waktu[p])}`;
    if (pulihkan) Plotly.relayout(G_ANATOMI, tandaPuncak);
  }
  function lukisKejadian(jam) {                                          // jam boleh pecahan supaya garisnya bergeser halus
    const { g, f, x, y } = lapisanAnatomi.mulai(), n = Math.floor(jam), sisa = jam - n, px = x(MULAI + jam * JAM), kanan = f.xaxis._offset + f.xaxis._length;
    for (const [arr, sumbuY, , , jarak] of PANEL) {
      const s = sumbuY.replace("y", "yaxis"), atas = f[s]._offset, dasar = atas + f[s]._length;
      g.fillStyle = C.malam; g.fillRect(px, atas - 12, kanan - px + 14, dasar - atas + 14);
      if (sumbuY === "y3") { g.fillStyle = C.redup; g.fillRect(px, Math.round(dasar), kanan - px, 1); }                // garis sumbu waktu ikut tertutup, jadi digambar lagi
      g.strokeStyle = C.garis; g.lineWidth = 1; g.beginPath();
      for (let v = jarak; v < BATAS[sumbuY]; v += jarak) { const gy = Math.round(y(v, s)) + .5; g.moveTo(px, gy); g.lineTo(kanan, gy); }
      g.stroke();
    }
    const atas = f.yaxis._offset, dasar = f.yaxis3._offset + f.yaxis3._length;
    g.strokeStyle = C.buoy; g.lineWidth = 3; g.lineCap = "butt"; g.beginPath(); g.moveTo(px, atas); g.lineTo(px, dasar); g.stroke();
    const keKiri = px > kanan - 110; g.font = `500 17px ${HURUF}`; g.textAlign = keKiri ? "right" : "left"; g.textBaseline = "middle";
    for (const [arr, sumbuY, d, satuan] of PANEL) {
      const v = arr[n], s = sumbuY.replace("y", "yaxis"), teks = v === null ? "tidak ada data" : `${angka(v, d)} ${satuan}`, tx = px + (keKiri ? -10 : 10), ty = f[s]._offset + 10;
      g.strokeStyle = C.malam; g.lineWidth = 6; g.strokeText(teks, tx, ty); g.fillStyle = C.tinta; g.fillText(teks, tx, ty);
      if (v === null) continue;
      const lanjut = arr[n + 1] ?? v; g.beginPath(); g.arc(px, y(v + (lanjut - v) * sisa, s), 6, 0, 7); g.fillStyle = C.buoy; g.strokeStyle = C.malam; g.lineWidth = 2; g.fill(); g.stroke();
    }
    const beda = n - kejadian[kPilih].i, t = waktu[n];
    el("ke-saat").textContent = `${tanggal(t, true)}, ${pukul(t)}: ${beda === 0 ? "puncaknya" : `${Math.abs(beda)} jam ${beda < 0 ? "sebelum" : "sesudah"} puncak`}`;
  }
  tombolKejadian.addEventListener("click", () => {
    if (putarKejadian) return berhentiKejadian();
    siapkanKejadian();
    const p = kejadian[kPilih].i, a = Math.max(0, p - 72), b = Math.min(N - 1, p + 72);
    Plotly.relayout(G_ANATOMI, { shapes: [], annotations: [] });
    tombolKejadian.textContent = "Berhenti"; putarKejadian = {}; lukisKejadian(a);
    G_ANATOMI.scrollIntoView({ block: "nearest" });
    const mulai = performance.now(); let terakhir = a;
    const langkah = t => {
      if (!putarKejadian) return;
      const maju = Math.max(0, (t - mulai) / LAMA_KEJADIAN); if (maju >= 1) return berhentiKejadian();
      const jam = a + maju * (b - a), tampil = gerak.jalan ? jam : a + Math.floor((jam - a) / 6) * 6;                  // tanpa gerakan: melompat tiap 6 jam
      if (tampil !== terakhir) { lukisKejadian(tampil); terakhir = tampil; }
      putarKejadian.bingkai = requestAnimationFrame(langkah);
    };
    putarKejadian.bingkai = requestAnimationFrame(langkah); putarKejadian.pasti = setTimeout(berhentiKejadian, LAMA_KEJADIAN + 500);
  });
  const siapkanKejadian = bergilir(() => {
    gambarKejadian(); lapisanAnatomi = lapisan(G_ANATOMI);
    el("g-kejadian").on("plotly_click", e => { const c = e.points[0].customdata; if (c) { kPilih = c[0]; gambarKejadian(); } });
  });
  pilihan.value = kPilih;
  pilihan.addEventListener("change", () => { kPilih = +pilihan.value; siapkanKejadian(); gambarKejadian(); });
  el("ke-laut").addEventListener("click", () => { pilih.ubah(kejadian[kPilih].i); keLaut(); });

  // ---------- 4. Tren ----------
  const inputW = el("window");
  const G_MA = el("g-ma"), MS_HARIAN = tanggalHarian.map(t => Date.parse(t)), geserWindow = peralihan(); let lapisanMA = null;
  function gambarMA() {
    const w = +inputW.value, ma = movingAverage(harianWvht, w); jelaskanMA(w, ma);
    Plotly.react(G_MA, [
      { x: tanggalHarian, y: harianWvht, mode: "lines", line: { color: C.gelombang, width: 1 }, opacity: .6, hovertemplate: "Harian %{y:.2f} m<extra></extra>", connectgaps: false },
      ...bercahaya(tanggalHarian, ma, C.gelombang, TERANG.gelombang, { atas: { hoverinfo: "all", hovertemplate: `Rata-rata ${w} hari %{y:.2f} m<extra></extra>` } }),
    ], tata({ hovermode: "x unified", dragmode: false, xaxis: sumbu("", { type: "date", range: ["2020-01-01", "2025-01-01"], showgrid: false, dtick: "M12", tickformat: "%Y", hoverformat: "%-d %B %Y", ...GARIS_BIDIK }), yaxis: sumbu("Tinggi gelombang (m)", { range: [0, 7], dtick: 1 }) }), KONFIG);
    lapisanMA?.selesai();
  }
  function jelaskanMA(w, ma) {
    const isi = ma.filter(v => v !== null);
    el("window-nilai").textContent = w + " hari";
    el("ma-arti").textContent = `Dengan window ${w} hari, garisnya bergerak antara ${angka(Math.min(...isi), 2)} dan ${angka(Math.max(...isi), 2)} m (simpangan baku ${angka(simpanganBaku(ma), 2)} m). ` + (w > 1 ? `${w - 1} hari pertama kosong karena datanya belum cukup untuk dirata-ratakan.` : "Window 1 hari sama dengan data hariannya.");
    document.querySelectorAll("[data-window]").forEach(b => b.setAttribute("aria-pressed", +b.dataset.window === w));
  }
  function lukisMA() {                                                   // versi ringan selama window digeser; Plotly menyusul setelah berhenti
    const w = +inputW.value, ma = movingAverage(harianWvht, w), { g, x, y } = lapisanMA.mulai(); jelaskanMA(w, ma);
    lapisanMA.sembunyikan([1, 2, 3]);
    lukisBercahaya(g, ma.map((v, d) => (v === null ? null : [x(MS_HARIAN[d]), y(v)])), C.gelombang, TERANG.gelombang);
  }
  let antre = 0, tetap = 0;
  inputW.addEventListener("input", () => {
    siapkanMA(); geserWindow.batal(); cancelAnimationFrame(antre); clearTimeout(tetap);
    antre = requestAnimationFrame(lukisMA); tetap = setTimeout(gambarMA, 200);
  });
  // Tombol ukuran: window bergeser melewati semua ukuran di antaranya, jadi setiap bentuk yang lewat adalah hasil hitungan, bukan karangan
  document.querySelectorAll("[data-window]").forEach(b => b.addEventListener("click", () => {
    siapkanMA(); const awal = +inputW.value, akhir = +b.dataset.window; clearTimeout(tetap);
    geserWindow.mulai(awal === akhir ? 0 : 1500, p => { inputW.value = Math.round(awal * (akhir / awal) ** p); lukisMA(); }, () => { inputW.value = akhir; gambarMA(); });
  }));
  const siapkanMA = bergilir(() => { gambarMA(); lapisanMA = lapisan(G_MA); });

  const ARTI_MODEL = {
    linear: "Garis lurus hampir tidak menjelaskan apa pun, karena naik turunnya musim saling meniadakan.",
    polinomial: "Menambah lengkungan hampir tidak membantu. Lima siklus musim tidak bisa diikuti polinomial berderajat rendah.",
    musiman: "Garis lurus ditambah satu gelombang sinus tahunan mengikuti data dengan baik. Kemiringan trennya +0,023 m per tahun, dengan selang kepercayaan 95% dari -0,016 sampai +0,062. Karena memuat nol, data ini tidak cukup untuk menyimpulkan ada tren.",
  };
  let modelPilih = "musiman";
  // Garis tegak menghubungkan tiap bulan dengan nilai modelnya, jadi panjangnya adalah kesalahan model di bulan itu
  const G_MODEL = el("g-model"), TAHUN_MS = 365.25 * HARI, KURVA_MS = Array.from({ length: 601 }, (_, k) => MULAI + k / 120 * TAHUN_MS), pindahModel = peralihan();
  const BULAN_MS = bulanan.map((_, k) => MULAI + (k + .5) / 12 * TAHUN_MS);                                         // tengah bulan, sama dengan saat modelnya dihitung di notebook
  const nilaiModel = nama => [KURVA_MS, BULAN_MS].map(t => t.map(v => MODEL[nama]((v - MULAI) / TAHUN_MS)));       // sepanjang garis, dan tepat di tiap bulan
  let lapisanModel = null, modelKini = nilaiModel(modelPilih);
  function gambarModel() {
    const bx = BULAN_MS.map(v => new Date(v).toISOString().slice(0, 16)), by = bulanan.map(m => m.wvht), [garis, diBulan] = modelKini = nilaiModel(modelPilih);
    const selisih = { x: bx.flatMap(v => [v, v, null]), y: by.flatMap((v, k) => [diBulan[k], v, null]), mode: "lines", line: { color: C.gelombang, width: 1.5 }, opacity: .8, hoverinfo: "skip" };
    Plotly.react(G_MODEL, [
      selisih, { x: bx, y: by, customdata: by.map((v, k) => angka(Math.abs(v - diBulan[k]), 2)), mode: "markers", marker: { size: 8, color: C.gelombang, line: { width: 0 } }, hovertemplate: "%{x|%B %Y}: %{y:.2f} m<br>Selisih dari model %{customdata} m<extra></extra>" },
      ...bercahaya(KURVA_MS.map(v => new Date(v).toISOString().slice(0, 16)), garis, C.gelombang, TERANG.gelombang),
    ], tata({ hovermode: "closest", dragmode: false, xaxis: sumbu("", { type: "date", range: ["2020-01-01", "2025-01-01"], showgrid: false, dtick: "M12", tickformat: "%Y" }), yaxis: sumbu("Rata-rata bulanan (m)", { range: [1, 4], dtick: 1 }) }), KONFIG);
    lapisanModel?.selesai(); jelaskanModel();
  }
  function jelaskanModel() {
    el("model-arti").textContent = `R² = ${angka(BUOY.model[modelPilih].r2, 2)}. ${ARTI_MODEL[modelPilih]}`;
    tekan(el("model"), b => b.dataset.model === modelPilih);
  }
  el("model").addEventListener("click", e => {
    if (!e.target.dataset.model || e.target.dataset.model === modelPilih) return;
    siapkanModel(); const awal = modelKini, akhir = nilaiModel(modelPilih = e.target.dataset.model); jelaskanModel();
    pindahModel.mulai(900, p => {                                        // garisnya melengkung ke model baru, dan selisihnya ikut memendek atau memanjang
      const [garis, diBulan] = modelKini = awal.map((arr, n) => arr.map((v, k) => v + (akhir[n][k] - v) * p)), { g, x, y } = lapisanModel.mulai();
      lapisanModel.sembunyikan([0, 2, 3, 4]);
      g.globalAlpha = .8; g.strokeStyle = C.gelombang; g.lineWidth = 1.5; g.beginPath();
      BULAN_MS.forEach((t, k) => { g.moveTo(x(t), y(diBulan[k])); g.lineTo(x(t), y(bulanan[k].wvht)); }); g.stroke();
      lukisBercahaya(g, garis.map((v, k) => [x(KURVA_MS[k]), y(v)]), C.gelombang, TERANG.gelombang);
    }, gambarModel);
  });
  const siapkanModel = bergilir(() => { gambarModel(); lapisanModel = lapisan(G_MODEL); });

  // ---------- Jam terpilih ikut tampil di grafik (ditunda sebentar supaya geseran tetap lancar) ----------
  let tunda = 0, tundaUkur = 0;
  pilih.saatBerubah(i => {
    clearTimeout(tunda);
    tunda = setTimeout(() => {
      siapkanWaktu(); siapkanSebar();
      Plotly.relayout(G_WAKTU, { shapes: [garisJam(i)] });
      gambarSebar();
    }, 180);
  });
  let lebarLama = innerWidth;                                            // di HP, tinggi layar berubah tiap kali bilah alamat muncul; itu tidak perlu menghentikan pemutaran
  addEventListener("resize", () => { if (innerWidth === lebarLama) return; lebarLama = innerWidth; clearTimeout(tundaUkur); tundaUkur = setTimeout(() => { siapkanSebar(); siapkanKejadian(); gambarSebar(); gambarAnatomi(kejadian[kPilih]); }, 200); });
  gerak.saatBerubah(() => { if (!gerak.jalan) { berhentiKejadian(); berhentiBulan(); } });

  const berikutnya = () => { giliran.shift()(); if (giliran.length) setTimeout(berikutnya, 30); };
  setTimeout(berikutnya, 30);
})();
