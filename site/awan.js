// Awan data: 43.340 jam sebagai titik di ruang 3D, dalam tiga susunan yang bisa saling berubah.
// Putih = swell (periode 12 detik atau lebih), biru = periode lebih pendek, sama dengan poster dan mawar arah.
"use strict";

(() => {
  // Tiga kanvas bertumpuk: garis sumbu di belakang, titik di tengah, tulisan dan penanda di depan
  const wadah = el("ruang"), kanvas = el("ruang-titik"), g = el("ruang-sumbu").getContext("2d"), h = el("ruang-teks").getContext("2d");
  const gl = kanvas.getContext("webgl2", { alpha: true, antialias: false, premultipliedAlpha: true });
  const baris = lengkap.filter(i => mwd[i] !== null), J = baris.length, RAD = Math.PI / 180, PUTAR = 2 * Math.PI;

  // ---------- Letak tiap jam pada tiga susunan; semuanya kira-kira muat di kubus -1 sampai 1 ----------
  const RUANG = { x: v => v / 20 * 2.1 - 1.05, y: v => v / 9 * 1.5 - .75, z: v => (v - 4) / 20 * 2.1 - 1.05 };      // angin, tinggi, periode
  const JARI = v => .16 + v / 9 * 1.05;                                  // jari-jari spiral dan arah: tinggi gelombang
  const TINGKAT = v => v * 1.5 - .75;                                    // 0..1 dari bawah ke atas
  const sudutHari = t => (t - Date.UTC(t.getUTCFullYear(), 0, 1)) / (366 * HARI) * PUTAR;
  // Alat di buoy hanya mencatat 24 nilai periode. Titiknya digeser acak di dalam celahnya supaya tidak menumpuk menjadi 24 lembar.
  const NILAI = [...new Set(baris.map(i => dpd[i]))].sort((a, b) => a - b);
  const CELAH = new Map(NILAI.map((v, k) => [v, [(v + (NILAI[k - 1] ?? v - .2)) / 2, (v + (NILAI[k + 1] ?? v + .4)) / 2]]));
  const geserPeriode = v => { const [a, b] = CELAH.get(v); return a + Math.random() * (b - a); };
  const letak = [0, 1, 2].map(() => new Float32Array(J * 3)), jenis = new Float32Array(J * 2);                      // jenis: swell, urutan acak
  baris.forEach((i, k) => {
    const t = waktu[i], a = sudutHari(t), r = JARI(wvht[i]), d = mwd[i] * RAD, acak = Math.random();
    letak[0].set([RUANG.x(wspd[i]), RUANG.y(wvht[i]), RUANG.z(geserPeriode(dpd[i]))], k * 3);
    letak[1].set([Math.sin(a) * r, TINGKAT(i / N), -Math.cos(a) * r], k * 3);
    letak[2].set([Math.sin(d) * r, TINGKAT(a / PUTAR), -Math.cos(d) * r], k * 3);
    jenis.set([dpd[i] >= 12 ? 1 : 0, acak], k * 2);
  });
  const keBaris = new Int32Array(N).fill(-1); baris.forEach((i, k) => { keBaris[i] = k; });

  // ---------- Pilihan jam yang disorot ----------
  const SOROT = {
    semua: { cocok: () => true, nama: "Semua jam" }, swell: { cocok: i => dpd[i] >= 12, nama: "Swell" }, pendek: { cocok: i => dpd[i] < 12, nama: "Periode di bawah 12 detik" }, tinggi: { cocok: i => wvht[i] >= 4, nama: "Gelombang 4 m atau lebih" },
  };
  for (const s of Object.values(SOROT)) { s.idx = baris.filter(s.cocok); s.r = korelasi(s.idx); s.tanda = Float32Array.from(baris, i => (s.cocok(i) ? 1 : 0)); }
  const ribuan = v => v.toLocaleString("id-ID"), tinggiSwell = SOROT.tinggi.idx.filter(i => dpd[i] >= 12).length;
  const ARTI = {
    semua: `${ribuan(J)} jam. Korelasi angin dan gelombang ${angka(SOROT.semua.r, 2)} bila semuanya dicampur, tetapi ${angka(SOROT.pendek.r, 2)} untuk periode pendek dan ${angka(SOROT.swell.r, 2)} untuk swell.`,
    swell: `${ribuan(SOROT.swell.idx.length)} jam swell. Korelasinya dengan angin di buoy hanya ${angka(SOROT.swell.r, 2)}, karena swell umumnya dibentuk badai di tempat lain.`,
    pendek: `${ribuan(SOROT.pendek.idx.length)} jam dengan periode di bawah 12 detik. Korelasinya dengan angin di buoy ${angka(SOROT.pendek.r, 2)}: makin kencang anginnya, makin tinggi gelombangnya.`,
    tinggi: `${ribuan(SOROT.tinggi.idx.length)} jam dengan gelombang 4 m atau lebih, dan ${ribuan(tinggiSwell)} di antaranya (${angka(100 * tinggiSwell / SOROT.tinggi.idx.length, 0)}%) swell.`,
  };
  const CARA = [
    "Dua sumbu mendatar adalah angin dan periode, sumbu tegaknya tinggi gelombang. Titik biru menanjak bersama angin, sedangkan titik putih tersebar jauh lebih acak.",
    "Satu putaran adalah satu tahun, dari 2020 di bawah sampai 2024 di atas. Makin jauh dari sumbu, makin tinggi gelombangnya; tonjolannya selalu di sisi musim dingin.",
    "Titik menjauh ke arah datangnya gelombang, sejauh tingginya. Januari di bawah dan Desember di atas, jadi terlihat arah datangnya berpindah sepanjang tahun.",
  ];

  // ---------- Keadaan ----------
  const kamera = { putar: 0, tunduk: 0 }, SUDUT_AWAL = [{ putar: 66, tunduk: 17 }, { putar: -24, tunduk: 24 }, { putar: -24, tunduk: 24 }];
  let L = 0, T = 0, dpr = 1, alat = null, m = null, dari = 0, ke = 0, maju = 1, sorot = "semua", hover = -1, ayun = true, mulaiAyun = performance.now();
  const lembut = p => (p < .5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2);
  const langkahTitik = k => lembut(Math.max(0, Math.min(1, maju * 1.5 - jenis[k * 2 + 1] * .5)));   // tiap titik berangkat sedikit berbeda waktunya
  function titikKe(k) { const p = langkahTitik(k); return [0, 1, 2].map(n => letak[dari][k * 3 + n] + (letak[ke][k * 3 + n] - letak[dari][k * 3 + n]) * p); }

  async function siapkan() {
    const [pr] = await tiga.program(gl, [[`
      in vec3 a, b; in vec2 jenis; in float terpilih; uniform mat4 m; uniform float maju, ukuran, lapis; out vec4 c;
      void main() {
        float p = clamp(maju * 1.5 - jenis.y * .5, 0., 1.); p = p < .5 ? 4. * p * p * p : 1. - pow(-2. * p + 2., 3.) / 2.;
        gl_Position = m * vec4(mix(a, b, p), 1.);
        if (abs(terpilih - lapis) > .5) gl_Position = vec4(2., 2., 2., 1.);
        float w = gl_Position.w, dekat = clamp((5.3 - w) / 2.6, 0., 1.);                     // titik yang jauh lebih redup dan lebih kecil
        vec3 warna = jenis.x > .5 ? mix(vec3(.42, .52, .60), vec3(1.), dekat) : mix(vec3(.12, .29, .47), vec3(.40, .67, .97), dekat);
        c = lapis > .5 ? vec4(warna, .92) : vec4(.16, .30, .42, .30);
        gl_PointSize = ukuran * (lapis > .5 ? 1. : .8) * 4. / w;
      }`, `
      in vec4 c; out vec4 o;
      void main() { float d = length(gl_PointCoord - .5); if (d > .5) discard; float a = c.a * smoothstep(.5, .34, d); o = vec4(c.rgb * a, a); }`]]);
    if (gl.isContextLost()) return;
    const vao = gl.createVertexArray(), penyangga = {};
    gl.bindVertexArray(vao);
    for (const [n, b, isi] of [["a", 3, letak[dari]], ["b", 3, letak[ke]], ["jenis", 2, jenis], ["terpilih", 1, SOROT[sorot].tanda]]) {
      penyangga[n] = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, penyangga[n]); gl.bufferData(gl.ARRAY_BUFFER, isi, gl.DYNAMIC_DRAW);
      gl.enableVertexAttribArray(pr.letak(n)); gl.vertexAttribPointer(pr.letak(n), b, gl.FLOAT, false, 0, 0);
    }
    gl.bindVertexArray(null);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.enable(gl.DEPTH_TEST); gl.clearColor(0, 0, 0, 0);
    alat = { pr, vao, penyangga }; gambar();
  }
  const isiUlang = (n, isi) => { if (!alat) return; gl.bindBuffer(gl.ARRAY_BUFFER, alat.penyangga[n]); gl.bufferData(gl.ARRAY_BUFFER, isi, gl.DYNAMIC_DRAW); };

  // ---------- Kamera ----------
  const AYUNAN = 13, goyangan = t => (ayun && gerak.jalan ? Math.sin((t - mulaiAyun) / 2600) * AYUNAN : 0);
  function pandang(putar) {
    const a = putar * RAD, p = kamera.tunduk * RAD, r = 4.1, mata = [-Math.sin(a) * Math.cos(p) * r, Math.sin(p) * r, Math.cos(a) * Math.cos(p) * r];
    return { mata, m: tiga.kali(tiga.perspektif(32, L / T, .1, 30), tiga.lihat(mata, [0, 0, 0])) };
  }
  // Titik terluar tiap susunan; skala dan letak gambar dihitung darinya, jadi selalu pas di kanvas dari sudut mana pun
  const cincin = (r, y) => Array.from({ length: 12 }, (_, k) => [Math.sin(k / 12 * PUTAR) * r, y, Math.cos(k / 12 * PUTAR) * r]);
  const TEPI = [[-1.05, 1.05].flatMap(x => [-.75, .75].flatMap(y => [-1.05, 1.05].map(z => [x, y, z]))), [...cincin(1.32, -.86), ...cincin(1, .78)], [...cincin(1.32, -.86), ...cincin(1, .78)]];
  function bingkaiPas(n) {
    const t = [-1, 0, 1].flatMap(k => { const { m } = pandang(kamera.putar + (ayun && gerak.jalan ? k * AYUNAN : 0)); return TEPI[n].map(v => tiga.keLayar(m, v, 2, 2)); });
    const xs = t.map(v => v[0] - 1), ys = t.map(v => 1 - v[1]), [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const ruangan = n && L < 700 ? 56 : 0, kiri = L < 700 ? (n ? 20 : 42) : 70, kanan = kiri + ruangan, atas = 34, bawah = n ? 16 : 56;      // piksel untuk tulisan di tepi
    const s = Math.min((2 - 2 * (kiri + kanan) / L) / (x1 - x0), (2 - 2 * (atas + bawah) / T) / (y1 - y0));
    return [s, (kiri - kanan) / L - s * (x0 + x1) / 2, (bawah - atas) / T - s * (y0 + y1) / 2];
  }

  // ---------- Gambar ----------
  function gambar(t = performance.now()) {
    if (!L || !alat || gl.isContextLost()) return;
    const { mata, m: dasar } = pandang(kamera.putar + goyangan(t)), p = lembut(maju), [awal, akhir] = [dari, ke].map(bingkaiPas);
    const [s, tx, ty] = akhir.map((v, n) => awal[n] + (v - awal[n]) * p);
    m = tiga.kali(new Float32Array([s, 0, 0, 0, 0, s, 0, 0, 0, 0, 1, 0, tx, ty, 0, 1]), dasar);
    gl.viewport(0, 0, kanvas.width, kanvas.height); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const { pr, vao } = alat;
    gl.useProgram(pr.p); gl.uniformMatrix4fv(pr.u.m, false, m); gl.uniform1f(pr.u.maju, maju); gl.uniform1f(pr.u.ukuran, (L < 700 ? 1.9 : 2.5) * dpr * (sorot === "tinggi" ? 1.35 : 1));
    gl.bindVertexArray(vao);
    gl.uniform1f(pr.u.lapis, 1); gl.depthMask(true); gl.drawArrays(gl.POINTS, 0, J);
    if (sorot !== "semua") { gl.uniform1f(pr.u.lapis, 0); gl.depthMask(false); gl.drawArrays(gl.POINTS, 0, J); gl.depthMask(true); }
    gl.bindVertexArray(null);
    gambarSumbu(mata);
  }

  // ---------- Sumbu; saat susunan berubah, sumbu lama dan baru saling memudar ----------
  const di = v => tiga.keLayar(m, v, L, T);
  function garis(titik) { g.beginPath(); titik.forEach((v, k) => { const [x, y] = di(v); if (k) g.lineTo(x, y); else g.moveTo(x, y); }); g.stroke(); }
  function tulisDi(teks, x, y, kuat = false) {
    h.font = `${kuat ? 650 : 500} ${L < 700 ? 14 : 15}px "Sofia Sans", sans-serif`; h.lineJoin = "round"; h.lineWidth = 5; h.strokeStyle = WARNA.malam; h.strokeText(teks, x, y);
    h.fillStyle = kuat ? WARNA.tinta : WARNA.tinta2; h.fillText(teks, x, y);
  }
  function tulis(teks, v, geser = [0, 0], kuat = false) { const [x, y] = di(v); tulisDi(teks, x + geser[0], y + geser[1], kuat); }
  const rataTeks = (datar, tegak) => { h.textAlign = datar; h.textBaseline = tegak; };
  const lingkaran = (r, y) => garis(Array.from({ length: 73 }, (_, k) => [Math.sin(k / 72 * PUTAR) * r, y, -Math.cos(k / 72 * PUTAR) * r]));
  const SUMBU = [
    mata => {
      const { x, y, z } = RUANG, [x0, x1, y0, y1, z0, z1] = [x(0), x(20), y(0), y(9), z(4), z(24)];
      // Dinding dan sisi label mengikuti kamera, supaya tidak pernah menutupi titiknya
      const bz = mata[2] > 0 ? z0 : z1, dz = mata[2] > 0 ? z1 : z0, bx = mata[0] > 0 ? x0 : x1, dx = mata[0] > 0 ? x1 : x0;
      g.strokeStyle = WARNA.garis; g.lineWidth = 1;
      for (const v of [0, 5, 10, 15, 20]) garis([[x(v), y0, dz], [x(v), y0, bz], [x(v), y1, bz]]);
      for (const v of [0, 3, 6, 9]) garis([[dx, y(v), bz], [bx, y(v), bz], [bx, y(v), dz]]);
      for (const v of [4, 8, 12, 16, 20, 24]) garis([[dx, y0, z(v)], [bx, y0, z(v)], [bx, y1, z(v)]]);
      g.strokeStyle = WARNA.redup; garis([[x0, y0, dz], [x1, y0, dz]]); garis([[dx, y0, z0], [dx, y0, z1]]); garis([[bx, y0, dz], [bx, y1, dz]]);
      // Tulisan ditaruh menjauhi pusat kotak, dihitung dari letaknya di layar
      const pusat = di([0, y0, 0]), keluar = (v, jauh) => { const [px, py] = di(v), a = Math.atan2(py - pusat[1], px - pusat[0]); return [px + Math.cos(a) * jauh, py + Math.sin(a) * jauh]; };
      rataTeks("center", "middle");
      for (const v of [0, 5, 10, 15, 20]) tulisDi(v, ...keluar([x(v), y0, dz], 16));
      for (const v of [8, 12, 16, 20]) tulisDi(v, ...keluar([dx, y0, z(v)], 16));
      for (const [teks, tengah] of [["Angin (m/s)", [x(10), y0, dz]], ["Periode (detik)", [dx, y0, z(14)]]]) {
        const [px, py] = di(tengah), datar = Math.abs(Math.cos(Math.atan2(py - pusat[1], px - pusat[0])));
        if (datar < .8) tulisDi(teks, ...keluar(tengah, 40), true);                                                    // sumbu di bawah kotak
        else if (L >= 700) tulisDi(teks, ...keluar(tengah, 78), true);                                                 // sumbu di samping kotak
        else tulisDi(teks, px < pusat[0] ? 56 : L - 56, di([dx, y0, dz])[1] + 34, true);                               // di HP tidak muat di samping, jadi di sudut bawah pada sisi sumbunya
      }
      const kiri = di([bx, y0, dz])[0] < pusat[0], d = kiri ? -10 : 10;
      rataTeks(kiri ? "right" : "left", "middle");
      for (const v of [3, 6]) tulis(v, [bx, y(v), dz], [d, 0]);
      tulis("9 m", [bx, y1, dz], [d, 0]);
      rataTeks(kiri ? "left" : "right", "middle"); tulis("Tinggi gelombang", [bx, y1, dz], [L < 700 ? -d * 2 : d * 2, -20], true);
    },
    () => {
      g.strokeStyle = WARNA.garis; g.lineWidth = 1; for (const v of [3, 6, 9]) lingkaran(JARI(v), -.86);
      g.strokeStyle = WARNA.redup; garis([[0, -.86, 0], [0, .9, 0]]);
      rataTeks("center", "middle");
      BULAN.forEach((b, k) => { const s = (k + .5) / 12 * PUTAR; if (L > 700 || k % 3 === 0) tulis(b, [Math.sin(s) * 1.32, -.86, -Math.cos(s) * 1.32], [0, 0], [11, 0, 1].includes(k)); });
      for (let k = 0; k < 5; k++) { const [x, y] = di([0, TINGKAT((k + .5) / 5), 0]); tahunKanan.push([2020 + k, x, y]); }
      for (const v of [3, 6, 9]) tulis(v + " m", [JARI(v) * .5, -.86, JARI(v) * .866]);      // di antara Mei dan Juni, jauh dari nama bulan
    },
    () => {
      g.strokeStyle = WARNA.garis; g.lineWidth = 1; for (const v of [3, 6, 9]) lingkaran(JARI(v), -.86);
      for (let k = 0; k < 8; k++) { const s = k / 8 * PUTAR; garis([[0, -.86, 0], [Math.sin(s) * JARI(9), -.86, -Math.cos(s) * JARI(9)]]); }
      g.strokeStyle = WARNA.redup; garis([[0, -.86, 0], [0, .9, 0]]);
      rataTeks("center", "middle");
      ["U", "TL", "T", "TG", "S", "BD", "B", "BL"].forEach((huruf, k) => { const s = k / 8 * PUTAR; tulis(huruf,[Math.sin(s) * 1.32, -.86, -Math.cos(s) * 1.32], [0, 0], k % 2 === 0); });
      for (const k of [0, 3, 6, 9, 11]) { const [x, y] = di([0, TINGKAT((k + .5) / 12), 0]); tahunKanan.push([BULAN[k], x, y]); }
      for (const v of [3, 6, 9]) tulis(v + " m", [Math.sin(.39) * JARI(v), -.86, Math.cos(.39) * JARI(v)]);
    },
  ];
  let tahunKanan = [];                                                   // label tingkat (tahun atau bulan) di tepi kanan, sejajar dengan sumbu tegak
  function gambarSumbu(mata) {
    g.clearRect(0, 0, L, T); h.clearRect(0, 0, L, T); tahunKanan = [];
    const p = lembut(maju);
    for (const [n, a] of dari === ke ? [[ke, 1]] : [[dari, 1 - p], [ke, p]]) {
      if (a < .02) continue;
      const awal = tahunKanan.length; g.globalAlpha = h.globalAlpha = a; SUMBU[n](mata);
      const tepi = L < 700 ? L - 40 : Math.min(L - 60, L / 2 + T * .8); rataTeks("left", "middle");
      for (const [teks, , y] of tahunKanan.slice(awal)) { tulisDi(teks, tepi, y); g.strokeStyle = WARNA.redup; g.beginPath(); g.moveTo(tepi - (L < 700 ? 14 : 34), y); g.lineTo(tepi - 6, y); g.stroke(); }
    }
    g.globalAlpha = h.globalAlpha = 1;
    // Jam yang sedang dilihat (kuning) dan titik di bawah kursor (lingkaran putih)
    const jam = keBaris[pilih.i];
    if (jam >= 0) { const [x, y] = di(titikKe(jam)); h.fillStyle = WARNA.buoy; h.strokeStyle = WARNA.malam; h.lineWidth = 2; h.beginPath(); h.arc(x, y, 7, 0, 7); h.fill(); h.stroke(); }
    if (hover >= 0) { const [x, y] = di(titikKe(hover)); h.strokeStyle = "#fff"; h.lineWidth = 2.5; h.beginPath(); h.arc(x, y, 8, 0, 7); h.stroke(); }
  }

  // ---------- Gerak: menyusun ulang dan ayunan pelan supaya kedalamannya terasa ----------
  let bingkai = 0, terlihat = false, pasti = 0;
  function putaran(t) {
    bingkai = 0; if (!terlihat) return;
    if (maju < 1) maju = Math.min(1, (t - mulaiSusun) / 1500);
    gambar(t);
    if (gerak.jalan && (ayun || maju < 1)) bingkai = requestAnimationFrame(putaran);
  }
  const segarkan = () => { if (!bingkai) bingkai = requestAnimationFrame(putaran); };
  let mulaiSusun = 0, tujuanKamera = null;
  function susun(n) {
    if (n === ke) return;
    dari = maju < .5 ? dari : ke; ke = n; hover = -1; petik.tutup();
    if (alat) { isiUlang("a", letak[dari]); isiUlang("b", letak[ke]); }
    const awal = { ...kamera }, akhir = SUDUT_AWAL[n]; ayun = true; mulaiAyun = performance.now(); tujuanKamera = n;
    clearTimeout(pasti);
    if (!gerak.jalan) { maju = 1; Object.assign(kamera, akhir); gambar(); }
    else {
      maju = 0; mulaiSusun = performance.now();
      const ikut = () => { if (tujuanKamera !== n) return; const p = lembut(maju); for (const k of ["putar", "tunduk"]) kamera[k] = awal[k] + (akhir[k] - awal[k]) * p; if (maju < 1) requestAnimationFrame(ikut); };
      ikut(); segarkan();
      pasti = setTimeout(() => { maju = 1; if (tujuanKamera === n) Object.assign(kamera, akhir); gambar(); }, 1800);      // tetap selesai walau browser menahan animasi
    }
    el("ruang-susun").querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", +b.dataset.ruang === n)); jelaskan();
  }
  const jelaskan = () => { el("ruang-arti").textContent = ARTI[sorot]; el("ruang-cara").textContent = CARA[ke]; };

  // ---------- Membaca satu titik ----------
  function terdekat(e) {
    if (!m || maju < 1) return -1;
    const r = wadah.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, P = letak[ke], pakai = SOROT[sorot].tanda;
    let a = -1, terbaik = Infinity; const batas = e.pointerType === "touch" ? 22 : 12;
    for (let k = 0; k < J; k++) {
      if (!pakai[k]) continue;
      const px = P[k * 3], py = P[k * 3 + 1], pz = P[k * 3 + 2], w = m[3] * px + m[7] * py + m[11] * pz + m[15];
      const dx = ((m[0] * px + m[4] * py + m[8] * pz + m[12]) / w + 1) / 2 * L - x; if (dx > batas || dx < -batas) continue;
      const dy = (1 - (m[1] * px + m[5] * py + m[9] * pz + m[13]) / w) / 2 * T - y, j = dx * dx + dy * dy;
      if (j < batas * batas) { const nilai = j + w * 30; if (nilai < terbaik) { terbaik = nilai; a = k; } }       // dekat kursor, dan lebih depan bila berdempetan
    }
    return a;
  }
  function arahkan(e) {
    const k = terdekat(e); if (k !== hover) { hover = k; if (!bingkai) gambar(); }
    if (k < 0) return petik.tutup();
    const i = baris[k];
    petik.tampil(e, [`${tanggal(waktu[i], true)}, ${pukul(waktu[i])}`, `Gelombang ${angka(wvht[i], 2)} m dari ${namaArah(mwd[i])}`, `Angin ${angka(wspd[i], 1)} m/s`, `Periode ${angka(dpd[i], 1)} detik${dpd[i] >= 12 ? ", swell" : ""}`]);
  }

  // ---------- Kendali ----------
  function ukur() {
    dpr = Math.min(devicePixelRatio || 1, 2); L = wadah.clientWidth; T = wadah.clientHeight;
    for (const k of [kanvas, g.canvas, h.canvas]) { k.width = L * dpr; k.height = T * dpr; }
    for (const c of [g, h]) c.setTransform(dpr, 0, 0, dpr, 0, 0);
    gambar();
  }
  jelaskan();
  if (!gl) {                                                             // tanpa WebGL: bagian ini tetap berisi temuan dalam kalimat
    wadah.hidden = true; document.querySelectorAll("#awan .kendali").forEach(k => { k.hidden = true; });
    el("ruang-cara").textContent = "Browser ini tidak mendukung WebGL, jadi awan titiknya tidak bisa ditampilkan. Angka di atas tetap dihitung dari seluruh data."; return;
  }
  Object.assign(kamera, SUDUT_AWAL[0]); ukur(); siapkan();
  tiga.kendali(wadah, {
    putar(dx, dy) { kamera.putar += goyangan(performance.now()) + dx; ayun = false; tujuanKamera = null; kamera.tunduk = Math.max(-10, Math.min(88, kamera.tunduk + dy)); hover = -1; gambar(); },
    arahkan, pergi() { petik.tutup(); if (hover >= 0) { hover = -1; gambar(); } },
    pilih(e) { if (e.pointerType === "touch") return arahkan(e); const k = terdekat(e); if (k >= 0) { petik.tutup(); hover = -1; pilih.ubah(baris[k]); keLaut(); } },
  });
  el("ruang-susun").addEventListener("click", e => { if (e.target.dataset.ruang) susun(+e.target.dataset.ruang); });
  el("ruang-sorot").addEventListener("click", e => {
    const s = e.target.dataset.sorot; if (!s) return;
    sorot = s; hover = -1; isiUlang("terpilih", SOROT[s].tanda); gambar(); jelaskan();
    e.currentTarget.querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", b.dataset.sorot === s));
  });
  new IntersectionObserver(([e]) => { terlihat = e.isIntersecting; if (terlihat) segarkan(); }).observe(wadah);
  gerak.saatBerubah(() => { if (gerak.jalan) { ayun = true; mulaiAyun = performance.now(); } segarkan(); });
  pilih.saatBerubah(() => { if (terlihat && !bingkai) gambar(); });
  kanvas.addEventListener("webglcontextlost", e => { e.preventDefault(); alat = null; });
  kanvas.addEventListener("webglcontextrestored", siapkan);
  let tunda = 0; addEventListener("resize", () => { clearTimeout(tunda); tunda = setTimeout(ukur, 120); });
  document.fonts?.ready.then(() => gambar());
})();
