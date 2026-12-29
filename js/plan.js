// Plan lokalu rysowany z wymiarów modelu: mały podgląd i duży plan z wymiarami.
const NS = 'http://www.w3.org/2000/svg';
export const zl = v => v.toFixed(2).replace('.', ',');
export const m2 = v => v.toFixed(1).replace('.', ',') + '\u00a0m²';
// twarde spacje: liczba nie odkleja się od jednostki, a krótkie słowo nie zostaje na końcu wiersza
export const nb = t => t.replace(/(\d) (m²|m\b|cm\b)/g, '$1\u00a0$2').replace(/ × /g, '\u00a0×\u00a0').replace(/(^|[ (])(ok\.|[aiouwzAIOUWZ]|na|do|od|po|ze|we) (?=\S)/g, '$1$2\u00a0');

export function pokoje(w) {
  return [
    { id: 'sala', nazwa: 'Sala', x0: 0, x1: w.W, y0: 0, y1: w.ey, cel: [2.47, .72, Math.PI/2], opis: 'przed ladą' },
    { id: 'kuchnia', nazwa: 'Kuchnia', x0: 0, x1: w.W, y0: w.ey, y1: w.D, cel: [1.25, 3.55, .15], opis: 'za ladą' },
    { id: 'zaplecze', nazwa: 'Zaplecze', x0: w.XW, x1: w.XE, y0: w.DS, y1: w.DN, cel: [2.75, 5.75, 0], opis: 'korytarz i magazynek' },
    { id: 'wc', nazwa: 'WC', x0: 0, x1: w.XV, y0: w.DS, y1: w.DN, cel: [1.55, 5.55, 2.7], opis: 'miska i umywalka' }
  ].map(p => ({ ...p, pow: (p.x1 - p.x0)*(p.y1 - p.y0) }));
}

export class Plan {
  constructor(w, duzy) {
    this.w = w; this.duzy = duzy; const a = .24, m = duzy ? .95 : .12;
    this.y0 = w.DN + a + (duzy ? .55 : .12); this.x0 = -a - m;
    const W = w.XE + a + (duzy ? .95 : .12) - this.x0, H = this.y0 + a + (duzy ? 1.32 : .12);
    const s = this.el = document.createElementNS(NS, 'svg'); s.setAttribute('viewBox', `0 0 ${W.toFixed(3)} ${H.toFixed(3)}`); s.setAttribute('class', duzy ? 'plan' : ''); if (!duzy) s.classList.add('plan', 'maly');
    this.g = {}; for (const k of ['mury', 'dz', 'mebl', 'ust', 'wym', 'ja']) { this.g[k] = document.createElementNS(NS, 'g'); s.append(this.g[k]); }
    const P = (g, kl, x0, x1, y0, y1) => this.dodaj(g, 'rect', { class: kl, x: this.X(x0), y: this.Y(y1), width: x1 - x0, height: y1 - y0 });
    const G = 'mury';
    P(G, 'mur', -a, w.W + a, -a, w.DS); P(G, 'mur', -a, w.XE + a, w.DS - .13, w.DN + a);
    P(G, 'pok', 0, w.W, 0, w.D); P(G, 'pok', w.XW, w.XE, w.DS, w.DN); P(G, 'pok', 0, w.XV, w.DS, w.DN);
    P(G, 'pok', w.dx0, w.dx1, w.D - .01, w.DS + .01); P(G, 'pok', w.XV - .01, w.XW + .01, w.yw0, w.yw1);
    P(G, 'pok', w.ox0, w.dxa, -a - .01, 0); P(G, 'pok', w.dxa, w.ox1, -a - .01, 0); P(G, 'szyba', w.ox0, w.dxa, -.2, -.13); P(G, 'szyba', w.dxb, w.ox1, -.2, -.13);
    P(G, 'pok', w.sdx0, w.sdx1, w.DN, w.DN + a + .01); P(G, 'szyba', w.sdx0, w.sdx1, w.DN + .02, w.DN + .07);
    const luk = (x, y, r, a0, a1) => { const p = t => [this.X(x + r*Math.cos(t)), this.Y(y + r*Math.sin(t))], A = p(a0), B = p(a1); this.dodaj(G, 'path', { class: 'luk', d: `M${this.X(x)} ${this.Y(y)}L${A[0]} ${A[1]}A${r} ${r} 0 0 ${a1 > a0 ? 0 : 1} ${B[0]} ${B[1]}` }); };
    if (duzy) { luk(w.dxa, -.17, w.dxb - w.dxa, Math.PI/2, 0); luk(w.XW, w.yw0, w.yw1 - w.yw0, 0, Math.PI/2); }
    P('dz', 'dz', 0, w.px, w.py, w.py + w.pt); P('dz', 'dz', w.ex, w.W, w.ey, w.ey + w.et);
    P('dz', 'mebl', 1.63, 3.68, 2.36, 2.90);
    P('mebl', 'mebl', 4.40, w.W, 2.97, 4.33); P('mebl', 'mebl', 0, .60, 4.0, 4.94); P('mebl', 'mebl', 3.20, 5.26, 4.62, w.D);
    if (duzy) { P('mury', 'mebl', .28, .68, 5.8, 6.5); P('mury', 'mebl', 1.07, 1.57, 5.82, 6.22); this.wymiary(); }
    const ja = this.g.ja; this.st = this.dodaj('ja', 'path', { class: 'stozek' }); this.kr = this.dodaj('ja', 'circle', { class: 'ja', r: duzy ? .16 : .24 }); this.stan('A');
  }
  X(x) { return +(x - this.x0).toFixed(3); }
  Y(y) { return +(this.y0 - y).toFixed(3); }
  dodaj(g, n, a) { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); this.g[g].append(e); return e; }
  tekst(x, y, t, kl = '', obrot = 0) { const e = this.dodaj('wym', 'text', { x: this.X(x), y: this.Y(y) + .09, class: kl }); if (obrot) e.setAttribute('transform', `rotate(${obrot} ${this.X(x)} ${this.Y(y)})`); e.textContent = t; }
  wymiary() {
    const w = this.w, L = (x0, y0, x1, y1) => { const h = y0 === y1, t = .08; this.dodaj('wym', 'path', { class: 'wl', d: `M${this.X(x0)} ${this.Y(y0)}L${this.X(x1)} ${this.Y(y1)}` + [[x0, y0], [x1, y1]].map(([x, y]) => h ? `M${this.X(x)} ${this.Y(y + t)}v${2*t}` : `M${this.X(x - t)} ${this.Y(y)}h${2*t}`).join('') }); };
    L(w.ox0, -.50, w.ox1, -.50); this.tekst((w.ox0 + w.ox1)/2, -.72, 'witryna ' + zl(w.ox1 - w.ox0));
    L(0, -1.12, w.W, -1.12); this.tekst(w.W/2, -1.34, zl(w.W));
    L(-.5, 0, -.5, w.D); this.tekst(-.74, w.D/2, zl(w.D), '', -90);
    L(-.5, w.DS, -.5, w.DN); this.tekst(-.74, (w.DS + w.DN)/2, zl(w.DN - w.DS), '', -90);
    L(w.XW, w.DN + .45, w.XE, w.DN + .45); this.tekst(4.6, w.DN + .63, zl(w.XE - w.XW)); L(0, w.DN + .45, w.XV, w.DN + .45); this.tekst(w.XV/2, w.DN + .63, zl(w.XV));
    for (const p of pokoje(w)) {
      const x = p.id === 'wc' ? .9 : p.id === 'zaplecze' ? 4.45 : p.id === 'kuchnia' ? 2.55 : 2.7, y = p.id === 'sala' ? 1.45 : p.id === 'kuchnia' ? 3.75 : p.id === 'wc' ? 5.42 : 5.9;
      this.tekst(x, y, p.nazwa, 'pokoj'); if (p.id === 'zaplecze') this.tekst(x, y - .32, m2(p.pow), 'cichy');
    }
    this.tekst(2.7, 1.12, 'z kuchnią ' + m2(w.W*w.D), 'cichy');
  }
  stan(t) { this.g.dz.style.display = t === 'C' ? 'none' : ''; this.g.mebl.style.display = t === 'C' ? 'none' : ''; }
  meble(L, wyb) {               // L: [x, y, szerokość, głębokość, kąt w radianach, okrągły]
    this.g.ust.replaceChildren(); L.forEach(([x, y, w, g, k, o], i) => this.dodaj('ust', 'rect', { class: 'ust' + (i === wyb ? ' wyb' : ''), x: -w/2, y: -g/2, width: w, height: g, rx: o ? w/2 : .03, transform: `translate(${this.X(x)} ${this.Y(y)}) rotate(${(-k*180/Math.PI).toFixed(1)})` }));
  }
  ja(x, y, yaw, fov, gora) {
    const a = Math.max(.3, fov/2), r = this.duzy ? 1.15 : 1.5, p = t => `${this.X(x + r*Math.cos(t))} ${this.Y(y + r*Math.sin(t))}`;
    this.g.ja.style.display = gora ? 'none' : ''; this.kr.setAttribute('cx', this.X(x)); this.kr.setAttribute('cy', this.Y(y));
    this.st.setAttribute('d', `M${this.X(x)} ${this.Y(y)}L${p(yaw - a)}A${r} ${r} 0 0 0 ${p(yaw + a)}Z`);
  }
  punkt(ev) { const m = this.el.getScreenCTM(); if (!m) return null; const p = new DOMPoint(ev.clientX, ev.clientY).matrixTransform(m.inverse()); return [p.x + this.x0, this.y0 - p.y]; }
}
