// Laut 3D di pembuka: tinggi, periode, dan arah gelombang serta angin dari jam yang dipilih.
// Sumbu x ke timur, z ke selatan, y ke atas dalam meter. Jarak mendatar dipadatkan menjadi seperenamnya.
// Berkas ini dijalankan dua kali: di halaman, dan di dalam pekerja (web worker) yang menggambar lautnya di jalur terpisah,
// jadi halaman tetap lancar digulir. Browser yang belum bisa begitu menggambarnya di halaman seperti biasa.
"use strict";

const DI_PEKERJA = typeof document === "undefined";
if (DI_PEKERJA) importScripts("dasar.js", "tiga.js");

// Nilai yang digambar bergerak halus menuju data jam terpilih. lewat = detik sejak gambar sebelumnya
function dekatkan(kini, tuju, lewat) {
  const k = 1 - Math.exp(-lewat * 6);                                    // memakai waktu nyata, jadi tetap cepat di perangkat lambat
  for (const n of ["tinggi", "periode", "angin"]) kini[n] += (tuju[n] - kini[n]) * k;
  for (const n of ["dariOmbak", "dariAngin"]) kini[n] = (kini[n] + (((tuju[n] - kini[n] + 540) % 360) - 180) * k + 360) % 360;      // putaran terpendek
}

// Mengembalikan fungsi untuk memberi perintah kepada laut, misalnya kirim("putar", 5, 0). kabar("rusak") dipanggil bila WebGL 2
// tidak tersedia atau kartu grafisnya terputus; laut.js lalu memakai tampilan dari samping sampai ada kabar("pulih")
function buatLaut3D(kanvas, tanda, kabar) {
  let tujuan = null; const antre = [];
  const sambungkan = f => { tujuan = f; antre.splice(0).forEach(f); };
  function diHalaman() {
    const mesin = mesinLaut(kanvas, tanda, kabar);
    sambungkan(([nama, ...isi]) => mesin?.[nama](...isi)); if (!mesin) kabar("rusak");
  }
  if (typeof Worker === "undefined" || !kanvas.transferControlToOffscreen) setTimeout(diHalaman);
  else {
    const pekerja = new Worker("laut3d.js");
    pekerja.onmessage = ({ data }) => {
      if (data === "tidak bisa") { pekerja.terminate(); diHalaman(); } else if (data !== "bisa") kabar(data);
      else { const k = [kanvas, tanda].map(x => x.transferControlToOffscreen()); pekerja.postMessage(["mulai", ...k], k); sambungkan(perintah => pekerja.postMessage(perintah)); }
    };
    pekerja.onerror = () => { pekerja.terminate(); if (tujuan) kabar("rusak"); else diHalaman(); };
  }
  return (...perintah) => { if (tujuan) tujuan(perintah); else antre.push(perintah); };
}

// Huruf untuk tulisan di kanvas. Pekerja tidak memakai style.css, jadi hurufnya dimuat sendiri
const hurufLaut = () => (DI_PEKERJA
  ? Promise.all([["Sofia Sans", "sofia-sans"], ["Sofia Sans Extra Condensed", "sofia-sans-extra-condensed"]].map(([nama, f]) => new FontFace(nama, `url(fonts/${f}-latin-wght-normal.woff2)`, { weight: "1 1000" }).load().then(h => fonts.add(h))))
  : Promise.resolve(document.fonts?.load('800 215px "Sofia Sans Extra Condensed"', "51101"))).catch(() => {});

