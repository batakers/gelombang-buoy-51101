// Bagian "Tebak gelombang": pengunjung menebak tinggi gelombang dari kecepatan angin.
"use strict";

(() => {
  const JUMLAH = 5, MAKS = 9;                               // jumlah soal; batas tebakan dalam meter
  const papan = el("tebak-laut"), sebaran = el("tebak-sebaran"), input = el("tebak-nilai"), tombol = el("tebak-kunci"), lihat = el("tebak-lihat");
  const RATA = rata(lengkap.map(i => wvht[i]));
  let soal = [], ke = 0, tahap = "tebak", galat = [], galatRata = [];      // tahap: tebak, terbuka, atau selesai

  // Satu soal dari tiap lapisan tinggi gelombang, supaya laut tenang sampai gelombang besar sama-sama muncul
  const urut = lengkap.filter(i => wdir[i] !== null).sort((a, b) => wvht[a] - wvht[b]);
  const LAPISAN = [[0, .2], [.2, .5], [.5, .8], [.8, .95], [.95, 1]];
  function acakSoal() {
    soal = LAPISAN.map(([a, b]) => urut[Math.floor((a + Math.random() * (b - a)) * urut.length)]);
    for (let k = soal.length - 1; k > 0; k--) {
      const j = Math.floor(Math.random() * (k + 1));
      [soal[k], soal[j]] = [soal[j], soal[k]];
    }
    ke = 0; galat = []; galatRata = [];
  }
  // Semua jam yang kecepatan anginnya berbeda paling banyak 0,5 m/s dari soal
  const jamMirip = i => lengkap.filter(j => Math.abs(wspd[j] - wspd[i]) <= .5);

  // ---------- Gelombang yang bisa ditarik ----------
  const L = 420, T = 300, PX = 26, AIR = 178, XB = 150, XT = 360;     // ukuran gambar; 26 piksel = 1 meter; XB = letak buoy, XT = letak titik yang ditarik
  const PUNCAK = x => Math.cos((x - XB) / L * 4 * Math.PI);  // 1 di puncak, -1 di lembah; puncaknya tepat di buoy
  function ombak(tinggi, turun = 0, geser = 0) {
    let d = "";
    for (let x = 0; x <= L; x += 6) d += `${x ? "L" : "M"}${x} ${(AIR + turun - tinggi / 2 * PX * PUNCAK(x + geser)).toFixed(1)}`;
    return d;
  }
  function air(tinggi) {                                    // garis bertumpuk seperti laut di pembuka halaman
    const dasar = `L${L} ${T}L0 ${T}Z`, a = Math.max(5, tinggi / 2 * PX), cahaya = svg("linearGradient", { id: "tebak-cahaya", gradientUnits: "userSpaceOnUse", x1: 0, x2: 0, y1: AIR - a, y2: AIR + a });
    [[0, "#f2f9ff"], [.45, "#7db8f4"], [1, "#2f6cae"]].forEach(([offset, warna]) => cahaya.append(svg("stop", { offset, "stop-color": warna })));
    const badan = svg("linearGradient", { id: "tebak-badan", gradientUnits: "userSpaceOnUse", x1: 0, x2: 0, y1: AIR - a, y2: T });
    badan.append(svg("stop", { offset: 0, "stop-color": "#0f3f6f" }), svg("stop", { offset: 1, "stop-color": WARNA.malam }));
    const isi = [cahaya, badan];
    for (let n = 3; n >= 1; n--) {
      const d = ombak(tinggi * (1 - n * .17), -n * 9, n * 34);
      isi.push(svg("path", { d: d + dasar, fill: WARNA.malam }), svg("path", { d, fill: "none", stroke: "url(#tebak-cahaya)", "stroke-width": 1, "stroke-opacity": .6 - n * .12 }));
    }
    isi.push(svg("path", { d: ombak(tinggi) + dasar, fill: "url(#tebak-badan)" }));
    for (let n = 13; n >= 1; n--) {                         // gerak air mengecil makin dalam
      const z = 4 * n ** 1.28;
      isi.push(svg("path", { d: ombak(tinggi * Math.exp(-4 * Math.PI * z / L), z), fill: "none", stroke: "#6fb0f2", "stroke-width": 1, "stroke-opacity": .62 * Math.exp(-n * .15) }));
    }
    isi.push(svg("path", { d: ombak(tinggi), fill: "none", stroke: "url(#tebak-cahaya)", "stroke-width": 2.6 }));
    if (tinggi >= 4) for (let x = 5; x < L; x += 9) if (PUNCAK(x) > .55) isi.push(svg("circle", { cx: x, cy: AIR - tinggi / 2 * PX * PUNCAK(x), r: 1.9, fill: WARNA.swell }));
    return isi;
  }
  function buoy(tinggi) {                                   // buoy dan orang 1,7 m di puncak gelombang sebagai pembanding
    const grup = svg("g", { transform: `translate(${XB} ${AIR - tinggi / 2 * PX})` });
    grup.append(
      svg("path", { d: `M${-.55 * PX} ${-.4 * PX}L0 ${-3.8 * PX}L${.55 * PX} ${-.4 * PX}`, fill: "none", stroke: WARNA.tinta, "stroke-width": 2.5 }),
      svg("path", { d: `M${-1.5 * PX} ${-.45 * PX}H${1.5 * PX}L${1.15 * PX} ${.5 * PX}H${-1.15 * PX}Z`, fill: WARNA.buoy }),
      svg("circle", { cx: 1.02 * PX, cy: -2 * PX, r: .16 * PX, fill: WARNA.tinta }),
      svg("path", { d: `M${1.02 * PX} ${-1.6 * PX}V${-.6 * PX}`, stroke: WARNA.tinta, "stroke-width": .28 * PX, "stroke-linecap": "round" }),
    );
    return grup;
  }
  function gambarLaut() {
    const t = +input.value, asli = wvht[soal[ke]];
    if (tahap === "tebak") {
      const atas = AIR - t / 2 * PX, bawah = AIR + t / 2 * PX, x = XT, r = 11 * T / (papan.clientHeight || T);      // 22 piksel di layar, sama dengan titik penggeser
      papan.replaceChildren(
        ...air(t), buoy(t),
        svg("path", { d: `M${x} ${atas}V${bawah}M${x - 9} ${bawah}h18`, stroke: WARNA.tinta, "stroke-width": 2 }),
        svg("circle", { cx: x, cy: atas, r, fill: WARNA.tinta }),
        svg("text", { x, y: atas - r - 9, "text-anchor": "middle", class: "t-penanda" }, angka(t, 1) + " m"),
      );
    } else {
      papan.replaceChildren(                                // garis titik-titik = tebakan, gelombang penuh = yang sebenarnya
        ...air(asli),
        svg("path", { d: ombak(t), fill: "none", stroke: WARNA.tinta, "stroke-width": 4, "stroke-linecap": "round", "stroke-dasharray": "0 9" }),
        buoy(asli),
      );
    }
    el("tebak-angka").textContent = angka(t, 1) + " m";
  }

  // ---------- Sebaran gelombang pada angin yang mirip ----------
  function gambarSebaran() {
    const i = soal[ke], W = sebaran.clientWidth || 500, H = 230, tepi = 8, dasar = H - 30, px = v => tepi + v / MAKS * (W - 2 * tepi);
    const isi = [];
    if (tahap !== "tebak") {
      const n = new Array(MAKS * 4).fill(0);
      jamMirip(i).forEach(j => n[Math.floor(wvht[j] / .25)]++);
      const maks = Math.max(...n);
      n.forEach((c, k) => {
        if (!c) return;
        const h = Math.max(2, c / maks * (dasar - 66)), x = px((k + .5) * .25);
        isi.push(svg("path", { d: `M${x} ${dasar}v${-h}`, stroke: "#6fb0f2", "stroke-width": 1.5 }), svg("circle", { cx: x, cy: dasar - h, r: 3, fill: "#6fb0f2" }));
      });
    }
    for (let v = 0; v <= MAKS; v++) isi.push(svg("text", { x: px(v), y: H - 10, "text-anchor": v === 0 ? "start" : v === MAKS ? "end" : "middle", class: "t-sumbu" }, v === MAKS ? "9 m" : v));
    isi.push(svg("path", { d: `M${tepi} ${dasar}H${W - tepi}`, stroke: WARNA.redup, "stroke-width": 1.5 }));
    const penanda = (v, teks, y, titik2) => {
      // Label pindah ke kiri bila di kanannya tidak muat atau ada garis tebakan
      const x = px(v), kiri = x > W - 160 || (!titik2 && +input.value > v && x > 170);
      isi.push(svg("path", { d: `M${x} ${y + 11}V${dasar}`, stroke: WARNA.tinta, "stroke-width": titik2 ? 4 : 3, "stroke-linecap": "round", ...(titik2 && { "stroke-dasharray": "0 9" }) }),
        svg("circle", { cx: x, cy: y + 11, r: 6, fill: titik2 ? WARNA.malam : WARNA.tinta, stroke: WARNA.tinta, "stroke-width": 2.5 }),
        svg("text", { x: x + (kiri ? -13 : 13), y: y + 17, "text-anchor": kiri ? "end" : "start", class: "t-penanda" }, teks));
    };
    penanda(+input.value, "Tebakan " + angka(+input.value, 1) + " m", 0, true);
    if (tahap !== "tebak") penanda(wvht[i], "Sebenarnya " + angka(wvht[i], 2) + " m", 28, false);
    sebaran.setAttribute("viewBox", `0 0 ${W} ${H}`);
    sebaran.replaceChildren(...isi);
  }
  const gambar = () => { gambarLaut(); gambarSebaran(); };

  // ---------- Alur permainan ----------
  function tampilkanSoal() {
    const i = soal[ke];
    tahap = "tebak"; input.disabled = false; input.value = 3; lihat.hidden = true;
    tombol.textContent = "Kunci tebakan";
    el("tebak-ke").textContent = `Soal ${ke + 1} dari ${JUMLAH}`;
    el("tebak-soal").textContent = `Bulan ${BULAN_PENUH[bulanKe[i]]}, angin ${angka(wspd[i], 1)} m/s dari ${namaArah(wdir[i])}. Setinggi apa gelombangnya?`;
    el("tebak-hasil").textContent = "Tarik titik putihnya naik atau turun, atau geser pengaturnya, lalu kunci tebakan.";
    gambar();
  }
  function buka() {
    const i = soal[ke], selisih = Math.abs(+input.value - wvht[i]), mirip = jamMirip(i).map(j => wvht[j]);
    tahap = "terbuka"; input.disabled = true; lihat.hidden = false;
    galat.push(selisih); galatRata.push(Math.abs(RATA - wvht[i]));
    el("tebak-hasil").textContent = (selisih < .25 ? "Hampir tepat! " : `Meleset ${angka(selisih, 1)} m. `)
      + `Saat anginnya sekitar ${angka(wspd[i], 1)} m/s, gelombang di sini pernah setinggi ${angka(Math.min(...mirip), 1)} sampai ${angka(Math.max(...mirip), 1)} m, seperti terlihat pada garis biru. `
      + (dpd[i] >= 12 ? `Periode gelombang ini ${angka(dpd[i], 1)} detik, tanda swell dari jauh.` : `Periodenya ${angka(dpd[i], 1)} detik, lebih dekat ke gelombang bentukan angin setempat.`);
    tombol.textContent = ke + 1 < JUMLAH ? "Soal berikutnya" : "Lihat hasil akhir";
    gambar();
  }
  function selesai() {
    const a = rata(galat), b = rata(galatRata);
    tahap = "selesai"; lihat.hidden = true;
    el("tebak-ke").textContent = "Selesai";
    el("tebak-soal").textContent = `Tebakan Anda rata-rata meleset ${angka(a, 2)} m`;
    el("tebak-hasil").textContent = `Kalau selalu menebak rata-rata ${angka(RATA, 2)} m tanpa melihat anginnya, melesetnya ${angka(b, 2)} m. `
      + (a < b ? "Tebakan Anda lebih baik dari itu." : "Artinya, kecepatan angin saja memang petunjuk yang lemah.")
      + " Soalnya diacak, tetapi sengaja mencakup laut tenang sampai gelombang tinggi.";
    tombol.textContent = "Main lagi";
  }
  tombol.addEventListener("click", () => {
    if (tahap === "tebak") buka();
    else if (tahap === "selesai") { acakSoal(); tampilkanSoal(); }
    else if (ke + 1 < JUMLAH) { ke++; tampilkanSoal(); }
    else selesai();
  });
  input.addEventListener("input", gambar);
  lihat.addEventListener("click", () => { pilih.ubah(soal[ke]); keLaut(); });

  // Tarik langsung di gambar: puncak gelombang mengikuti kursor atau jari. Jari harus mulai di titik putih atau di buoynya;
  // usapan dari tempat lain tetap menggulir halaman, dan ketukan biasa memindahkan puncaknya ke situ.
  let tarik = false, ketuk = null, beda = 0;               // beda: jarak jari dari puncak saat mulai menarik, supaya ombaknya tidak melompat
  const letak = e => { const r = papan.getBoundingClientRect(), s = T / r.height; return [(e.clientX - r.left - r.width / 2) * s + L / 2, (e.clientY - r.top) * s]; };
  const puncak = () => AIR - input.value / 2 * PX;
  function dipegang(e) {
    const [x, y] = letak(e), p = puncak();
    return Math.hypot(x - XT, y - p) < 48 || (Math.abs(x - XB) < 48 && y > p - 4 * PX && y < p + PX);
  }
  function ikuti(e) {
    input.value = Math.max(+input.min, Math.min(+input.max, (AIR - letak(e)[1] + beda) * 2 / PX));
    gambar();
  }
  papan.addEventListener("touchstart", e => { if (tahap === "tebak" && e.touches.length === 1 && dipegang(e.touches[0])) e.preventDefault(); }, { passive: false });
  papan.addEventListener("pointerdown", e => {
    if (tahap !== "tebak" || !e.isPrimary) return;
    const jari = e.pointerType === "touch"; beda = 0;
    if (jari && !dipegang(e)) { ketuk = [e.clientX, e.clientY]; return; }
    if (jari) beda = letak(e)[1] - puncak();
    tarik = true; papan.setPointerCapture(e.pointerId); ikuti(e);
  });
  papan.addEventListener("pointermove", e => { if (tarik) ikuti(e); });
  papan.addEventListener("pointerup", e => { if (ketuk && Math.hypot(e.clientX - ketuk[0], e.clientY - ketuk[1]) < 10) ikuti(e); tarik = false; ketuk = null; });
  papan.addEventListener("pointercancel", () => { tarik = false; ketuk = null; });
  addEventListener("resize", gambar);

  acakSoal(); tampilkanSoal();
})();
