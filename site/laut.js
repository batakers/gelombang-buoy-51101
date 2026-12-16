// Ilustrasi laut dan garis waktu di bagian atas halaman.
// Digambar dengan bahasa yang sama seperti lanskap dan peta badai: garis bercahaya di atas laut malam.
"use strict";

(() => {
  const kanvas = el("laut"); let g = null;                                // kanvas tampilan samping, baru disiapkan bila tampilan itu dibuka
  const siluet = el("siluet"), geser = el("geser"), inputTanggal = el("tanggal"), tombolPutar = el("putar");

  // Nilai yang sedang digambar di tampilan samping; bergerak halus menuju data jam terpilih. "dari" = arah datang dalam derajat dari utara
  const kini = { tinggi: 0, periode: 10, angin: 0, dariOmbak: 0, dariAngin: 0 };
  const tuju = { tinggi: 0, periode: 10, angin: 0, dariOmbak: 0, dariAngin: 0, arahOmbak: 1, arahAngin: -1, ada: true };
  let fase = Math.PI / 2, lebar = 0, tinggiPx = 0, sebelum = 0;

  // Tiga tampilan: 3d, naik (dari atas buoy), dan samping (penampang, juga cadangan bila WebGL tidak tersedia)
  const wadah = el("laut-wadah"), perintah = buatLaut3D(el("laut-3d"), el("laut-tanda"), kabar => {
    // Bila kartu grafis terputus atau tidak tersedia, tampilan samping menggantikannya sampai pulih
    if (kabar === "rusak") { aturTampilan("samping"); el("laut-tampilan").hidden = true; }
    if (kabar === "pulih") { el("laut-tampilan").hidden = false; aturTampilan("3d"); }
  });
  let tampilan = "3d", terlihat = true;
  const KETERANGAN = {
    "3d": "Seret lautnya untuk memutar. Gelombang dan angin bergerak sesuai tinggi, periode, dan arah pada jam itu; huruf U, T, S, B menunjukkan mata angin. Skala tegaknya sesuai meteran, jarak mendatarnya dipadatkan menjadi seperenam. Riak kecil dan lengkung puncaknya hanya ilustrasi.",
    naik: "Pandangan orang setinggi 1,7 m di atas buoy, dimulai ke arah datangnya gelombang. Seret untuk menoleh. Jarak mendatarnya dipadatkan menjadi seperenam, jadi lerengnya tampak lebih curam daripada aslinya.",
    samping: "Ilustrasi memakai satu gelombang rata dengan tinggi, periode, dan arah dari data jam itu. Skala tegaknya sesuai meteran, jarak mendatarnya dipadatkan. Pandangan ke utara: kiri barat, kanan timur. Orang di atas buoy setinggi 1,7 m.",
  };
  function aturTampilan(nama) {
    tampilan = nama;
    el("laut-3d").hidden = el("laut-tanda").hidden = nama === "samping"; kanvas.hidden = nama !== "samping";
    wadah.classList.toggle("putar", nama !== "samping"); wadah.tabIndex = nama === "samping" ? -1 : 0;
    if (nama === "samping") samakan(); else perintah("pandang", nama === "naik");
    el("laut-tampilan").querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", b.dataset.tampilan === nama));
    el("laut-ket").textContent = KETERANGAN[nama]; ukur(); nyalakan();
  }
  el("laut-tampilan").addEventListener("click", e => { if (e.target.dataset.tampilan) aturTampilan(e.target.dataset.tampilan); });
  tiga.kendali(wadah, { putar: (dx, dy) => { if (tampilan !== "samping") perintah("putar", dx, dy); } });

  let L = 0, T = 0;                                                      // ukuran wadah, dikabarkan browser sesudah tata letaknya selesai; menanyakannya lebih awal menahan halaman
  new ResizeObserver(([e]) => { L = Math.round(e.contentRect.width); T = Math.round(e.contentRect.height); ukur(); }).observe(wadah);
  function ukur() {
    if (!L) return;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    gambarSiluet();
    if (tampilan !== "samping") return perintah("ukuran", L, T, dpr);
    g ??= kanvas.getContext("2d"); kanvas.width = L * dpr; kanvas.height = T * dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const lebarLama = lebar; lebar = L; tinggiPx = T;
    if (lebar !== lebarLama) hembusan = Array.from({ length: lebar < 700 ? 70 : 170 }, () => ({ x: Math.random() * lebar, y: Math.random() * rataAir(), s: .55 + Math.random() * .9 }));
    gambar();
  }

  // ---------- Permukaan air ----------
  // Tinggi kanvas = 14 m: ruang di atas cukup untuk tiang buoy di puncak gelombang tertinggi
  const pxPerMeter = () => tinggiPx / 14;
  const rataAir = () => tinggiPx * 0.625;
  // Panjang gelombang laut dalam L = 1,56 T²; arah mendatar dipadatkan supaya beberapa gelombang muat di layar
  const panjang = () => Math.max(120, 1.56 * kini.periode ** 2 * 1.5);

  function naik(x, tinggi, geserFase) {                                  // simpangan air dari permukaan rata-rata, dalam meter
    const riak = kini.angin * 0.012;
    return tinggi / 2 * Math.sin(2 * Math.PI * x / panjang() * tuju.arahOmbak - fase + geserFase)
      + riak * Math.sin(x / 13 - tuju.arahAngin * fase * 2.6) + riak * 0.6 * Math.sin(x / 7.3 - tuju.arahAngin * fase * 4.1);
  }
  const muka = x => rataAir() - pxPerMeter() * naik(x, kini.tinggi, 0);

  function jalurAir(y) {                                                 // garis mendatar mengikuti fungsi y(x)
    const p = new Path2D();
    for (let x = -6; x <= lebar + 6; x += 6) if (x < 0) p.moveTo(x, y(x)); else p.lineTo(x, y(x));
    return p;
  }
  function tutup(y, isi) {
    const p = jalurAir(y); p.lineTo(lebar + 6, tinggiPx); p.lineTo(-6, tinggiPx); p.closePath();
    g.fillStyle = isi; g.fill(p);
  }
  function gambarAir() {
    const m = pxPerMeter(), air = rataAir(), a = Math.max(6, kini.tinggi / 2 * m), dasar = { b: air + a, p: air - a };
    const cahaya = g.createLinearGradient(0, dasar.p, 0, dasar.b);        // puncak terang, lembah gelap, seperti skala warna di peta
    cahaya.addColorStop(0, "#f2f9ff"); cahaya.addColorStop(.45, "#7db8f4"); cahaya.addColorStop(1, "#2f6cae");
    g.lineCap = "round";
    // Empat baris gelombang di belakang, makin jauh makin redup
    for (let n = 4; n >= 1; n--) {
      const y = x => air - n * tinggiPx * .03 - m * naik(x * (1 + n * .05) + n * 90, kini.tinggi * (1 - n * .15), n * .9);
      tutup(y, WARNA.malam);
      g.globalAlpha = .62 - n * .11; g.strokeStyle = cahaya; g.lineWidth = 1.1; g.stroke(jalurAir(y));
    }
    g.globalAlpha = 1;
    const badan = g.createLinearGradient(0, dasar.p, 0, tinggiPx);
    badan.addColorStop(0, "#0f3f6f"); badan.addColorStop(1, WARNA.malam);
    tutup(muka, badan);
    // Gerak air mengecil makin dalam (faktor e^-kz), jadi garis di bawah makin datar
    for (let n = 20; n >= 1; n--) {
      const z = 5 * n ** 1.28, susut = Math.exp(-2 * Math.PI * z / panjang());
      g.globalAlpha = .62 * Math.exp(-n * .13); g.strokeStyle = "#6fb0f2"; g.lineWidth = 1;
      g.stroke(jalurAir(x => air + z - m * naik(x, kini.tinggi, 0) * susut));
    }
    g.globalAlpha = 1;
    const gelap = g.createLinearGradient(0, tinggiPx - 60, 0, tinggiPx);  // laut memudar ke latar halaman, tanpa tepi terpotong
    gelap.addColorStop(0, "rgba(6,26,43,0)"); gelap.addColorStop(1, WARNA.malam);
    g.fillStyle = gelap; g.fillRect(0, tinggiPx - 60, lebar, 60);
    g.strokeStyle = cahaya; g.lineWidth = 2.2; g.stroke(jalurAir(muka));
    if (kini.tinggi >= 4) {                                              // titik putih: gelombang 4 m atau lebih, sama seperti di lanskap
      g.fillStyle = "#fff"; g.beginPath();
      for (let x = 4; x < lebar; x += 9) if (naik(x, kini.tinggi, 0) > kini.tinggi * .27) { const y = muka(x); g.moveTo(x + 1.8, y); g.arc(x, y, 1.8, 0, 7); }
      g.fill();
    }
  }

  // ---------- Hembusan angin: panjang dan lajunya sebanding dengan kecepatan angin ----------
  let hembusan = [];
  function gambarAngin(dt) {
    const s = tuju.arahAngin, kuat = Math.min(1, kini.angin / 18);
    const jalan = [new Path2D(), new Path2D(), new Path2D()];
    hembusan.forEach((h, k) => {
      h.x += s * kini.angin * 24 * h.s * dt;
      if (h.x < -80 || h.x > lebar + 80) { h.x = s > 0 ? -70 : lebar + 70; h.y = Math.random() * rataAir(); }
      const l = kini.angin * 3.1 * h.s, y = h.y + Math.sin(h.x / 90 + k) * 4, j = jalan[k % 3];
      j.moveTo(h.x, y); j.quadraticCurveTo(h.x - s * l / 2, y + Math.sin(h.x / 70 + k) * 3, h.x - s * l, h.y + Math.sin((h.x - s * l) / 90 + k) * 4);
    });
    g.lineCap = "round";
    jalan.forEach((j, n) => { g.strokeStyle = `rgba(${["224,115,58", "244,150,100", "255,206,176"][n]},${[.5, .6, .7][n] * (.55 + .6 * kuat)})`; g.lineWidth = 1 + n * .35; g.stroke(j); });
  }

  // ---------- Papan duga dan buoy ----------
  function gambarPapanDuga(x) {
    // Angka 0 berada di lembah gelombang, sehingga puncak terbaca sebagai tinggi gelombang
    const m = pxPerMeter(), nol = rataAir() + kini.tinggi / 2 * m;
    g.strokeStyle = WARNA.tinta; g.fillStyle = WARNA.tinta; g.lineWidth = 1.5;
    g.beginPath(); g.moveTo(x, nol); g.lineTo(x, nol - 9 * m);
    for (let k = 0; k <= 9; k++) { g.moveTo(x, nol - k * m); g.lineTo(x + 11, nol - k * m); if (k < 9) { g.moveTo(x, nol - (k + .5) * m); g.lineTo(x + 5, nol - (k + .5) * m); } }
    g.stroke();
    g.font = `700 ${Math.max(13, m * 0.5)}px "Sofia Sans Extra Condensed", sans-serif`; g.textAlign = "left"; g.textBaseline = "middle"; g.lineJoin = "round";
    g.strokeStyle = WARNA.malam; g.lineWidth = 4;
    for (let k = 1; k <= 9; k++) { const t = k === 9 ? "9 m" : String(k); g.strokeText(t, x + 16, nol - k * m); g.fillText(t, x + 16, nol - k * m); }
    if (tuju.ada) { g.fillStyle = WARNA.buoy; g.fillRect(x - 12, nol - kini.tinggi * m - 1.5, 46, 3); }
  }

  function gambarBuoy(x) {
    const m = pxPerMeter(), y = muka(x) + 0.12 * m;
    const miring = Math.atan((muka(x + 25) - muka(x - 25)) / 50) * 0.35;
    g.save(); g.translate(x, y); g.rotate(miring);
    // tiang dan alat ukur angin setinggi 3,8 m
    g.strokeStyle = WARNA.tinta; g.lineWidth = Math.max(1.6, m * 0.06); g.lineCap = "round";
    g.beginPath();
    g.moveTo(-0.55 * m, -0.4 * m); g.lineTo(0, -3.8 * m); g.lineTo(0.55 * m, -0.4 * m);
    g.moveTo(-0.33 * m, -1.75 * m); g.lineTo(0.33 * m, -1.75 * m); g.stroke();
    // panji: mendatar saat angin kencang, terkulai saat tenang; berkibar searah angin
    const kuat = Math.min(1, kini.angin / 12), s = tuju.arahAngin, p = 1.5 * m;
    const sudut = (1 - kuat) * 1.25 + (gerak.jalan ? Math.sin(fase * 5) * 0.06 * kini.angin / 8 : 0);
    g.fillStyle = WARNA.angin; g.beginPath();
    g.moveTo(0, -3.8 * m); g.lineTo(Math.cos(sudut) * p * s, -3.55 * m + Math.sin(sudut) * p); g.lineTo(0, -3.25 * m); g.closePath(); g.fill();
    // lambung berdiameter 3 m
    g.fillStyle = WARNA.buoy; g.beginPath();
    g.moveTo(-1.5 * m, -0.45 * m); g.lineTo(1.5 * m, -0.45 * m); g.lineTo(1.15 * m, 0.5 * m); g.lineTo(-1.15 * m, 0.5 * m);
    g.closePath(); g.fill();
    g.fillStyle = WARNA.malam; g.textAlign = "center"; g.textBaseline = "middle";
    g.font = `800 ${m * 0.72}px "Sofia Sans Extra Condensed", sans-serif`; g.fillText("51101", 0, 0.03 * m);
    // orang 1,7 m sebagai pembanding
    const ox = 1.02 * m, kaki = -0.45 * m;
    g.fillStyle = g.strokeStyle = WARNA.tinta;
    g.beginPath(); g.arc(ox, kaki - 1.55 * m, 0.15 * m, 0, 7); g.fill();
    g.lineWidth = 0.3 * m; g.beginPath(); g.moveTo(ox, kaki - 1.2 * m); g.lineTo(ox, kaki - 0.8 * m); g.stroke();
    g.lineWidth = 0.13 * m; g.beginPath();
    g.moveTo(ox - 0.07 * m, kaki - 0.75 * m); g.lineTo(ox - 0.1 * m, kaki - 0.05 * m);
    g.moveTo(ox + 0.07 * m, kaki - 0.75 * m); g.lineTo(ox + 0.1 * m, kaki - 0.05 * m); g.stroke();
    g.restore();
  }

  function gambar(dt = 0) {
    if (tampilan !== "samping" || !lebar) return;
    g.clearRect(0, 0, lebar, tinggiPx);
    gambarAngin(dt); gambarAir();
    gambarBuoy(lebar < 700 ? lebar * 0.62 : lebar * 0.42);
    gambarPapanDuga(Math.max(28, lebar * 0.04 + 12));
    if (!tuju.ada) {
      g.fillStyle = WARNA.tinta; g.textAlign = "center"; g.font = '600 18px "Sofia Sans", sans-serif';
      g.fillText("Data gelombang pada jam ini hilang", lebar * 0.5, rataAir() - 130);
    }
  }

  new IntersectionObserver(([e]) => { terlihat = e.isIntersecting; nyalakan(); }).observe(wadah);
  let bingkai = 0;
  const bergerak = () => gerak.jalan && terlihat && tampilan === "samping";
  function putaran(t) {
    bingkai = 0; if (!bergerak()) return;
    const lewat = Math.max(0, (t - sebelum) / 1000), dt = Math.min(0.05, lewat); sebelum = t;
    dekatkan(kini, tuju, lewat); fase += dt * 2 * Math.PI / kini.periode;      // gerak sesuai periode aslinya
    gambar(dt); bingkai = requestAnimationFrame(putaran);
  }
  // Hanya satu yang bergerak: tampilan samping di sini, atau laut 3D di pekerjanya
  function nyalakan() {
    perintah("terlihat", terlihat && tampilan !== "samping");
    if (!bingkai && bergerak()) { sebelum = performance.now(); bingkai = requestAnimationFrame(putaran); }
  }

  // ---------- Garis waktu: tiap garis tegak adalah gelombang tertinggi pada rentang selebar 3 piksel ----------
  // Berupa SVG, bukan kanvas: menyiapkan kanvas pertama di halaman bisa menahan HP ratusan milidetik
  let lebarSiluet = 0;
  function gambarSiluet() {
    const T = 92, lompat = 3, n = Math.floor(siluet.clientWidth / lompat);                  // 92 piksel, sama dengan tingginya di style.css
    if (n === lebarSiluet) return;
    lebarSiluet = n; const maks = new Float32Array(n), jalur = JENJANG_TINGGI.map(() => "");
    for (let i = 0; i < N; i++) { const p = Math.min(n - 1, Math.floor(i / N * n)), v = wvht[i]; if (v !== null && v > maks[p]) maks[p] = v; }
    maks.forEach((v, p) => { if (v > 0) jalur[JENJANG_TINGGI.findIndex(j => v <= j.sampai)] += `M${p * lompat + 1} ${T}V${(T - v / 8.8 * T).toFixed(1)}`; });
    siluet.replaceChildren(...JENJANG_TINGGI.map((j, k) => svg("path", { d: jalur[k], stroke: j.warna, "stroke-width": 1.5, "stroke-linecap": "round" })));
  }

  // ---------- Kompas ----------
  const titik = (d, r) => [Math.sin(d * Math.PI / 180) * r, -Math.cos(d * Math.PI / 180) * r];
  function panah(d, warna) {
    if (d === null) return "";
    const [x1, y1] = titik(d, 42), [x2, y2] = titik(d, 12), [ax, ay] = titik(d - 17, 24), [bx, by] = titik(d + 17, 24);
    return `<path d="M${x1} ${y1}L${x2} ${y2}M${ax} ${ay}L${x2} ${y2}L${bx} ${by}" fill="none" stroke="${warna}" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>`;
  }
  function gambarKompas(i) {
    const huruf = [["U", 0], ["T", 90], ["S", 180], ["B", 270]].map(([h, d]) => {
      const [x, y] = titik(d, 52); return `<text x="${x}" y="${y}" text-anchor="middle" dominant-baseline="central" font-size="16" font-weight="600" fill="currentColor">${h}</text>`;
    }).join("");
    el("kompas").innerHTML = `<circle r="42" fill="none" stroke="${WARNA.redup}" stroke-width="1.5"/>${huruf}${panah(mwd[i], WARNA.gelombang)}${panah(wdir[i], WARNA.angin)}`;
  }

  // ---------- Perubahan jam ----------
  const isi = (id, v, satuan, d) => { el(id).innerHTML = v === null ? "<small>tidak ada data</small>" : `${angka(v, d)} <small>${satuan}</small>`; };
  function tampilkan(i, langsung = false) {
    tuju.ada = wvht[i] !== null;
    tuju.tinggi = wvht[i] ?? 0; tuju.periode = dpd[i] ?? 10; tuju.angin = wspd[i] ?? 0;
    // datang dari barat (181-359°) berarti bergerak ke kanan
    if (mwd[i] !== null) { tuju.arahOmbak = Math.sin(mwd[i] * Math.PI / 180) > 0 ? -1 : 1; tuju.dariOmbak = mwd[i]; }
    if (wdir[i] !== null) { tuju.arahAngin = Math.sin(wdir[i] * Math.PI / 180) > 0 ? -1 : 1; tuju.dariAngin = wdir[i]; }
    perintah("data", { ...tuju }, langsung);
    if (!gerak.jalan) fase = Math.PI / 2;
    if (langsung || !gerak.jalan) tepatkan(); else { clearTimeout(cadangan); cadangan = setTimeout(tepatkan, 900); }
  }
  function tulis(i) {
    const t = saat(i);
    el("b-tanggal").textContent = tanggal(t, true); el("b-jam").textContent = "pukul " + pukul(t);
    isi("b-wvht", wvht[i], "m", 2); isi("b-wspd", wspd[i], "m/s", 1); isi("b-dpd", dpd[i], "detik", 1);
    gambarKompas(i);
    el("b-arah").textContent = [mwd[i] !== null && `Gelombang dari ${namaArah(mwd[i])}`, wdir[i] !== null && `angin dari ${namaArah(wdir[i])}`].filter(Boolean).join(", ");
    const label = tuju.ada ? `Ilustrasi laut dengan gelombang ${angka(wvht[i], 2)} meter dan buoy setinggi 3,8 meter` : "Data gelombang pada jam ini hilang";
    kanvas.setAttribute("aria-label", label); wadah.setAttribute("aria-label", label + ". Tombol panah memutar pandangan.");
    geser.value = i; geser.setAttribute("aria-valuetext", `${tanggal(t, true)} pukul ${pukul(t)}`);
    inputTanggal.value = t.toISOString().slice(0, 10);
    document.querySelectorAll("[data-waktu]").forEach(b => b.setAttribute("aria-pressed", MOMEN[b.dataset.waktu] === i));
  }
  // Pastikan gambar berakhir tepat di nilai datanya, juga saat browser menahan animasi
  let cadangan = 0;
  function samakan() { for (const n of Object.keys(kini)) kini[n] = tuju[n]; }
  function tepatkan() { samakan(); gambar(); }

  // ---------- Putar 3 hari sebelum sampai 3 hari sesudah ----------
  let pemutar = null;
  function berhenti() { clearInterval(pemutar); pemutar = null; tombolPutar.textContent = "Putar dari 3 hari sebelumnya"; }
  tombolPutar.addEventListener("click", () => {
    if (pemutar) return berhenti();
    const akhir = Math.min(N - 1, pilih.i + 72);
    pilih.ubah(pilih.i - 72); tombolPutar.textContent = "Berhenti";
    pemutar = setInterval(() => { if (pilih.i >= akhir) berhenti(); else pilih.ubah(pilih.i + 1); }, 130);
  });

  geser.max = N - 1;
  geser.addEventListener("input", () => { berhenti(); pilih.ubah(+geser.value); });
  inputTanggal.addEventListener("change", () => { if (inputTanggal.value) { berhenti(); pilih.ubah(indeksJam(inputTanggal.value + "T12:00")); } });
  document.querySelectorAll("[data-waktu]").forEach(b => b.addEventListener("click", () => { berhenti(); pilih.ubah(MOMEN[b.dataset.waktu]); }));

  pilih.saatBerubah(i => { tampilkan(i); tulis(i); });
  if (+geser.value !== pilih.i || inputTanggal.value !== saat(pilih.i).toISOString().slice(0, 10)) tulis(pilih.i);      // isi awalnya sudah ada di index.html
  perintah("gerak", gerak.jalan); tampilkan(pilih.i, true);
  document.fonts?.ready.then(() => gambar());
  gerak.saatBerubah(() => { perintah("gerak", gerak.jalan); if (gerak.jalan) nyalakan(); else tepatkan(); });
})();
