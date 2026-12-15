// Grafik interaktif dengan Plotly.
"use strict";

(() => {
  const C = { gelombang: "#257de0", angin: "#f47230", periode: "#00866c", buoy: "#ffc21a", tinta: "#0c2233", tinta2: "#456074", garis: "#d5e2ea", redup: "#b4c8d5" };
  const SKALA_PERIODE = [[0, "#d3f1ea"], [.2, "#8edccb"], [.4, "#3dbba2"], [.6, "#00866c"], [.8, "#005443"], [1, "#00362b"]];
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
    font: { family: '"Sofia Sans", sans-serif', size: 15, color: C.tinta }, separators: ",.",
    paper_bgcolor: "rgba(0,0,0,0)", plot_bgcolor: "rgba(0,0,0,0)", margin: { l: 58, r: 12, t: 12, b: 40 }, showlegend: false,
    hoverlabel: { bgcolor: C.tinta, bordercolor: C.tinta, font: { family: '"Sofia Sans", sans-serif', size: 15, color: "#fff" } },
    dragmode: sentuh ? false : "zoom", ...lain,
  });
  const garisJam = i => ({ type: "line", xref: "x", yref: "paper", x0: iso[i], x1: iso[i], y0: 0, y1: 1, line: { color: C.buoy, width: 3 }, layer: "below" });
  const tekan = (wadah, cocok) => wadah.querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", cocok(b)));
  const tooltipWaktu = (idx) => idx.map(i => [
    wvht[i] === null ? "tidak ada data" : angka(wvht[i], 2) + " m", wspd[i] === null ? "tidak ada data" : angka(wspd[i], 1) + " m/s", dpd[i] === null ? "tidak ada data" : angka(dpd[i], 1) + " detik"]);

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
      const pita = (y, warna, sumbuY, hover) => ({ x: tanggalHarian, y, yaxis: sumbuY, mode: "lines", line: { color: warna, width: 1.1 }, opacity: .45, customdata: LABEL_HARI, hovertemplate: hover, connectgaps: false });
      const tebal = (kunci, warna, sumbuY) => ({ x: bulanan.map(m => m.t.toISOString().slice(0, 10)), y: bulanan.map(m => m[kunci]), yaxis: sumbuY, mode: "lines", line: { color: warna, width: 3.2, shape: "spline", smoothing: .6 }, hoverinfo: "skip" });
      return [pita(harianWvht, C.gelombang, "y", TEKS.gabung), pita(harianWspd, C.angin, "y2", TEKS.wspd), tebal("wvht", C.gelombang, "y"), tebal("wspd", C.angin, "y2")];
    }
    modeWaktu = "jam";
    a = Math.max(0, a); b = Math.min(N, b);
    const idx = Array.from({ length: b - a }, (_, k) => a + k), x = iso.slice(a, b), teks = tooltipWaktu(idx);
    const garis = (arr, warna, sumbuY, hover) => ({ x, y: arr.slice(a, b), yaxis: sumbuY, mode: "lines", line: { color: warna, width: 2 }, customdata: teks, hovertemplate: hover, connectgaps: false });
    return [garis(wvht, C.gelombang, "y", TEKS.gabung), garis(wspd, C.angin, "y2", TEKS.wspd)];
  }
  let rentang = [AWAL, AKHIR];
  function gambarWaktu() {
    const a = Math.floor((Date.parse(rentang[0] + "Z") - MULAI) / JAM), b = Math.ceil((Date.parse(rentang[1] + "Z") - MULAI) / JAM);
    const jejak = dataWaktu(a, b);
    el("resolusi").textContent = modeWaktu === "harian" ? "Garis tipis adalah rata-rata harian, garis tebal rata-rata bulanan." : "Garis menunjukkan data per jam.";
    Plotly.react(G_WAKTU, jejak, tata({
      hovermode: "x unified", hoversubplots: "axis",
      xaxis: sumbu("", { type: "date", range: rentang.slice(), fixedrange: sentuh, showgrid: false, anchor: "y2", tickformatstops: TANGGAL_SUMBU, ...GARIS_BIDIK, hoverformat: modeWaktu === "harian" ? "%-d %B %Y" : "%-d %B %Y, %H.%M UTC" }),
      yaxis: sumbu("Gelombang (m)", { domain: [.54, 1], range: [0, modeWaktu === "harian" ? 7 : 9], dtick: 2 }),
      yaxis2: sumbu("Angin (m/s)", { domain: [0, .44], range: [0, modeWaktu === "harian" ? 16 : 20.5], dtick: 5 }),
      shapes: [garisJam(pilih.i)],
    }), KONFIG);
  }
  const rapikan = v => new Date(typeof v === "number" ? v : Date.parse(String(v).replace(" ", "T").slice(0, 19) + (String(v).length > 10 ? "Z" : "T00:00Z"))).toISOString().slice(0, 16);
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
  function aturTahun(y) {
    rentang = y === "semua" ? [AWAL, AKHIR] : [`${y}-01-01T00:00`, `${+y + 1}-01-01T00:00`];
    tekan(el("rentang"), b => b.dataset.tahun === y); gambarWaktu();
  }
  el("rentang").addEventListener("click", e => { if (e.target.dataset.tahun) aturTahun(e.target.dataset.tahun); });

  // ---------- 2. Angin dan gelombang menurut bulan ----------
  const PILIHAN = [["Semua", null, "sepanjang tahun"], ["Musim dingin", [11, 0, 1], "di musim dingin (Desember sampai Februari)"], ["Musim panas", [5, 6, 7], "di musim panas (Juni sampai Agustus)"],
    ...BULAN.map((b, m) => [b, [m], "di bulan " + BULAN_PENUH[m]])];
  PILIHAN.forEach(([nama], k) => {
    const b = document.createElement("button"); b.type = "button"; b.textContent = nama; b.dataset.k = k; el("bulan").append(b);
  });
  const PER_BULAN = BULAN.map((_, m) => ringkasBulan([m]));
  let bulanPilih = 0, jamBisa = null;
  const KX = .5, KY = .25, NX = 40, NY = 36;                // ukuran kotak: 0,5 m/s x 0,25 m
  const PUSAT_X = Array.from({ length: NX }, (_, i) => (i + .5) * KX), PUSAT_Y = Array.from({ length: NY }, (_, i) => (i + .5) * KY);
  function gambarSebar() {
    const [, daftar, frasa] = PILIHAN[bulanPilih], { idx, r, swell } = ringkasBulan(daftar);
    const n = Array.from({ length: NY }, () => new Array(NX).fill(0)), s = n.map(b => b.slice());
    for (const i of idx) {
      const x = Math.min(NX - 1, Math.floor(wspd[i] / KX)), y = Math.min(NY - 1, Math.floor(wvht[i] / KY));
      n[y][x]++; s[y][x] += dpd[i];
    }
    const z = n.map((b, y) => b.map((c, x) => (c ? s[y][x] / c : null)));
    const i = pilih.i; jamBisa = idx.includes(i) ? i : null;
    Plotly.react("g-sebar", [
      { type: "heatmap", x: PUSAT_X, y: PUSAT_Y, z, customdata: n.map((b, y) => b.map((c, x) => [c.toLocaleString("id-ID"), c ? angka(s[y][x] / c, 1) : ""])), colorscale: SKALA_PERIODE, zmin: 6, zmax: 18, xgap: 1.5, ygap: 1.5, hoverongaps: false,
        hovertemplate: "Angin sekitar %{x:.1f} m/s<br>Gelombang sekitar %{y:.1f} m<br>Periode rata-rata %{customdata[1]} detik<br>%{customdata[0]} jam<extra></extra>",
        colorbar: { title: { text: "Periode (detik)", side: "right", font: { size: 14, color: C.tinta2 } }, thickness: 12, outlinewidth: 0, tickfont: { size: 14, color: C.tinta2 }, len: .9, tickvals: [6, 9, 12, 15, 18] } },
      { x: jamBisa === null ? [] : [wspd[i]], y: jamBisa === null ? [] : [wvht[i]], mode: "markers", marker: { size: 16, color: C.buoy, line: { color: C.tinta, width: 2 } }, hovertemplate: `Jam yang sedang dilihat:<br>${tanggal(waktu[i])}, ${pukul(waktu[i])}<extra></extra>` },
    ], tata({ xaxis: sumbu("Kecepatan angin (m/s)", { range: [0, 20], dtick: 5 }), yaxis: sumbu("Tinggi gelombang (m)", { range: [0, 9], dtick: 1 }), margin: { l: 58, r: 8, t: 12, b: 52 }, dragmode: false }), KONFIG);
    el("r-nilai").textContent = angka(r, 2); el("r-swell").textContent = angka(swell, 0) + "%";
    el("r-arti").textContent = `Hubungan angin dan gelombang ${frasa} ` + (r >= .6 ? "tergolong erat: saat angin kencang, gelombangnya cenderung ikut tinggi." : r >= .4 ? "tergolong sedang: angin kencang sering disertai gelombang tinggi, tetapi banyak pengecualiannya." : "tergolong longgar: gelombang tinggi sering datang walaupun anginnya lemah.");
    tekan(el("bulan"), b => +b.dataset.k === bulanPilih);
    gambarBulan();
  }
  function gambarBulan() {
    const daftar = PILIHAN[bulanPilih][1], aktif = m => !daftar || daftar.includes(m);
    Plotly.react("g-bulan", [
      { type: "bar", x: BULAN, y: PER_BULAN.map(b => b.r), marker: { color: BULAN.map((_, m) => (aktif(m) ? C.gelombang : C.redup)) }, width: .7, hovertemplate: "%{x}: korelasi %{y:.2f}<extra></extra>" },
      { type: "bar", x: BULAN, y: PER_BULAN.map(b => b.swell), yaxis: "y2", marker: { color: BULAN.map((_, m) => (aktif(m) ? C.periode : C.redup)) }, width: .7, hovertemplate: "%{x}: swell pada %{y:.0f}% jam<extra></extra>" },
    ], tata({
      xaxis: sumbu("", { showgrid: false, anchor: "free", position: .545, side: "bottom", ticks: "", showline: false }), dragmode: false, margin: { l: 58, r: 4, t: 26, b: 6 },
      yaxis: sumbu("", { domain: [.56, 1], range: [0, .85], tickvals: [0, .4, .8] }), yaxis2: sumbu("", { domain: [0, .41], range: [75, 0], tickvals: [0, 30, 60], ticksuffix: "%" }),
      annotations: [["Korelasi angin dan gelombang", 0, 1.02, "left"], ["Porsi jam berisi swell", .54, 0, "center"]].map(([text, x, y, xanchor]) => ({ text, xref: "paper", yref: "paper", x, y, xanchor, yanchor: "bottom", showarrow: false, font: { size: 14, color: C.tinta2 } })),
    }), KONFIG);
  }
  el("bulan").addEventListener("click", e => { if (e.target.dataset.k) { bulanPilih = +e.target.dataset.k; gambarSebar(); } });
  gambarSebar();
  el("g-bulan").on("plotly_click", e => { bulanPilih = 3 + BULAN.indexOf(e.points[0].x); gambarSebar(); });

  // ---------- 3. Kejadian gelombang tinggi ----------
  let kPilih = kejadian.findIndex(k => k.i === MOMEN.rekor);
  const pilihan = el("pilih-kejadian");
  kejadian.map((k, n) => [k, n]).sort((a, b) => b[0].tinggi - a[0].tinggi).forEach(([k, n]) => {
    pilihan.append(new Option(`${angka(k.tinggi, 2)} m, ${tanggal(waktu[k.i], true)}`, n));
    const tr = el("t-kejadian").tBodies[0].insertRow();
    [`${tanggal(waktu[k.i])}, ${pukul(waktu[k.i]).slice(0, 5)}`, angka(k.tinggi, 2), angka(k.angin12, 1), angka(k.periode, 1), k.periode >= 12 ? "Swell" : "Periode pendek"].forEach(v => { tr.insertCell().textContent = v; });
  });
  function gambarKejadian() {
    const jenis = [["swell", k => k.periode >= 12, C.gelombang], ["Periode di bawah 12 detik", k => k.periode < 12, "#ffffff"]];
    const jejak = jenis.map(([, cocok, isi]) => {
      const d = kejadian.map((k, n) => [k, n]).filter(([k]) => cocok(k));
      return { x: d.map(([k]) => iso[k.i]), y: d.map(([k]) => k.tinggi), customdata: d.map(([k, n]) => [n, tanggal(waktu[k.i], true), angka(k.tinggi, 2), angka(k.angin12, 1), angka(k.periode, 1)]), mode: "markers",
        marker: { size: 12, color: isi, line: { color: C.gelombang, width: 2 } }, hovertemplate: "%{customdata[1]}<br>Gelombang %{customdata[2]} m<br>Angin 12 jam sebelumnya %{customdata[3]} m/s<br>Periode %{customdata[4]} detik<extra></extra>" };
    });
    const k = kejadian[kPilih];
    jejak.push({ x: [iso[k.i]], y: [k.tinggi], mode: "markers", marker: { size: 19, color: C.buoy, line: { color: C.tinta, width: 2 } }, hoverinfo: "skip" });
    Plotly.react("g-kejadian", jejak, tata({
      hovermode: "closest", hoverdistance: 24, dragmode: false, margin: { l: 58, r: 12, t: 30, b: 32 },
      xaxis: sumbu("", { type: "date", range: ["2019-12-05", "2025-01-25"], showgrid: false, dtick: "M12", tick0: "2020-01-01", tickformat: "%Y" }), yaxis: sumbu("Puncak (m)", { range: [3.7, 9], dtick: 1 }),
      annotations: [{ text: "● Didominasi swell    ○ Periode di bawah 12 detik", xref: "paper", yref: "paper", x: 0, y: 1.02, xanchor: "left", yanchor: "bottom", showarrow: false, font: { size: 14, color: C.tinta2 } }],
    }), KONFIG);
    gambarAnatomi(k);
    pilihan.value = kPilih;
  }
  function gambarAnatomi(k) {
    const a = Math.max(0, k.i - 72), b = Math.min(N, k.i + 73), x = iso.slice(a, b), p = k.i;
    const teks = tooltipWaktu(Array.from({ length: b - a }, (_, j) => a + j));
    const garis = (arr, warna, y, hover) => ({ x, y: arr.slice(a, b), yaxis: y, mode: "lines", line: { color: warna, width: 2.6 }, customdata: teks, hovertemplate: hover, connectgaps: false });
    const titik = (arr, warna, y, d, satuan) => ({ x: [x[p - a]], y: [arr[p]], yaxis: y, mode: "markers+text", marker: { size: 11, color: warna, line: { color: "#fff", width: 2 } }, text: [arr[p] === null ? "" : `  ${angka(arr[p], d)} ${satuan}`], textposition: "top right", textfont: { size: 17, color: C.tinta }, hoverinfo: "skip", cliponaxis: false });
    Plotly.react("g-anatomi", [garis(wvht, C.gelombang, "y", TEKS.wvht), garis(wspd, C.angin, "y2", TEKS.wspd), garis(dpd, C.periode, "y3", TEKS.dpd), titik(wvht, C.gelombang, "y", 2, "m"), titik(wspd, C.angin, "y2", 1, "m/s"), titik(dpd, C.periode, "y3", 1, "detik")], tata({
      hovermode: "x unified", hoversubplots: "axis", dragmode: false,
      xaxis: sumbu("", { type: "date", range: [x[0], x[x.length - 1]], showgrid: false, anchor: "y3", dtick: 864e5, tickformat: "%-d %b", ...GARIS_BIDIK, hoverformat: "%-d %B %Y, %H.%M UTC" }),
      yaxis: sumbu("Gelombang (m)", { domain: [.71, 1], range: [0, 10], dtick: 3 }), yaxis2: sumbu("Angin (m/s)", { domain: [.355, .645], range: [0, 22], dtick: 7 }), yaxis3: sumbu("Periode (detik)", { domain: [0, .29], range: [0, 25], dtick: 8 }),
      shapes: [{ ...garisJam(p), line: { color: C.buoy, width: 4 } }],
    }), KONFIG);
    const arah = mwd[p] !== null && wdir[p] !== null ? `Gelombang datang dari ${namaArah(mwd[p])}, angin dari ${namaArah(wdir[p])}. ` : "";
    const douglas = p === MOMEN.douglas ? " Saat itu pusat Hurricane Douglas berada sekitar 150 km di selatan buoy." : "";
    const sebab = k.periode >= 12 ? (k.angin12 < 8 ? "Periodenya panjang sedangkan anginnya tidak kencang, jadi gelombang ini sebagian besar kiriman dari jauh." : "Periodenya panjang, tetapi angin setempat juga cukup kencang, jadi keduanya mungkin berperan.") : "Periodenya di bawah 12 detik, lebih dekat ke gelombang bentukan angin di sekitar buoy.";
    el("k-arti").textContent = `${tanggal(waktu[p], true)}: puncak ${angka(k.tinggi, 2)} m, dengan angin rata-rata ${angka(k.angin12, 1)} m/s selama 12 jam sebelumnya. ${arah}${sebab}${douglas}`;
  }
  gambarKejadian();
  el("g-kejadian").on("plotly_click", e => { const c = e.points[0].customdata; if (c) { kPilih = c[0]; gambarKejadian(); } });
  pilihan.addEventListener("change", () => { kPilih = +pilihan.value; gambarKejadian(); });
  el("ke-laut").addEventListener("click", () => { pilih.ubah(kejadian[kPilih].i); keLaut(); });

  // ---------- 4. Tren ----------
  const inputW = el("window");
  function gambarMA() {
    const w = +inputW.value, ma = movingAverage(harianWvht, w), isi = ma.filter(v => v !== null);
    el("window-nilai").textContent = w + " hari";
    Plotly.react("g-ma", [
      { x: tanggalHarian, y: harianWvht, mode: "lines", line: { color: C.redup, width: 1 }, hovertemplate: "Harian %{y:.2f} m<extra></extra>", connectgaps: false },
      { x: tanggalHarian, y: ma, mode: "lines", line: { color: C.gelombang, width: 3 }, hovertemplate: `Rata-rata ${w} hari %{y:.2f} m<extra></extra>`, connectgaps: false },
    ], tata({ hovermode: "x unified", dragmode: false, xaxis: sumbu("", { type: "date", range: ["2020-01-01", "2025-01-01"], showgrid: false, dtick: "M12", tickformat: "%Y", hoverformat: "%-d %B %Y" }), yaxis: sumbu("Tinggi gelombang (m)", { range: [0, 7], dtick: 1 }) }), KONFIG);
    el("ma-arti").textContent = `Dengan window ${w} hari, garisnya bergerak antara ${angka(Math.min(...isi), 2)} dan ${angka(Math.max(...isi), 2)} m (simpangan baku ${angka(simpanganBaku(ma), 2)} m). ` + (w > 1 ? `${w - 1} hari pertama kosong karena datanya belum cukup untuk dirata-ratakan.` : "Window 1 hari sama dengan data hariannya.");
    document.querySelectorAll("[data-window]").forEach(b => b.setAttribute("aria-pressed", +b.dataset.window === w));
  }
  let antre = 0;
  inputW.addEventListener("input", () => { cancelAnimationFrame(antre); antre = requestAnimationFrame(gambarMA); });
  document.querySelectorAll("[data-window]").forEach(b => b.addEventListener("click", () => { inputW.value = b.dataset.window; gambarMA(); }));
  gambarMA();

  const ARTI_MODEL = {
    linear: "Garis lurus hampir tidak menjelaskan apa pun, karena naik turunnya musim saling meniadakan.",
    polinomial: "Menambah lengkungan hampir tidak membantu. Lima siklus musim tidak bisa diikuti polinomial berderajat rendah.",
    musiman: "Garis lurus ditambah satu gelombang sinus tahunan mengikuti data dengan baik. Kemiringan trennya +0,023 m per tahun, dengan selang kepercayaan 95% dari -0,016 sampai +0,062. Karena memuat nol, data ini tidak cukup untuk menyimpulkan ada tren.",
  };
  let modelPilih = "musiman";
  function gambarModel() {
    const x = Array.from({ length: 601 }, (_, k) => k / 120), t = x.map(v => new Date(MULAI + v * 365.25 * HARI).toISOString().slice(0, 16));
    Plotly.react("g-model", [
      { x: bulanan.map(m => m.t.toISOString().slice(0, 10)), y: bulanan.map(m => m.wvht), mode: "markers", marker: { size: 9, color: "#8fa9ba" }, hovertemplate: "%{x|%B %Y}: %{y:.2f} m<extra></extra>" },
      { x: t, y: x.map(MODEL[modelPilih]), mode: "lines", line: { color: C.gelombang, width: 3.2 }, hoverinfo: "skip" },
    ], tata({ hovermode: "closest", dragmode: false, xaxis: sumbu("", { type: "date", range: ["2020-01-01", "2025-01-01"], showgrid: false, dtick: "M12", tickformat: "%Y" }), yaxis: sumbu("Rata-rata bulanan (m)", { range: [0, 4], dtick: 1 }) }), KONFIG);
    el("model-arti").textContent = `R² = ${angka(BUOY.model[modelPilih].r2, 2)}. ${ARTI_MODEL[modelPilih]}`;
    tekan(el("model"), b => b.dataset.model === modelPilih);
  }
  el("model").addEventListener("click", e => { if (e.target.dataset.model) { modelPilih = e.target.dataset.model; gambarModel(); } });
  gambarModel();

  // ---------- Jam terpilih ikut tampil di grafik (ditunda sebentar supaya geseran tetap lancar) ----------
  let tunda = 0;
  pilih.saatBerubah(i => {
    clearTimeout(tunda);
    tunda = setTimeout(() => {
      Plotly.relayout(G_WAKTU, { shapes: [garisJam(i)] });
      gambarSebar();
    }, 180);
  });
})();
