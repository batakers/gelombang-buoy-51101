// Bantuan 3D yang dipakai laut di pembuka (laut3d.js) dan awan data (awan.js). WebGL 2 langsung, tanpa pustaka.
"use strict";

const tiga = {
  // ---------- Matriks 4x4, disusun per kolom seperti yang diminta WebGL ----------
  kali(a, b) {
    const h = new Float32Array(16);
    for (let k = 0; k < 4; k++) for (let j = 0; j < 4; j++) h[k * 4 + j] = a[j] * b[k * 4] + a[4 + j] * b[k * 4 + 1] + a[8 + j] * b[k * 4 + 2] + a[12 + j] * b[k * 4 + 3];
    return h;
  },
  perspektif(sudut, rasio, dekat, jauh) {
    const f = 1 / Math.tan(sudut * Math.PI / 360), d = 1 / (dekat - jauh);
    return new Float32Array([f / rasio, 0, 0, 0, 0, f, 0, 0, 0, 0, (dekat + jauh) * d, -1, 0, 0, 2 * dekat * jauh * d, 0]);
  },
  lihat(mata, pusat) {                                                   // kamera di mata, menghadap pusat, sumbu y ke atas
    const satuan = v => { const p = Math.hypot(...v); return v.map(x => x / p); };
    const z = satuan(mata.map((v, k) => v - pusat[k])), x = satuan([z[2], 0, -z[0]]), y = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]];
    const geser = s => -(s[0] * mata[0] + s[1] * mata[1] + s[2] * mata[2]);
    return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, geser(x), geser(y), geser(z), 1]);
  },
  // Letak titik di layar; w <= 0 berarti di belakang kamera
  keLayar(m, [x, y, z], L, T) {
    const w = m[3] * x + m[7] * y + m[11] * z + m[15];
    return [((m[0] * x + m[4] * y + m[8] * z + m[12]) / w + 1) / 2 * L, (1 - (m[1] * x + m[5] * y + m[9] * z + m[13]) / w) / 2 * T, w];
  },

  // Meminta kartu grafis menyiapkan beberapa program sekaligus, lalu menunggu tanpa menahan halaman
  async program(gl, daftar) {
    const isi = daftar.map(([titik, piksel]) => tiga.kompilasi(gl, titik, piksel)), cek = gl.getExtension("KHR_parallel_shader_compile");
    do await jeda(cek ? 8 : 0); while (cek && !gl.isContextLost() && !isi.every(p => gl.getProgramParameter(p, cek.COMPLETION_STATUS_KHR)));
    const hasil = [];
    for (const p of isi) { hasil.push(tiga.baca(gl, p)); await jeda(); }
    return hasil;
  },
  kompilasi(gl, titik, piksel) {
    const p = gl.createProgram();
    for (const [jenis, isi] of [[gl.VERTEX_SHADER, titik], [gl.FRAGMENT_SHADER, piksel]]) {
      const s = gl.createShader(jenis);
      gl.shaderSource(s, "#version 300 es\nprecision highp float;\n" + isi); gl.compileShader(s); gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    return p;
  },
  baca(gl, p) {
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error([gl.getProgramInfoLog(p), ...gl.getAttachedShaders(p).map(s => gl.getShaderInfoLog(s))].join("\n"));
    const u = {};
    for (let k = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) - 1; k >= 0; k--) { const { name } = gl.getActiveUniform(p, k); u[name] = gl.getUniformLocation(p, name); }
    return { p, u, letak: n => gl.getAttribLocation(p, n) };
  },
  warna: hex => [1, 3, 5].map(k => parseInt(hex.slice(k, k + 2), 16) / 255),

  // ---------- Garis dengan tebal tetap dalam piksel (garis bawaan WebGL selalu setebal 1 piksel) ----------
  // Satu ruas = 12 angka: titik awal (3), titik akhir (3), warna (3), kepekatan awal, kepekatan akhir, tebal
  GARIS: [`
      in vec2 q; in vec3 a, b, warna, sifat; uniform mat4 m; uniform vec2 layar;
      out vec4 c; out float jauh; flat out float tebal;
      void main() {
        const float N = .05;
        vec4 p = m * vec4(a, 1.), r = m * vec4(b, 1.);
        gl_Position = vec4(2., 2., 2., 1.);
        if (p.w < N && r.w < N) return;
        if (p.w < N) p = mix(r, p, (r.w - N) / (r.w - p.w));
        if (r.w < N) r = mix(p, r, (p.w - N) / (p.w - r.w));
        vec2 s = (r.xy / r.w - p.xy / p.w) * layar; float l = length(s);
        vec2 n = l > 1e-4 ? vec2(-s.y, s.x) / l : vec2(0., 1.);
        vec4 t = mix(p, r, q.x); tebal = sifat.z; jauh = q.y * (tebal * .5 + 1.);
        t.xy += n * jauh * 2. / layar * t.w;
        c = vec4(warna, mix(sifat.x, sifat.y, q.x)); gl_Position = t;
      }`, `
      in vec4 c; in float jauh; flat in float tebal; out vec4 o;
      void main() { o = vec4(c.rgb, c.a * clamp(tebal * .5 + .5 - abs(jauh), 0., 1.)); }`],
  garis(gl, pr) {                                                        // pr: program dari tiga.GARIS
    const vao = gl.createVertexArray(), sudut = gl.createBuffer(), isi = gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, sudut); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, -1, 1, -1, 0, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(pr.letak("q")); gl.vertexAttribPointer(pr.letak("q"), 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, isi);
    ["a", "b", "warna", "sifat"].forEach((n, k) => { const l = pr.letak(n); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 3, gl.FLOAT, false, 48, k * 12); gl.vertexAttribDivisor(l, 1); });
    gl.bindVertexArray(null);
    return (m, L, T, ruas) => {
      if (!ruas.length) return;
      gl.useProgram(pr.p); gl.uniformMatrix4fv(pr.u.m, false, m); gl.uniform2f(pr.u.layar, L, T);
      gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, isi); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(ruas), gl.DYNAMIC_DRAW);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, ruas.length / 12); gl.bindVertexArray(null);
    };
  },

  // ---------- Memutar dengan seret dan tombol panah; geseran tegak di layar sentuh tetap menggulir halaman ----------
  kendali(wadah, { putar, arahkan, pilih: ketuk, pergi }) {
    let awal = null;
    wadah.addEventListener("pointerdown", e => { awal = [e.clientX, e.clientY, false]; });
    wadah.addEventListener("pointermove", e => {
      if (!awal) return arahkan?.(e);
      const dx = e.clientX - awal[0], dy = e.clientY - awal[1];
      if (!awal[2]) { if (Math.hypot(dx, dy) < 5) return; wadah.setPointerCapture(e.pointerId); pergi?.(); }
      putar(dx * .35, e.pointerType === "touch" ? 0 : dy * .3); awal = [e.clientX, e.clientY, true];
    });
    wadah.addEventListener("pointerup", e => { const digeser = awal?.[2]; awal = null; if (!digeser) ketuk?.(e); });
    wadah.addEventListener("pointercancel", () => { awal = null; });
    if (pergi) saatPergi(wadah, () => { if (!awal) pergi(); });
    wadah.addEventListener("keydown", e => {
      const a = { ArrowLeft: [-6, 0], ArrowRight: [6, 0], ArrowUp: [0, 5], ArrowDown: [0, -5] }[e.key];
      if (a) { e.preventDefault(); putar(...a); }
    });
  },
};
