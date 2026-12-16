// Bilah menu yang menempel di atas: menandai bagian yang sedang dibaca.
"use strict";

(() => {
  const menu = document.querySelector(".menu"), tautan = [...menu.querySelectorAll("a")], bagian = tautan.map(a => document.querySelector(a.getAttribute("href")));
  let kini = 0, antre = 0;
  function tandai() {
    antre = 0;
    const garis = innerHeight * .35;                                     // bagian yang melewati garis ini dianggap sedang dibaca
    let n = 0;
    bagian.forEach((b, k) => { if (b.getBoundingClientRect().top <= garis) n = k; });
    if (innerHeight + scrollY >= document.documentElement.scrollHeight - 4) n = bagian.length - 1;
    if (n === kini) return;
    kini = n;
    tautan.forEach((a, k) => { if (k === n) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current"); });
    // Di layar sempit, geser menunya saja (bukan halamannya) supaya tautan aktif tetap terlihat
    const a = tautan[n], kiri = a.offsetLeft - menu.offsetLeft - (menu.clientWidth - a.offsetWidth) / 2;
    menu.scrollTo({ left: kiri, behavior: gerak.jalan ? "smooth" : "auto" });
  }
  const jadwalkan = () => { if (!antre) antre = requestAnimationFrame(tandai); };
  addEventListener("scroll", jadwalkan, { passive: true }); addEventListener("resize", jadwalkan);      // keadaan awalnya sudah ada di index.html
})();
