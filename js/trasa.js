// Oprowadzanie: osiem miejsc, jedno stuknięcie prowadzi do następnego.
import { zl, m2, nb } from './plan.js';

const G = Math.PI/180;
export function przystanki(w) {   // o: opis przy obecnej zabudowie, c: opis w pustym lokalu
  return [
    { n: 'Wejście', p: [2.47, .55], k: 90, o: `Sala z kuchnią ma ${m2(w.W*w.D)} i ok. ${zl(w.H)} m wysokości.` },
    { n: 'Witryna', p: [4.45, 2.0], k: -147, o: `${zl(w.ox1 - w.ox0)} m szerokości, parapety ${zl(w.sill)} m nad podłogą.` },
    { n: 'Lada i ścianki', p: [1.15, 1.25], k: 38, o: 'Lada ma 2,05 m, przejście do kuchni 0,76 m.', nc: 'Sala bez ścianek', c: `Jedno pomieszczenie ${zl(w.W)} × ${zl(w.D)} m.` },
    { n: 'Zlew', p: [2.35, 3.55], k: 146, o: 'Woda i odpływ są w lewym rogu kuchni.', nc: 'Lewy róg', c: 'Dziś jest tu zlew, więc jest woda i odpływ.' },
    { n: 'Okap', na: 'Piec i okap', p: [2.75, 3.75], k: 4, o: 'Okap ok. 1,9 m, rura wchodzi w sufit.', nc: 'Prawa strona', c: 'Dziś wisi tu okap, rura wchodzi w sufit.' },
    { n: 'Zaplecze', p: [2.35, 5.72], k: 6, o: `${m2((w.XE - w.XW)*(w.DN - w.DS))}, rozdzielnia i drugie wyjście.` },
    { n: 'WC', p: [1.52, 5.50], k: 143, h: -.52, o: `${m2(w.XV*(w.DN - w.DS))}, wejście z zaplecza.` },
    { n: 'Widok z kuchni', p: [2.72, 4.62], k: -93, o: 'Tak widać salę i ulicę z kuchni.' }
  ];
}

export class Trasa {
  constructor(w, ruch, { idz, stan, zmiana }) {
    this.P = przystanki(w); this.r = ruch; this.idz = idz; this.stan = stan; this.i = -1; this.jest = false; const $ = id => document.getElementById(id); this.e = $('trasa'); this.a = $('trasa-nazwa'); this.b = $('trasa-opis'); this.poZmianie = zmiana;
    this.e.querySelectorAll('[data-trasa]').forEach(q => q.onclick = () => { const k = +q.dataset.trasa; k ? this.krok(k) : this.koniec(); });
  }
  start() { this.jest = true; this.e.hidden = false; document.body.classList.add('trasa'); this.i = -1; this.krok(1); }
  krok(k) {                     // poziomo kadr jest niższy, więc patrzymy bardziej w dół
    this.i = (this.i + k + this.P.length) % this.P.length; const q = this.P[this.i]; this.opis(); this.idz(q.p[0], q.p[1], q.k*G, q.h && innerWidth > innerHeight ? q.h*1.45 : q.h); this.poZmianie(); }
  opis() { if (!this.jest) return; const q = this.P[this.i], s = this.stan(), c = s === 'C'; this.a.textContent = `${this.i + 1} z ${this.P.length}. ${c && q.nc || s === 'A' && q.na || q.n}`; this.b.textContent = nb(c && q.c || q.o); }
  koniec() { this.jest = false; this.e.hidden = true; document.body.classList.remove('trasa'); this.poZmianie(); }
}
