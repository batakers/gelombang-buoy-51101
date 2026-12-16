// Layar sentuh: perilaku penggeser yang berbeda-beda di tiap HP, disamakan di sini.
"use strict";

addEventListener("touchstart", () => {}, { passive: true });                // iPhone baru memakai gaya :active bila halaman mendengarkan sentuhan

// iPhone hanya mau menyeret kalau jari mulai tepat di titiknya; di sini seluruh jalurnya bisa diseret.
// Android sebaliknya: nilainya ikut berubah saat jari cuma lewat untuk menggulir halaman, jadi nilai lamanya dikembalikan.
document.querySelectorAll('input[type="range"]').forEach(r => {
  const titik = r.closest(".geser") ? 14 : 22;                             // lebar titik penggeser di style.css
  let awal = null, asli = false;                                           // asli: browser sudah menggesernya sendiri, jadi tidak perlu dibantu
  const ubah = v => { const lama = r.value; r.value = v; if (r.value !== lama) r.dispatchEvent(new Event("input", { bubbles: true })); };
  const ikuti = e => {
    const k = r.getBoundingClientRect(), p = Math.max(0, Math.min(1, (e.clientX - k.left - titik / 2) / (k.width - titik)));
    ubah(+r.min + p * (r.max - r.min));
  };
  r.addEventListener("input", e => { if (e.isTrusted) asli = true; });
  r.addEventListener("pointerdown", e => { asli = false; awal = e.pointerType === "touch" && e.isPrimary && !r.disabled ? { x: e.clientX, y: e.clientY, nilai: r.value, diseret: false } : null; });
  r.addEventListener("pointermove", e => {
    if (!awal || asli) return;
    const dx = Math.abs(e.clientX - awal.x), dy = Math.abs(e.clientY - awal.y);
    if (!awal.diseret && (dx < 6 || dx < dy)) return;
    awal.diseret = true; ikuti(e);
  });
  r.addEventListener("pointerup", e => { if (awal && !asli) ikuti(e); awal = null; });
  r.addEventListener("pointercancel", () => { if (awal) ubah(awal.nilai); awal = null; });
});