function mesinLaut(kanvas, tanda, kabar) {
  const gl = kanvas.getContext("webgl2", { alpha: false, antialias: true });
  if (!gl) return null;
  const g = tanda.getContext("2d"), PADAT = 1 / 6, LUAS = 260, SUDUT = 36, RAD = Math.PI / 180;
  const huruf = hurufLaut();
  let L = 0, T = 0, dpr = 1, alat = null;

  // ---------- Permukaan air: rumus yang sama dihitung di kartu grafis (untuk gambar) dan di sini (untuk letak buoy) ----------
  // Tepat di buoy, gelombang utamanya setinggi data. Menjauh ke samping, puncaknya bergelombang supaya tidak seperti seng.
  const RIAK = [[0, 15, 1], [.5, 10.5, .7], [-.42, 8, .5]];               // selisih arah dari angin (radian), panjang (m), bobot
  function keadaan(k, fase) {
    const d = k.dariOmbak * RAD, a = k.dariAngin * RAD;                  // "dari" = arah datang; geraknya berlawanan
    return { arah: [-Math.sin(d), Math.cos(d)], angin: [-Math.sin(a), Math.cos(a)], sudutAngin: Math.atan2(Math.cos(a), -Math.sin(a)), tinggi: k.tinggi, laju: k.angin, gel: 2 * Math.PI / Math.max(8, 1.56 * k.periode ** 2 * PADAT), fase };
  }
  function tinggiAir(s, x, z) {
    const maju = x * s.arah[0] + z * s.arah[1], sisi = -x * s.arah[1] + z * s.arah[0];
    let h = s.tinggi / 2 * (.72 + .28 * Math.cos(sisi * s.gel * .55)) * Math.sin(s.gel * maju - s.fase + Math.PI + .5 * Math.sin(sisi * s.gel * .4));
    RIAK.forEach(([b, p, w], n) => { const q = s.sudutAngin + b, gel = 2 * Math.PI / p; h += s.laju * .016 * w * Math.sin(gel * (x * Math.cos(q) + z * Math.sin(q)) - s.fase * (2.1 + n * .6)); });
    return h;
  }
  const RUMUS = `
    uniform vec2 arah; uniform float tinggi, laju, gel, fase, sudutAngin;
    float utama(vec2 p) { float maju = dot(p, arah), sisi = dot(p, vec2(-arah.y, arah.x)); return tinggi * .5 * (.72 + .28 * cos(sisi * gel * .55)) * sin(gel * maju - fase + 3.14159265 + .5 * sin(sisi * gel * .4)); }
    float riak(vec2 p) { float h = 0.; ${RIAK.map(([b, p, w], n) => `h += ${w.toFixed(2)} * sin(${(2 * Math.PI / p).toFixed(5)} * dot(p, vec2(cos(sudutAngin + ${b.toFixed(2)}), sin(sudutAngin + ${b.toFixed(2)}))) - fase * ${(2.1 + n * .6).toFixed(2)});`).join(" ")} return h * laju * .016; }`;

  let diminta = null;                                                    // lebar layar (sempit atau tidak) yang bidang airnya sedang atau sudah disiapkan
  async function siapkan(sempit) {
    const [laut, benda, garis] = await tiga.program(gl, [[`${RUMUS}
      in vec2 p; uniform mat4 m; out vec2 letak; out float h, bukit; out vec3 normal;
      float air(vec2 q) { return utama(q) + riak(q); }
      void main() {
        letak = p; bukit = utama(p); h = bukit + riak(p);
        normal = vec3(air(p - vec2(.4, 0.)) - air(p + vec2(.4, 0.)), .8, air(p - vec2(0., .4)) - air(p + vec2(0., .4)));
        gl_Position = m * vec4(p.x, h, p.y, 1.);
      }`, `
      uniform vec2 arah; uniform float tinggi, dpr; uniform vec3 mata, malam;
      in vec2 letak; in float h, bukit; in vec3 normal; out vec4 o;
      // Garis berjarak sama di permukaan; memudar menjadi warna rata bila sudah terlalu rapat di layar
      float garis(float v, float jarak, float tebal) {
        float px = fwidth(v), d = abs(fract(v / jarak + .5) - .5) * jarak / px, rapat = jarak / px;
        return mix(tebal / max(rapat, tebal), 1. - smoothstep(tebal * .5 - .5, tebal * .5 + .7, d), smoothstep(3., 7., rapat));
      }
      void main() {
        float maju = dot(letak, arah), sisi = dot(letak, vec2(-arah.y, arah.x));
        float t = clamp(h / max(tinggi, 1.2) + .5, 0., 1.);
        vec3 cahaya = t < .5 ? mix(vec3(.184, .424, .682), vec3(.49, .722, .957), t * 2.) : mix(vec3(.49, .722, .957), vec3(.949, .976, 1.), t * 2. - 1.);
        // Lereng yang menghadap cahaya di langit barat daya lebih terang, supaya bentuknya terbaca dari sudut mana pun
        float sinar = clamp(dot(normalize(normal), normalize(vec3(-.55, .5, .45))), 0., 1.);
        vec3 badan = mix(malam, vec3(.05, .235, .43), clamp(t * t * .75 + (sinar - .45) * .5, 0., 1.));
        float a = max(garis(sisi, 1.2, 1.15 * dpr) * .95, garis(maju, 4.8, dpr) * .25);
        vec3 c = mix(badan, cahaya, a * (.28 + .72 * t));
        if (tinggi >= 4. && bukit > tinggi * .27) {                        // titik putih: gelombang 4 m atau lebih, sama seperti di visual lain
          vec2 sel = vec2(1.2, .9), q = (fract(vec2(sisi, maju) / sel + .5) - .5) * sel, px = vec2(fwidth(sisi), fwidth(maju));
          float r = 1.9 * dpr, rapat = min(sel.x / px.x, sel.y / px.y);
          c = mix(c, vec3(1.), (1. - smoothstep(r - .6, r + .6, length(q / px))) * smoothstep(4., 9., rapat / dpr));
        }
        float d = distance(letak, mata.xz);
        o = vec4(mix(malam, c, exp(-d * d / 13000.)), 1.);
      }`], [`
      in vec3 p, n, warna; in vec2 uv; uniform mat4 m, model; out vec3 c; out vec2 w; out float s;
      void main() { vec3 nn = mat3(model) * n; s = .76 + .24 * max(0., dot(normalize(nn), normalize(vec3(-.35, .8, .5)))); c = warna; w = uv; gl_Position = m * model * vec4(p, 1.); }`, `
      in vec3 c; in vec2 w; in float s; uniform sampler2D nomor; out vec4 o;
      void main() { o = vec4((w.x < -.5 ? c : texture(nomor, w).rgb) * s, 1.); }`], tiga.GARIS]);
    await huruf;
    if (diminta !== sempit || gl.isContextLost()) return;                // keadaannya berubah selama menunggu

    // Bidang air: makin rapat di dekat buoy
    const n = sempit ? 150 : 230, titik = new Float32Array((n + 1) ** 2 * 2), urut = new Uint32Array(n * n * 6), jarak = Float32Array.from({ length: n + 1 }, (_, k) => { const u = k / n * 2 - 1; return Math.sign(u) * Math.abs(u) ** 1.7 * LUAS; });
    for (let j = 0, k = 0; j <= n; j++) for (let i = 0; i <= n; i++) { titik[k++] = jarak[i]; titik[k++] = jarak[j]; }
    for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + n + 1; urut[k++] = a; urut[k++] = b; urut[k++] = a + 1; urut[k++] = a + 1; urut[k++] = b; urut[k++] = b + 1; }
    const vaoLaut = gl.createVertexArray(); gl.bindVertexArray(vaoLaut);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, titik, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(laut.letak("p")); gl.vertexAttribPointer(laut.letak("p"), 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, urut, gl.STATIC_DRAW);

    // Lambung buoy berdiameter 3 m dan kepala orang; kerangka tiang digambar sebagai garis
    const isi = [], kuning = tiga.warna(WARNA.buoy), putih = tiga.warna(WARNA.tinta);
    const sudut = (p, nrm, warna, uv = [-1, -1]) => isi.push(...p, ...nrm, ...warna, ...uv);
    for (let k = 0; k < 36; k++) {
      const [a, b] = [k, k + 1].map(v => v / 36 * 2 * Math.PI), cincin = (s, r, y) => [Math.cos(s) * r, y, Math.sin(s) * r], nrm = s => [Math.cos(s), -.3, Math.sin(s)], u = s => 1 - s / (2 * Math.PI) * 3;
      for (const [s, r, y, v] of [[a, 1.5, .45, 0], [b, 1.5, .45, 0], [a, 1.15, -.5, 1], [b, 1.5, .45, 0], [b, 1.15, -.5, 1], [a, 1.15, -.5, 1]]) sudut(cincin(s, r, y), nrm(s), kuning, [u(s), v]);
      for (const p of [[0, .45, 0], cincin(a, 1.5, .45), cincin(b, 1.5, .45)]) sudut(p, [0, 1, 0], kuning);
    }
    const jumlahBuoy = isi.length / 11, bola = (i, j) => { const a = i / 10 * 2 * Math.PI, b = j / 6 * Math.PI; return [Math.sin(b) * Math.cos(a), Math.cos(b), Math.sin(b) * Math.sin(a)]; };
    for (let j = 0; j < 6; j++) for (let i = 0; i < 10; i++) for (const [p, q] of [[i, j], [i + 1, j], [i, j + 1], [i + 1, j], [i + 1, j + 1], [i, j + 1]]) { const v = bola(p, q); sudut([v[0] * .16 + 1, v[1] * .16 + 2.03, v[2] * .16], v, putih); }
    const jumlahOrang = isi.length / 11 - jumlahBuoy;
    const vaoBenda = gl.createVertexArray(); gl.bindVertexArray(vaoBenda);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(isi), gl.STATIC_DRAW);
    [["p", 3, 0], ["n", 3, 12], ["warna", 3, 24], ["uv", 2, 36]].forEach(([nama, b, o]) => { const l = benda.letak(nama); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, b, gl.FLOAT, false, 44, o); });
    gl.bindVertexArray(null);

    const k = DI_PEKERJA ? new OffscreenCanvas(1024, 256) : Object.assign(document.createElement("canvas"), { width: 1024, height: 256 }), c = k.getContext("2d"), nomor = gl.createTexture();
    c.fillStyle = WARNA.buoy; c.fillRect(0, 0, 1024, 256); c.fillStyle = WARNA.malam; c.textAlign = "center"; c.textBaseline = "middle"; c.font = '800 215px "Sofia Sans Extra Condensed", sans-serif'; c.fillText("51101", 512, 136);
    gl.bindTexture(gl.TEXTURE_2D, nomor); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, k); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    alat = { laut, benda, vaoLaut, vaoBenda, jumlahLaut: urut.length, jumlahBuoy, jumlahOrang, garis: tiga.garis(gl, garis), nomor };
    gl.enable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.clearColor(...tiga.warna(WARNA.malam), 1);
    gambar(); nyalakan(); kabar("siap");
  }

  // ---------- Angin: garis yang bergerak searah angin, panjang dan lajunya sebanding dengan kecepatannya ----------
  const KOTAK = 70, ANGIN_RGB = [[224, 115, 58], [244, 150, 100], [255, 206, 176]].map(w => w.map(v => v / 255));
  let hembusan = [];
  function ruasAngin(s, dt, ruas) {
    const [ax, az] = s.angin, panjang = s.laju * .55, kuat = Math.min(1, s.laju / 18);
    hembusan.forEach((h, k) => {
      h.x += ax * s.laju * 1.3 * h.s * dt; h.z += az * s.laju * 1.3 * h.s * dt;
      for (const n of ["x", "z"]) { if (h[n] > KOTAK) h[n] -= 2 * KOTAK; if (h[n] < -KOTAK) h[n] += 2 * KOTAK; }
      const tepi = Math.max(0, 1 - Math.max(Math.abs(h.x), Math.abs(h.z)) / KOTAK), p = Math.min(1, tepi * 4) * [.5, .65, .8][k % 3] * (.5 + .5 * kuat), l = panjang * h.s, w = ANGIN_RGB[k % 3];
      if (p < .02 || l < .05) return;
      const y = Math.max(h.y, tinggiAir(s, h.x, h.z) + 1.3), y2 = y + Math.sin(h.x / 9 + k) * .25;
      ruas.push(h.x, y, h.z, h.x - ax * l, y2, h.z - az * l, ...w, p, 0, 1.1 + (k % 3) * .35);
    });
  }

  // ---------- Kamera ----------
  const kamera = { putar: 0, tunduk: 10, naik: false }, jepit = (v, a, b) => Math.max(a, Math.min(b, v));
  function matriks(s, air) {
    const a = kamera.putar * RAD, rasio = L / T;
    if (kamera.naik) {                                                   // mata orang di tepi buoy, menghadap ke luar, ikut naik turun
      const d = [Math.sin(a), -Math.cos(a)], mata = [d[0] * .9, air + 2.1, d[1] * .9], t = (6 - kamera.tunduk) * RAD;
      return { mata, m: tiga.kali(tiga.perspektif(58, rasio, .3, 900), tiga.lihat(mata, [mata[0] + d[0], mata[1] + Math.tan(t), mata[2] + d[1]])) };
    }
    const r = L < 700 ? 38 : 33, p = kamera.tunduk * RAD, pusat = [0, 2.6, 0], mata = [-Math.sin(a) * Math.cos(p) * r, 2.6 + Math.sin(p) * r, Math.cos(a) * Math.cos(p) * r];
    mata[1] = Math.max(mata[1], s.tinggi / 2 + 3.2);                     // kamera selalu di atas puncak gelombang
    return { mata, m: tiga.kali(tiga.perspektif(SUDUT, rasio, .5, 900), tiga.lihat(mata, pusat)) };
  }

  function gambar(dt = 0) {
    if (!L || !alat || gl.isContextLost()) return;
    const s = keadaan(kini, fase), air = tinggiAir(s, 0, 0), { m, mata } = matriks(s, air), { laut, benda } = alat;
    gl.viewport(0, 0, kanvas.width, kanvas.height); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(laut.p); gl.uniformMatrix4fv(laut.u.m, false, m);
    gl.uniform2fv(laut.u.arah, s.arah); gl.uniform3fv(laut.u.mata, mata); gl.uniform3fv(laut.u.malam, tiga.warna(WARNA.malam));
    for (const [n, v] of Object.entries({ tinggi: s.tinggi, laju: s.laju, gel: s.gel, fase: s.fase, sudutAngin: s.sudutAngin, dpr })) gl.uniform1f(laut.u[n], v);
    gl.bindVertexArray(alat.vaoLaut); gl.drawElements(gl.TRIANGLES, alat.jumlahLaut, gl.UNSIGNED_INT, 0);

    // Buoy ikut miring mengikuti lereng air, tetapi hanya 35% karena lambungnya berat di bawah
    const e = 1.5, mx = (tinggiAir(s, e, 0) - tinggiAir(s, -e, 0)) / (2 * e) * .35, mz = (tinggiAir(s, 0, e) - tinggiAir(s, 0, -e)) / (2 * e) * .35, q = Math.hypot(1, mx, mz), y = [-mx / q, 1 / q, -mz / q];
    // Salah satu nomor di lambung selalu menghadap kamera; orang berdiri di sisi kanannya
    const hadap = Math.atan2(mata[2], mata[0]) - Math.PI / 3, cx = Math.cos(hadap), sx = Math.sin(hadap), pq = cx * y[0] + sx * y[2], xv = [cx - pq * y[0], -pq * y[1], sx - pq * y[2]], xp = Math.hypot(...xv), x = xv.map(v => v / xp);
    const z = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]], apung = air + .3, model = new Float32Array([...x, 0, ...y, 0, ...z, 0, 0, apung, 0, 1]);
    const B = (a, b, c) => [0, 1, 2].map(n => x[n] * a + y[n] * b + z[n] * c + (n === 1 ? apung : 0)), ruas = [];
    gl.useProgram(benda.p); gl.uniformMatrix4fv(benda.u.m, false, m); gl.uniformMatrix4fv(benda.u.model, false, model); gl.bindTexture(gl.TEXTURE_2D, alat.nomor);
    gl.bindVertexArray(alat.vaoBenda); gl.drawArrays(gl.TRIANGLES, 0, alat.jumlahBuoy + (kamera.naik ? 0 : alat.jumlahOrang)); gl.bindVertexArray(null);
    const jauh = Math.hypot(mata[0], mata[1] - air, mata[2]), skala = T / 2 / Math.tan(SUDUT / 2 * RAD) / jauh, putih = tiga.warna(WARNA.tinta);
    if (!kamera.naik) {
      const batang = (a, b, tebal, w = putih) => ruas.push(...B(...a), ...B(...b), ...w, 1, 1, Math.max(1.3, tebal * skala));
      const puncak = [0, 3.8, 0], kaki = [0, 1, 2].map(n => { const t = n / 3 * 2 * Math.PI + .5; return [Math.cos(t) * .6, .45, Math.sin(t) * .6]; }), tengah = kaki.map(v => v.map((w, n) => w + (puncak[n] - w) * .4));
      kaki.forEach((v, n) => { batang(v, puncak, .07); batang(tengah[n], tengah[(n + 1) % 3], .05); });
      batang([1, 1.75, 0], [1, 1.2, 0], .32); batang([1, 1.25, .08], [1, .45, .1], .13); batang([1, 1.25, -.08], [1, .45, -.1], .13);
      // Panji searah angin: mendatar saat kencang, terkulai saat tenang
      const kuat = Math.min(1, s.laju / 12), turun = (1 - kuat) * 1.2 + (jalan ? Math.sin(fase * 5) * .05 * s.laju / 8 : 0), [px, py, pz] = B(0, 3.8, 0), jingga = tiga.warna(WARNA.angin);
      for (let n = 0; n < 7; n++) { const f = n / 7, g2 = (n + 1) / 7, t = (v) => [px + s.angin[0] * Math.cos(turun) * 1.6 * v, py - .28 - Math.sin(turun) * 1.6 * v, pz + s.angin[1] * Math.cos(turun) * 1.6 * v]; ruas.push(...t(f), ...t(g2), ...jingga, 1, 1, Math.max(1.5, .58 * (1 - (f + g2) / 2) * skala)); }
    }
    ruasAngin(s, dt, ruas);
    alat.garis(m, L, T, ruas);
    gambarTanda(s, m, mata, air);
  }

  // ---------- Meteran dan huruf mata angin ----------
  function gambarTanda(s, m, mata, air) {
    g.clearRect(0, 0, L, T); g.lineJoin = "round"; g.textBaseline = "middle";
    const tulis = (teks, x, y) => { g.strokeText(teks, x, y); g.fillText(teks, x, y); };
    g.font = '700 16px "Sofia Sans", sans-serif'; g.textAlign = "center"; g.strokeStyle = WARNA.malam; g.lineWidth = 4; g.fillStyle = WARNA.tinta2;
    // Huruf melayang di atas cakrawala; saat kamera menunduk, hurufnya turun ke air di sekeliling buoy
    const f = kamera.naik ? 0 : Math.max(0, Math.min(1, (kamera.tunduk - 13) / 12)), jarakHuruf = 150 - 124 * f, atasHuruf = (kamera.naik ? mata[1] + 16 : L < 700 ? 10 : 15) * (1 - f) + (s.tinggi / 2 + 1) * f;
    for (const [h, d] of [["U", 0], ["T", 90], ["S", 180], ["B", 270]]) {
      const [x, y, w] = tiga.keLayar(m, [Math.sin(d * RAD) * jarakHuruf, atasHuruf, -Math.cos(d * RAD) * jarakHuruf], L, T);
      if (w > 1 && x > 12 && x < L - 12 && y > 10 && y < T - 10) tulis(h, x, y);
    }
    if (!kamera.naik && tuju.ada) {                                      // angka 0 = lembah gelombang, jadi puncaknya terbaca sebagai tinggi gelombang
      const a = kamera.putar * RAD, geser = L < 700 ? 6 : 7.5, kiri = [-Math.cos(a) * geser, -Math.sin(a) * geser], nol = -s.tinggi / 2, di = v => tiga.keLayar(m, [kiri[0], nol + v, kiri[1]], L, T);
      g.strokeStyle = g.fillStyle = WARNA.tinta; g.lineWidth = 1.5; g.beginPath();
      const [x0, y0] = di(0), [x9, y9] = di(9); g.moveTo(x0, y0); g.lineTo(x9, y9);
      for (let v = 0; v <= 9; v++) { const [x, y] = di(v); g.moveTo(x, y); g.lineTo(x - 9, y); }
      g.stroke();
      g.font = '700 16px "Sofia Sans Extra Condensed", sans-serif'; g.textAlign = "right"; g.strokeStyle = WARNA.malam; g.lineWidth = 4;
      const lompat = Math.abs(y9 - y0) / 9 < 15 ? 3 : 1;
      for (let v = lompat; v <= 9; v += lompat) { const [x, y] = di(v); tulis(v === 9 ? "9 m" : String(v), x - 13, y); }
      const [x, y] = di(s.tinggi); g.fillStyle = WARNA.buoy; g.fillRect(x - 14, y - 1.5, 28, 3);
    }
    if (!tuju.ada) { g.fillStyle = WARNA.tinta; g.textAlign = "center"; g.font = '600 18px "Sofia Sans", sans-serif'; g.strokeStyle = WARNA.malam; tulis("Data gelombang pada jam ini hilang", L / 2, 40); }
  }

  // ---------- Gerakan ----------
  // "dari" = arah datang dalam derajat dari utara
  const kini = { tinggi: 0, periode: 10, angin: 0, dariOmbak: 0, dariAngin: 0 }, tuju = { ...kini, ada: true };
  let fase = Math.PI / 2, jalan = true, terlihat = true, bingkai = 0, sebelum = 0, cadangan = 0;
  const bergerak = () => jalan && terlihat && alat;
  function putaran(t) {
    bingkai = 0; if (!bergerak()) return;
    const lewat = Math.max(0, (t - sebelum) / 1000), dt = Math.min(.05, lewat); sebelum = t;
    dekatkan(kini, tuju, lewat); fase += dt * 2 * Math.PI / kini.periode;      // gerak sesuai periode aslinya
    gambar(dt); bingkai = requestAnimationFrame(putaran);
  }
  function nyalakan() { if (!bingkai && bergerak()) { sebelum = performance.now(); bingkai = requestAnimationFrame(putaran); } }
  // Pastikan gambar berakhir tepat di nilai datanya, juga saat browser menahan animasi
  function tepatkan() { for (const n of Object.keys(kini)) kini[n] = tuju[n]; gambar(); }
  const seadanya = () => { if (!bingkai) gambar(); };                    // saat bergerak, bingkai berikutnya sudah membawa perubahannya

  kanvas.addEventListener("webglcontextlost", e => { e.preventDefault(); alat = diminta = null; kabar("rusak"); });
  kanvas.addEventListener("webglcontextrestored", () => kabar("pulih"));

  // ---------- Perintah dari halaman ----------
  return {
    ukuran(lebar, tinggi, rasio) {
      L = lebar; T = tinggi; dpr = rasio;
      for (const k of [kanvas, tanda]) { k.width = L * dpr; k.height = T * dpr; }
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (L && diminta !== L < 700) { diminta = L < 700; siapkan(diminta).catch(e => { console.error(e); kabar("rusak"); }); }
      const banyak = L < 700 ? 90 : 190;                                 // dibuat ulang hanya bila jumlahnya berubah, supaya angin tidak melompat saat layar berubah ukuran
      if (hembusan.length !== banyak) hembusan = Array.from({ length: banyak }, () => ({ x: (Math.random() * 2 - 1) * KOTAK, z: (Math.random() * 2 - 1) * KOTAK, y: 1.5 + Math.random() * 13, s: .6 + Math.random() * .8 }));
      gambar();
    },
    data(nilai, langsung) {
      Object.assign(tuju, nilai); clearTimeout(cadangan);
      if (!jalan) fase = Math.PI / 2;
      if (langsung || !jalan) tepatkan(); else cadangan = setTimeout(tepatkan, 900);
    },
    gerak(ya) { jalan = ya; if (jalan) nyalakan(); else tepatkan(); },
    terlihat(ya) { terlihat = ya; nyalakan(); },
    pandang(naik) {                                                      // saat naik ke buoy, pandangan dimulai ke arah datangnya gelombang
      kamera.naik = naik; Object.assign(kamera, naik ? { putar: kini.dariOmbak, tunduk: 4 } : { putar: 0, tunduk: 10 }); seadanya();
    },
    putar(dx, dy) {
      kamera.putar += kamera.naik ? -dx * .6 : dx; kamera.tunduk = kamera.naik ? jepit(kamera.tunduk - dy * .6, -25, 35) : jepit(kamera.tunduk + dy, 3, 75); seadanya();
    },
  };
}

if (DI_PEKERJA) {
  let mesin = null;
  onmessage = ({ data: [nama, ...isi] }) => {
    if (nama !== "mulai") return mesin?.[nama](...isi);
    mesin = mesinLaut(...isi, k => postMessage(k)); if (!mesin) postMessage("rusak");
  };
  postMessage(typeof WebGL2RenderingContext === "undefined" || typeof requestAnimationFrame === "undefined" ? "tidak bisa" : "bisa");
}
