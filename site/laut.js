// Ilustrasi penampang laut dan garis waktu di bagian atas halaman.
"use strict";

(() => {
  const kanvas = el("laut"), g = kanvas.getContext("2d");
  const siluet = el("siluet"), geser = el("geser"), inputTanggal = el("tanggal"), tombolPutar = el("putar");
  const gerakMinim = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const WARNA = { langit: "#cfe4f1", belakang: "#7fb4e4", atas: "#257de0", dalam: "#0b3a6e", buoy: "#ffc21a", tinta: "#0c2233" };

  // Nilai yang sedang digambar; bergerak halus menuju data jam terpilih
  const kini = { tinggi: 0, periode: 10, angin: 0 };
  const tuju = { tinggi: 0, periode: 10, angin: 0, arahOmbak: 1, arahAngin: -1, ada: true };
  let fase = Math.PI / 2, lebar = 0, tinggiPx = 0, sebelum = 0;

  function ukur() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    for (const k of [kanvas, siluet]) {
      k.width = k.clientWidth * dpr; k.height = k.clientHeight * dpr;
      k.getContext("2d").setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    lebar = kanvas.clientWidth; tinggiPx = kanvas.clientHeight;
    gambarSiluet(); gambar();
  }

  // ---------- Laut ----------
  // Tinggi kanvas = 14 m: ruang di atas cukup untuk tiang buoy di puncak gelombang tertinggi
  const pxPerMeter = () => tinggiPx / 14;
  const rataAir = () => tinggiPx * 0.625;

  function muka(x, tinggi, geserFase) {
    // Panjang gelombang laut dalam L = 1,56 T²; arah mendatar dipadatkan supaya beberapa gelombang muat di layar
    const panjang = Math.max(120, 1.56 * kini.periode ** 2 * 1.5);
    const riak = kini.angin * 0.012;
    const s = tuju.arahOmbak;
    return rataAir() - pxPerMeter() * (
      tinggi / 2 * Math.sin(2 * Math.PI * x / panjang * s - fase + geserFase)
      + riak * Math.sin(x / 13 - tuju.arahAngin * fase * 2.6) + riak * 0.6 * Math.sin(x / 7.3 - tuju.arahAngin * fase * 4.1));
  }

  function isiAir(tinggi, geserFase, warna) {
    g.beginPath(); g.moveTo(0, tinggiPx);
    for (let x = 0; x <= lebar + 4; x += 4) g.lineTo(x, muka(x, tinggi, geserFase));
    g.lineTo(lebar + 4, tinggiPx); g.closePath(); g.fillStyle = warna; g.fill();
  }

  function gambarPapanDuga(x) {
    // Papan duga: angka 0 berada di lembah gelombang, sehingga puncak terbaca sebagai tinggi gelombang
    const m = pxPerMeter(), nol = rataAir() + kini.tinggi / 2 * m, l = 34;
    g.fillStyle = "#fff"; g.fillRect(x, nol - 9.5 * m, l, 9.5 * m);
    g.fillStyle = WARNA.tinta; g.font = `700 ${Math.max(12, m * 0.5)}px "Sofia Sans Extra Condensed", sans-serif`;
    g.textAlign = "left"; g.textBaseline = "middle";
    for (let k = 0; k <= 9; k++) {
      g.fillRect(x, nol - k * m - 1, 12, 2);
      if (k < 9) g.fillRect(x, nol - (k + 0.5) * m - 0.5, 6, 1);
      if (k > 0) g.fillText(k === 9 ? "9 m" : k, x + 15, nol - k * m);
    }
    if (tuju.ada) {
      const y = nol - kini.tinggi * m;
      g.fillStyle = WARNA.buoy; g.fillRect(x - 10, y - 2, l + 20, 4);
    }
  }

  function gambarBuoy(x) {
    const m = pxPerMeter();
    const y = muka(x, kini.tinggi, 0) + 0.12 * m;
    const miring = Math.atan((muka(x + 25, kini.tinggi, 0) - muka(x - 25, kini.tinggi, 0)) / 50) * 0.35;
    g.save(); g.translate(x, y); g.rotate(miring);
    // tiang dan alat ukur angin setinggi 3,8 m
    g.strokeStyle = WARNA.tinta; g.lineWidth = Math.max(2, m * 0.08); g.lineCap = "round";
    g.beginPath();
    g.moveTo(-0.55 * m, -0.4 * m); g.lineTo(0, -3.8 * m); g.lineTo(0.55 * m, -0.4 * m);
    g.moveTo(-0.33 * m, -1.75 * m); g.lineTo(0.33 * m, -1.75 * m); g.stroke();
    // panji: mendatar saat angin kencang, terkulai saat tenang; berkibar searah angin
    const kuat = Math.min(1, kini.angin / 12), s = tuju.arahAngin, p = 1.5 * m;
    const sudut = (1 - kuat) * 1.25 + (gerakMinim ? 0 : Math.sin(fase * 5) * 0.06 * kini.angin / 8);
    const ux = Math.cos(sudut) * p * s, uy = Math.sin(sudut) * p;
    g.fillStyle = "#f47230"; g.beginPath();
    g.moveTo(0, -3.8 * m); g.lineTo(ux, -3.55 * m + uy); g.lineTo(0, -3.25 * m); g.closePath(); g.fill();
    // lambung berdiameter 3 m
    g.fillStyle = WARNA.buoy; g.beginPath();
    g.moveTo(-1.5 * m, -0.45 * m); g.lineTo(1.5 * m, -0.45 * m); g.lineTo(1.15 * m, 0.5 * m); g.lineTo(-1.15 * m, 0.5 * m);
    g.closePath(); g.fill();
    g.fillStyle = WARNA.tinta; g.textAlign = "center"; g.textBaseline = "middle";
    g.font = `800 ${m * 0.72}px "Sofia Sans Extra Condensed", sans-serif`; g.fillText("51101", 0, 0.03 * m);
    // orang 1,7 m sebagai pembanding
    const ox = 1.02 * m, kaki = -0.45 * m;
    g.beginPath(); g.arc(ox, kaki - 1.55 * m, 0.15 * m, 0, 7); g.fill();
    g.lineWidth = 0.3 * m; g.beginPath(); g.moveTo(ox, kaki - 1.2 * m); g.lineTo(ox, kaki - 0.8 * m); g.stroke();
    g.lineWidth = 0.13 * m; g.beginPath();
    g.moveTo(ox - 0.07 * m, kaki - 0.75 * m); g.lineTo(ox - 0.1 * m, kaki - 0.05 * m);
    g.moveTo(ox + 0.07 * m, kaki - 0.75 * m); g.lineTo(ox + 0.1 * m, kaki - 0.05 * m); g.stroke();
    g.restore();
  }

  function gambar() {
    if (!lebar) return;
    g.clearRect(0, 0, lebar, tinggiPx);
    g.fillStyle = WARNA.langit; g.fillRect(0, 0, lebar, tinggiPx);
    isiAir(kini.tinggi * 0.7, 1.9, WARNA.belakang);
    const air = g.createLinearGradient(0, rataAir() - 60, 0, tinggiPx);
    air.addColorStop(0, WARNA.atas); air.addColorStop(1, WARNA.dalam);
    isiAir(kini.tinggi, 0, air);
    gambarBuoy(lebar < 700 ? lebar * 0.62 : lebar * 0.42);
    gambarPapanDuga(Math.max(26, lebar * 0.04 + 10));
    if (!tuju.ada) {
      g.fillStyle = WARNA.tinta; g.textAlign = "center"; g.font = '600 18px "Sofia Sans", sans-serif';
      g.fillText("Data gelombang pada jam ini hilang", lebar * 0.5, rataAir() - 130);
    }
  }

  let terlihat = true;
  new IntersectionObserver(([e]) => { terlihat = e.isIntersecting; }).observe(kanvas);
  function putaran(t) {
    const lewat = Math.max(0, (t - sebelum) / 1000), dt = Math.min(0.05, lewat); sebelum = t;
    if (terlihat) {
      const k = 1 - Math.exp(-lewat * 6);                  // memakai waktu nyata, jadi tetap cepat di perangkat lambat
      kini.tinggi += (tuju.tinggi - kini.tinggi) * k;
      kini.periode += (tuju.periode - kini.periode) * k;
      kini.angin += (tuju.angin - kini.angin) * k;
      fase += dt * 2 * Math.PI / kini.periode;             // gerak sesuai periode aslinya
      gambar();
    }
    requestAnimationFrame(putaran);
  }

  // ---------- Garis waktu ----------
  function gambarSiluet() {
    const s = siluet.getContext("2d"), L = siluet.clientWidth, T = siluet.clientHeight;
    s.clearRect(0, 0, L, T); s.beginPath(); s.moveTo(0, T);
    const maks = new Float32Array(Math.ceil(L));           // gelombang tertinggi di tiap piksel
    wvht.forEach((v, i) => { const p = Math.floor(i / N * L); if (v !== null && v > maks[p]) maks[p] = v; });
    maks.forEach((v, p) => s.lineTo(p, T - v / 8.6 * T));
    s.lineTo(L, T); s.closePath(); s.fillStyle = "#6aabf1"; s.fill();
  }

  // ---------- Kompas ----------
  const titik = (d, r) => [Math.sin(d * Math.PI / 180) * r, -Math.cos(d * Math.PI / 180) * r];
  function panah(d, warna) {
    if (d === null) return "";
    const [x1, y1] = titik(d, 44), [x2, y2] = titik(d, 12), [ax, ay] = titik(d - 17, 25), [bx, by] = titik(d + 17, 25);
    return `<path d="M${x1} ${y1}L${x2} ${y2}M${ax} ${ay}L${x2} ${y2}L${bx} ${by}" fill="none" stroke="${warna}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`;
  }
  function gambarKompas(i) {
    const huruf = [["U", 0], ["T", 90], ["S", 180], ["B", 270]].map(([h, d]) => {
      const [x, y] = titik(d, 53); return `<text x="${x}" y="${y}" text-anchor="middle" dominant-baseline="central" font-size="14" font-weight="600" fill="currentColor">${h}</text>`;
    }).join("");
    el("kompas").innerHTML = `<circle r="44" fill="#fff" stroke="currentColor" stroke-width="1.5"/>${huruf}${panah(mwd[i], "#257de0")}${panah(wdir[i], "#f47230")}`;
  }

  // ---------- Perubahan jam ----------
  const isi = (id, v, satuan, d) => { el(id).innerHTML = v === null ? "<small>tidak ada data</small>" : `${angka(v, d)} <small>${satuan}</small>`; };
  function tampilkan(i) {
    const t = waktu[i];
    tuju.ada = wvht[i] !== null;
    tuju.tinggi = wvht[i] ?? 0; tuju.periode = dpd[i] ?? 10; tuju.angin = wspd[i] ?? 0;
    // datang dari barat (181-359°) berarti bergerak ke kanan
    if (mwd[i] !== null) tuju.arahOmbak = Math.sin(mwd[i] * Math.PI / 180) > 0 ? -1 : 1;
    if (wdir[i] !== null) tuju.arahAngin = Math.sin(wdir[i] * Math.PI / 180) > 0 ? -1 : 1;

    el("b-tanggal").textContent = tanggal(t, true); el("b-jam").textContent = "pukul " + pukul(t);
    isi("b-wvht", wvht[i], "m", 2); isi("b-wspd", wspd[i], "m/s", 1); isi("b-dpd", dpd[i], "detik", 1);
    gambarKompas(i);
    el("b-arah").textContent = [mwd[i] !== null && `Gelombang dari ${namaArah(mwd[i])}`, wdir[i] !== null && `angin dari ${namaArah(wdir[i])}`].filter(Boolean).join(", ");
    kanvas.setAttribute("aria-label", tuju.ada
      ? `Ilustrasi laut dengan gelombang ${angka(wvht[i], 2)} meter dan buoy setinggi 3,8 meter` : "Data gelombang pada jam ini hilang");
    geser.value = i; geser.setAttribute("aria-valuetext", `${tanggal(t, true)} pukul ${pukul(t)}`);
    inputTanggal.value = iso[i].slice(0, 10);
    document.querySelectorAll("[data-waktu]").forEach(b => b.setAttribute("aria-pressed", MOMEN[b.dataset.waktu] === i));
    if (gerakMinim) { fase = Math.PI / 2; tepatkan(); }
    else { clearTimeout(cadangan); cadangan = setTimeout(tepatkan, 900); }
  }
  // Pastikan gambar berakhir tepat di nilai datanya, juga saat browser menahan animasi
  let cadangan = 0;
  function tepatkan() { Object.assign(kini, { tinggi: tuju.tinggi, periode: tuju.periode, angin: tuju.angin }); gambar(); }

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
  addEventListener("resize", ukur);

  pilih.saatBerubah(tampilkan);
  tampilkan(pilih.i);
  tepatkan();
  ukur();
  document.fonts?.ready.then(ukur);
  if (!gerakMinim) requestAnimationFrame(t => { sebelum = t; putaran(t); });
})();
