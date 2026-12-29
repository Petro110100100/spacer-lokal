// Meble do ustawiania w pustym lokalu: modele z prostych brył, światło z siatki pomiarowej, miękki cień na podłodze,
// wybór stuknięciem, przeciąganie po podłodze, odstępy do ścian i sąsiednich mebli, gotowe układy.
import * as THREE from 'three';
import { wsp, GLSL_WYJSCIE, GLSL_SWIATLO } from './scena3d.js';
import { zl } from './plan.js';

const MAT = {                   // kolor, tekstura (1 drewno, 2 kamień), szorstkość, połysk, metal
  dab: ['#ffffff', 1, .46, .7, 0], kamien: ['#ffffff', 2, .28, 1, 0], czarny: ['#1b1c1e', 0, .5, .7, 0], stal: ['#d9dcde', 0, .3, 1, .86], stal_c: ['#9a9fa3', 0, .34, 1, .86],
  bialy: ['#eceae5', 0, .4, .8, 0], grafit: ['#4b4f54', 0, .5, .7, 0], tkanina: ['#5f7465', 0, .95, .15, 0], lisc: ['#4d7a3f', 0, .55, .6, 0], lisc2: ['#6c9a4d', 0, .55, .6, 0], ziemia: ['#3a2c22', 0, .95, .1, 0],
  donica: ['#c8b9a6', 0, .8, .3, 0], szyba: ['#17191b', 0, .1, 1, 0], ciasto: ['#c68a4c', 0, .8, .3, 0], krem: ['#f0dfc4', 0, .7, .4, 0], malina: ['#a83244', 0, .5, .7, 0], osoba: ['#b9bfc4', 0, .85, .2, 0]
};

// ---------------------------------------------------------------- składanie modeli
const rozn = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], il = (a, b) => a[0]*b[0] + a[1]*b[1] + a[2]*b[2];
const wek = (a, b) => [a[1]*b[2] - a[2]*b[1], a[2]*b[0] - a[0]*b[2], a[0]*b[1] - a[1]*b[0]], dl = a => Math.hypot(...a), jed = a => { const d = dl(a) || 1; return a.map(v => v/d); };

class Model {
  constructor() { this.p = []; this.n = []; this.u = []; this.m = []; this.i = []; this.sz = []; this.zas = []; this.ile = 0; }
  w(p, n, m, kier) {            // wierzchołek; współrzędne tekstury wzdłuż włókien drewna
    const a = [0, 1, 2].reduce((q, k) => Math.abs(n[k]) > Math.abs(n[q]) ? k : q, 0), r = [0, 1, 2].filter(k => k !== a), u = r.includes(kier) ? kier : r[0], v = r[0] === u ? r[1] : r[0];
    this.p.push(...p); this.n.push(...n); this.u.push(p[u] + .37*this.zas.length, p[v] + .21*this.zas.length); this.m.push(m); return this.ile++;
  }
  t(a, b, c) {                  // trójkąt zwrócony na zewnątrz
    const P = k => this.p.slice(3*k, 3*k + 3), N = [0, 1, 2].map(j => this.n[3*a + j] + this.n[3*b + j] + this.n[3*c + j]), s = il(wek(rozn(P(b), P(a)), rozn(P(c), P(a))), N);
    if (Math.abs(s) < 1e-12) return; this.i.push(a, ...(s > 0 ? [b, c] : [c, b]));
  }
  pole(o, u, v, n, m, kier) {   // prostokąt dzielony na pola do 24 cm, żeby światło mogło się na nim zmieniać
    const a = Math.max(1, Math.ceil(dl(u)/.24)), b = Math.max(1, Math.ceil(dl(v)/.24)), s = this.ile;
    for (let j = 0; j <= b; j++) for (let i = 0; i <= a; i++) this.w([0, 1, 2].map(k => o[k] + u[k]*i/a + v[k]*j/b), n, m, kier);
    for (let j = 0; j < b; j++) for (let i = 0; i < a; i++) { const q = s + j*(a + 1) + i; this.t(q, q + 1, q + a + 1); this.t(q + 1, q + a + 2, q + a + 1); }
  }
  pud(x0, x1, y0, y1, z0, z1, m, f = .003, kier) {   // prostopadłościan ze ściętymi krawędziami
    const L = [x0, y0, z0], H = [x1, y1, z1], S = rozn(H, L); kier ??= S.indexOf(Math.max(...S)); f = Math.min(f, Math.min(...S)/3); const e = (k, s) => { const n = [0, 0, 0]; n[k] = s; return n; };
    for (const k of [0, 1, 2]) for (const s of [-1, 1]) { const a = (k + 1) % 3, b = (k + 2) % 3, o = [0, 0, 0], u = [0, 0, 0], v = [0, 0, 0]; o[k] = s > 0 ? H[k] : L[k]; o[a] = L[a] + f; o[b] = L[b] + f; u[a] = S[a] - 2*f; v[b] = S[b] - 2*f; this.pole(o, u, v, e(k, s), m, kier); }
    if (f > 0) {
      const na = (k, s, w) => s > 0 ? H[k] - w : L[k] + w;
      for (const [a, b, c] of [[0, 1, 2], [0, 2, 1], [1, 2, 0]]) for (const s of [-1, 1]) for (const t of [-1, 1]) {
        const P = (wa, wb, k) => { const p = [0, 0, 0]; p[a] = na(a, s, wa); p[b] = na(b, t, wb); p[c] = na(c, k, f); return p; }, q = [[0, f, -1, a, s], [0, f, 1, a, s], [f, 0, 1, b, t], [f, 0, -1, b, t]].map(([wa, wb, k, os, zn]) => this.w(P(wa, wb, k), e(os, zn), m, kier)); this.t(q[0], q[1], q[2]); this.t(q[0], q[2], q[3]);
      }
      for (const s of [-1, 1]) for (const t of [-1, 1]) for (const r of [-1, 1]) { const Z = [s, t, r], q = [0, 1, 2].map(k => this.w([0, 1, 2].map(j => na(j, Z[j], j === k ? 0 : f)), e(k, Z[k]), m, kier)); this.t(...q); }
    }
    this.zas.push({ t: 0, L, H }); return this;
  }
  tocz(cx, cy, pr, m, n = 16, ey = 1) {   // bryła obrotowa z profilu [[promień, wysokość], ...]; ostre załamania zostają ostre
    const N = pr.slice(1).map((b, i) => { const a = pr[i], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[1] - a[1])/d, -(b[0] - a[0])/d]; });
    N.forEach((q, i) => {
      const a = pr[i], b = pr[i + 1], sr = (k, l) => { const o = N[l]; return o && o[0]*q[0] + o[1]*q[1] > .8 ? jed([q[0] + o[0], q[1] + o[1], 0]) : [...q, 0]; }, na = sr(i, i - 1), nb = sr(i, i + 1), s = this.ile;
      for (const [c, k] of [[a, na], [b, nb]]) for (let j = 0; j <= n; j++) { const f = 2*Math.PI*j/n, x = Math.cos(f), y = Math.sin(f); this.w([cx + c[0]*x, cy + c[0]*y*ey, c[1]], jed([k[0]*x, k[0]*y/ey, k[1]]), m, Math.abs(q[1]) > .8 ? 0 : 2); }
      for (let j = 0; j < n; j++) { this.t(s + j, s + j + 1, s + n + 1 + j); this.t(s + j + 1, s + n + 2 + j, s + n + 1 + j); }
      const r = Math.max(a[0], b[0]); if (r > .012 && Math.abs(b[1] - a[1]) > .004) this.zas.push({ t: 1, x: cx, y: cy, r: (a[0] + b[0])/2*Math.min(1, ey), z0: Math.min(a[1], b[1]), z1: Math.max(a[1], b[1]) });
    }); return this;
  }
  wal(x, y, z0, z1, r0, r1, m, n = 16) { return this.tocz(x, y, [[0, z0], [r0, z0], [r1, z1], [0, z1]], m, n); }
  rura(a, b, r, m, n = 8) {
    const d = jed(rozn(b, a)), h = Math.abs(d[2]) > .9 ? [1, 0, 0] : [0, 0, 1], u = jed(wek(d, h)), v = wek(d, u), s = this.ile;
    for (const c of [a, b]) for (let j = 0; j <= n; j++) { const f = 2*Math.PI*j/n, k = [0, 1, 2].map(q => u[q]*Math.cos(f) + v[q]*Math.sin(f)); this.w([0, 1, 2].map(q => c[q] + k[q]*r), k, m); }
    for (let j = 0; j < n; j++) { this.t(s + j, s + j + 1, s + n + 1 + j); this.t(s + j + 1, s + n + 2 + j, s + n + 1 + j); }
    for (const [c, z] of [[a, -1], [b, 1]]) { const k = d.map(q => q*z), o = this.w(c, k, m), q0 = this.ile; for (let j = 0; j <= n; j++) { const f = 2*Math.PI*j/n; this.w([0, 1, 2].map(q => c[q] + (u[q]*Math.cos(f) + v[q]*Math.sin(f))*r), k, m); } for (let j = 0; j < n; j++) this.t(o, q0 + j, q0 + j + 1); }
    this.zas.push({ t: 2, a, b, r }); return this;
  }
  tasma(P, z0, z1, g, m) {      // wygięta płyta, na przykład oparcie krzesła
    const N = P.map((p, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)]; return jed([b[1] - a[1], a[0] - b[0], 0]); }), bok = (s, a, b) => {
      const o = this.ile; P.forEach((p, i) => { const q = N[i], x = p[0] + q[0]*g/2*s, y = p[1] + q[1]*g/2*s; this.w([x, y, z0], q.map(v => v*s), m, 0); this.w([x, y, z1], q.map(v => v*s), m, 0); });
      for (let i = 0; i < P.length - 1; i++) { this.t(o + 2*i, o + 2*i + 1, o + 2*i + 2); this.t(o + 2*i + 1, o + 2*i + 3, o + 2*i + 2); }
    }; bok(1); bok(-1);
    for (const [z, s] of [[z0, -1], [z1, 1]]) { const o = this.ile; P.forEach((p, i) => { for (const k of [1, -1]) this.w([p[0] + N[i][0]*g/2*k, p[1] + N[i][1]*g/2*k, z], [0, 0, s], m, 0); }); for (let i = 0; i < P.length - 1; i++) { this.t(o + 2*i, o + 2*i + 1, o + 2*i + 2); this.t(o + 2*i + 1, o + 2*i + 3, o + 2*i + 2); } }
    for (let i = 0; i < P.length - 1; i++) { const a = P[i], b = P[i + 1]; this.zas.push({ t: 0, L: [Math.min(a[0], b[0]), Math.min(a[1], b[1]) - g/2, z0], H: [Math.max(a[0], b[0]), Math.max(a[1], b[1]) + g/2, z1] }); } return this;
  }
  lisc(o, kat, dlg, szer, wys, m) {   // wygięty liść z czterech pól
    const c = Math.cos(kat), s = Math.sin(kat), n = 5, q = this.ile;
    for (let i = 0; i <= n; i++) { const t = i/n, r = dlg*t*(1 - .18*t), z = o[2] + wys*(1.9*t - 1.25*t*t), h = szer*Math.sin(Math.PI*Math.min(1, .12 + t*.93))**.8*.5; const nz = jed([-c*(1.9 - 2.5*t)*wys, -s*(1.9 - 2.5*t)*wys, dlg]); for (const k of [-1, 1]) this.w([o[0] + c*r - s*h*k, o[1] + s*r + c*h*k, z], nz, m); }
    for (let i = 0; i < n; i++) { this.t(q + 2*i, q + 2*i + 1, q + 2*i + 2); this.t(q + 2*i + 1, q + 2*i + 3, q + 2*i + 2); } return this;
  }
  szklo(a, b, c, d) { this.sz.push([a, b, c, d]); return this; }
}

// ---------------------------------------------------------------- cieniowanie: promienie do własnych brył mebla
const KIER = (() => { const o = [], N = 56; for (let i = 0; i < N; i++) { const r = Math.sqrt((i + .5)/N), f = i*2.399963; o.push([r*Math.cos(f), r*Math.sin(f), Math.sqrt(1 - r*r)]); } return o; })();
function promien(o, d, Z, maks) {
  let t = maks;
  for (const z of Z) {
    if (z.t === 0) { let a = 0, b = t, ok = true; for (let k = 0; k < 3 && ok; k++) { const v = 1/(Math.abs(d[k]) < 1e-9 ? 1e-9 : d[k]); let p = (z.L[k] - o[k])*v, q = (z.H[k] - o[k])*v; if (p > q) [p, q] = [q, p]; if (p > a) a = p; if (q < b) b = q; ok = a <= b; } if (ok) t = a; }
    else if (z.t === 1) {
      const x = o[0] - z.x, y = o[1] - z.y, A = d[0]*d[0] + d[1]*d[1], B = x*d[0] + y*d[1], C = x*x + y*y - z.r*z.r, D = B*B - A*C; if (D <= 0 && A > 1e-9 || A <= 1e-9 && C > 0) continue;
      const p = A > 1e-9 ? (-B - Math.sqrt(D))/A : -1e9, q = A > 1e-9 ? (-B + Math.sqrt(D))/A : 1e9, v = 1/(Math.abs(d[2]) < 1e-9 ? 1e-9 : d[2]), g = (z.z0 - o[2])*v, h = (z.z1 - o[2])*v, a = Math.max(0, p, Math.min(g, h)), b = Math.min(t, q, Math.max(g, h)); if (a <= b) t = a;
    } else { const e = rozn(z.b, z.a), r = rozn(o, z.a), ee = il(e, e), de = il(d, e), re = il(r, e), dr = il(d, r), M = ee - de*de; if (M < 1e-9) continue; const s = Math.max(0, (de*re - dr*ee)/M), u = Math.min(1, Math.max(0, (re + s*de)/ee)), p = rozn([o[0] + d[0]*s, o[1] + d[1]*s, o[2] + d[2]*s], [z.a[0] + e[0]*u, z.a[1] + e[1]*u, z.a[2] + e[2]*u]); if (il(p, p) < z.r*z.r && s < t) t = s; }
  }
  return t;
}
const baza = n => { const h = Math.abs(n[2]) < .9 ? [0, 0, 1] : [1, 0, 0], u = jed(wek(h, n)); return [u, wek(n, u)]; };

const SZER = 32, ZAPAS = .42;   // siatka cienia na podłodze i jej zapas wokół mebla
function cieniuj(q, w, g) {
  const cien = new Float32Array(SZER*SZER), W = w + 2*ZAPAS, G = g + 2*ZAPAS;
  for (let j = 0; j < SZER; j++) for (let i = 0; i < SZER; i++) {
    const o = [(i/(SZER - 1) - .5)*W, (j/(SZER - 1) - .5)*G, .003]; let s = 0; for (const d of KIER) { const t = promien(o, d, q.zas, 1.1); if (t < 1.1) s += 1 - t/1.1; }
    const br = Math.min(1, Math.min(i, SZER - 1 - i, j, SZER - 1 - j)/4); cien[j*SZER + i] = s/KIER.length*br*br*(3 - 2*br);
  }
  const zc = (x, y) => { const i = Math.round((x/W + .5)*(SZER - 1)), j = Math.round((y/G + .5)*(SZER - 1)); return i < 0 || j < 0 || i >= SZER || j >= SZER ? 0 : cien[j*SZER + i]; };
  const ao = new Float32Array(q.ile), pam = new Map();
  for (let k = 0; k < q.ile; k++) {
    const p = q.p.slice(3*k, 3*k + 3), n = q.n.slice(3*k, 3*k + 3), kl = p.concat(n).map(v => v.toFixed(3)).join(); if (pam.has(kl)) { ao[k] = pam.get(kl); continue; }
    const [u, v] = baza(n), o = p.map((c, j) => c + n[j]*.004); let s = 0;
    for (const e of KIER) { const d = [0, 1, 2].map(j => u[j]*e[0] + v[j]*e[1] + n[j]*e[2]), t = promien(o, d, q.zas, .8), f = d[2] < -.05 ? o[2]/-d[2] : 9; if (f < t) s += Math.min(1, zc(o[0] + d[0]*f, o[1] + d[1]*f)*1.5)*Math.max(0, 1 - f/1.2); else if (t < .8) s += 1 - t/.8; }
    ao[k] = Math.max(.04, 1 - s/KIER.length); pam.set(kl, ao[k]);
  }
  return [ao, cien];
}

// ---------------------------------------------------------------- katalog; przód mebla patrzy w stronę -y
const CZT = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
export const TYPY = {
  stol2: { n: 'Stolik kwadratowy', w: .70, g: .70, h: .75, blat: 1, z: q => q.pud(-.35, .35, -.35, .35, .722, .75, 'dab', .004).wal(0, 0, .014, .70, .03, .03, 'czarny', 14).pud(-.22, .22, -.22, .22, 0, .014, 'czarny').pud(-.26, .26, -.02, .02, .70, .722, 'czarny', 0).pud(-.02, .02, -.26, .26, .70, .722, 'czarny', 0) },
  stol4: { n: 'Stół na 4 osoby', w: 1.20, g: .70, h: .75, blat: 1, z: q => { q.pud(-.6, .6, -.35, .35, .72, .75, 'dab', .004); for (const s of [-1, 1]) q.pud(s*.42 - .03, s*.42 + .03, -.03, .03, .03, .69, 'czarny').pud(s*.42 - .03, s*.42 + .03, -.29, .29, 0, .03, 'czarny').pud(s*.42 - .03, s*.42 + .03, -.29, .29, .69, .72, 'czarny', 0); q.pud(-.39, .39, -.012, .012, .62, .66, 'czarny', 0); } },
  okragly: { n: 'Stolik okrągły', w: .60, g: .60, h: .75, blat: 1, z: q => q.tocz(0, 0, [[0, .728], [.294, .728], [.3, .734], [.3, .744], [.294, .75], [0, .75]], 'kamien', 30).tocz(0, 0, [[.2, 0], [.2, .008], [.17, .014], [.03, .04], [.024, .07], [.024, .70], [.12, .728]], 'czarny', 24) },
  krzeslo: {
    n: 'Krzesło', w: .44, g: .50, h: .80, siada: 1, miejsca: 1, z: q => {
      q.pud(-.205, .205, -.23, .18, .445, .465, 'dab', .007, 1); for (const s of [-1, 1]) { q.rura([s*.175, -.19, .447], [s*.2, -.225, 0], .011, 'czarny').rura([s*.185, .215, 0], [s*.178, .175, .455], .011, 'czarny').rura([s*.178, .175, .455], [s*.175, .232, .79], .011, 'czarny').rura([s*.178, -.19, .435], [s*.178, .175, .435], .009, 'czarny', 6); }
      const P = [-1, -.6, -.2, .2, .6, 1].map(t => [t*.185, .222 + .024*(1 - t*t)]); q.tasma(P, .60, .795, .012, 'dab');
    }
  },
  hoker: { n: 'Hoker', w: .38, g: .38, h: .75, siada: 1, miejsca: 1, z: q => { q.tocz(0, 0, [[0, .722], [.165, .722], [.172, .73], [.172, .742], [.164, .75], [0, .75]], 'dab', 22); const k = z => .175 - .06*z/.72; for (const [a, b] of CZT) q.rura([a*k(.72), b*k(.72), .723], [a*k(0), b*k(0), 0], .011, 'czarny'); CZT.forEach(([a, b], i) => { const [c, d] = CZT[(i + 1) % 4], r = k(.26); q.rura([a*r, b*r, .26], [c*r, d*r, .26], .008, 'czarny', 6); }); } },
  blat: { n: 'Blat pod witrynę', w: 1.40, g: .35, h: 1.05, blat: 1, z: q => { q.pud(-.7, .7, -.175, .175, 1.018, 1.05, 'dab', .004); for (const s of [-1, 1]) { for (const y of [-.12, .12]) q.pud(s*.58 - .015, s*.58 + .015, y - .015, y + .015, .02, 1.0, 'czarny', .002); q.pud(s*.58 - .015, s*.58 + .015, -.15, .15, 0, .02, 'czarny', .002).pud(s*.58 - .015, s*.58 + .015, -.15, .15, 1.0, 1.018, 'czarny', 0); } q.pud(-.57, .57, .105, .135, .30, .33, 'czarny', .002); } },
  lawa: { n: 'Ława z oparciem', w: 1.20, g: .52, h: .84, tyl: 1, siada: 1, miejsca: 2, z: q => q.pud(-.57, .57, -.17, .23, 0, .06, 'czarny').pud(-.6, .6, -.21, .26, .06, .40, 'dab').pud(-.597, .597, -.26, .15, .40, .475, 'tkanina', .022).pud(-.597, .597, .15, .235, .475, .84, 'tkanina', .022).pud(-.6, .6, .235, .26, .40, .82, 'dab') },
  lada: { n: 'Lada, moduł', w: 1.00, g: .65, h: 1.05, tyl: 0, z: q => { q.pud(-.5, .5, -.25, .30, 0, .08, 'czarny').pud(-.5, .5, -.295, .31, .08, 1.01, 'grafit', 0).pud(-.5, .5, -.325, .325, 1.01, 1.05, 'kamien', .004); for (let i = 0; i < 20; i++) q.pud(-.5 + .05*i + .006, -.5 + .05*i + .044, -.312, -.294, .08, 1.005, 'dab', .003, 2); } },
  witryna: {
    n: 'Witryna chłodnicza', w: 1.00, g: .70, h: 1.30, z: q => {
      q.pud(-.5, .5, -.29, .33, 0, .08, 'czarny').pud(-.5, .5, -.35, .35, .08, .66, 'grafit', .004).pud(-.49, .49, -.32, .31, .66, .69, 'bialy').pud(-.5, .5, -.27, .35, 1.265, 1.30, 'grafit').pud(-.5, .5, .325, .35, .66, 1.265, 'grafit'); for (const s of [-1, 1]) q.pud(s*.49 - .01, s*.49 + .01, .28, .33, .66, 1.265, 'grafit', 0);
      for (const [z, y] of [[.875, -.22], [1.07, -.17]]) q.pud(-.485, .485, y, .32, z, z + .008, 'bialy', 0);
      const c = (x, y, z, r, m, g) => q.tocz(x, y, [[0, z], [r, z], [r, z + .055], [r*.9, z + .068], [0, z + .068]], m, 20).tocz(x, y, [[0, z + .068], [r*.55, z + .068], [r*.5, z + .08], [0, z + .082]], g, 16);
      c(-.31, -.08, .69, .12, 'krem', 'malina'); c(0, -.06, .69, .12, 'ciasto', 'krem'); c(.31, -.08, .69, .12, 'malina', 'krem'); for (let i = 0; i < 7; i++) q.pud(-.44 + .13*i, -.35 + .13*i, -.12, .02, .883, .925, i % 3 ? 'ciasto' : 'krem', .012); for (let i = 0; i < 6; i++) q.tocz(-.38 + .152*i, .06, [[0, 1.078], [.034, 1.078], [.05, 1.105], [.044, 1.13], [0, 1.142]], i % 2 ? 'krem' : 'ciasto', 12);
      q.szklo([-.495, -.345, .67], [.495, -.345, .67], [.495, -.265, 1.265], [-.495, -.265, 1.265]); for (const s of [-1, 1]) q.szklo([s*.496, -.345, .67], [s*.496, .33, .67], [s*.496, .33, 1.265], [s*.496, -.265, 1.265]);
    }
  },
  roboczy: { n: 'Stół roboczy stalowy', w: 1.20, g: .70, h: .88, tyl: 1, z: q => { q.pud(-.6, .6, -.35, .35, .84, .88, 'stal', .004).pud(-.6, .6, .335, .35, .88, .93, 'stal', .002).pud(-.57, .57, -.31, .31, .20, .23, 'stal', .003); for (const [a, b] of CZT) q.pud(a*.555 - .02, a*.555 + .02, b*.305 - .02, b*.305 + .02, 0, .84, 'stal_c', .003); } },
  zlew: {
    n: 'Zlew', w: 1.00, g: .60, h: .88, tyl: 1, z: q => {
      const a = -.36, b = .10, c = -.21, d = .17, z = .88; q.pud(-.5, a, -.3, .3, .84, z, 'stal', .002).pud(b, .5, -.3, .3, .84, z, 'stal', .002).pud(a, b, -.3, c, .84, z, 'stal', .002).pud(a, b, d, .3, .84, z, 'stal', .002).pud(-.5, .5, .285, .3, .88, .93, 'stal', .002);
      q.pud(a - .012, b + .012, c - .012, d + .012, .58, .592, 'stal', 0).pud(a - .012, a, c, d, .592, .84, 'stal', 0).pud(b, b + .012, c, d, .592, .84, 'stal', 0).pud(a, b, c - .012, c, .592, .84, 'stal', 0).pud(a, b, d, d + .012, .592, .84, 'stal', 0).wal(-.13, -.02, .592, .597, .035, .035, 'stal_c', 14);
      q.wal(-.13, .235, .88, .92, .022, .02, 'stal', 14).rura([-.13, .235, .9], [-.13, .235, 1.14], .011, 'stal').rura([-.13, .235, 1.14], [-.13, .12, 1.21], .011, 'stal').rura([-.13, .12, 1.21], [-.13, .03, 1.15], .011, 'stal').rura([-.13, .235, .93], [-.06, .215, .96], .007, 'stal', 6);
      q.pud(-.47, .47, -.27, .27, .18, .205, 'stal', .003); for (const [s, t] of CZT) q.pud(s*.47 - .02, s*.47 + .02, t*.265 - .02, t*.265 + .02, 0, .84, 'stal_c', .003);
    }
  },
  kuchnia: {
    n: 'Kuchnia gazowa', w: .80, g: .70, h: .90, tyl: 1, z: q => {
      q.pud(-.4, .4, -.33, .35, .10, .86, 'stal', .004).pud(-.4, .4, -.35, .35, .86, .885, 'stal', .004).pud(-.4, .4, .33, .35, .885, .97, 'stal', .002).pud(-.36, .36, -.352, -.33, .16, .66, 'stal_c', .006).pud(-.24, .24, -.356, -.35, .28, .54, 'szyba', .002); for (const [a, b] of CZT) q.wal(a*.35, b*.29, 0, .10, .02, .02, 'czarny', 10);
      q.rura([-.3, -.385, .62], [.3, -.385, .62], .011, 'stal'); for (const s of [-1, 1]) q.rura([s*.28, -.385, .62], [s*.28, -.35, .62], .008, 'stal', 6); for (let i = 0; i < 5; i++) q.rura([-.28 + .14*i, -.33, .765], [-.28 + .14*i, -.365, .765], .024, 'czarny', 14);
      for (const [a, b] of CZT) { const x = a*.19, y = b*.15; q.wal(x, y, .885, .905, .055, .05, 'czarny', 16).wal(x, y, .905, .913, .034, .034, 'stal_c', 14); for (const k of [-1, 1]) q.pud(x - .15, x + .15, y + k*.06 - .006, y + k*.06 + .006, .918, .932, 'czarny', 0).pud(x + k*.06 - .006, x + k*.06 + .006, y - .13, y + .13, .918, .932, 'czarny', 0); for (const [c, d] of CZT) q.pud(x + c*.144 - .006, x + c*.144 + .006, y + d*.06 - .006, y + d*.06 + .006, .885, .92, 'czarny', 0); }
    }
  },
  piec: {
    n: 'Piec dwukomorowy', w: .95, g: .85, h: 1.45, tyl: 1, z: q => {
      for (const [a, b] of CZT) q.pud(a*.44 - .025, a*.44 + .025, b*.38 - .025, b*.38 + .025, 0, .68, 'stal_c', .003); q.pud(-.44, .44, -.38, .38, .22, .24, 'stal', .003).pud(-.475, .475, -.4, .425, .68, 1.45, 'stal', .006);
      for (const z of [.72, 1.09]) { q.pud(-.44, .28, -.425, -.4, z, z + .32, 'stal_c', .006).pud(-.33, .17, -.431, -.42, z + .09, z + .22, 'szyba', .002).rura([-.36, -.455, z + .285], [.2, -.455, z + .285], .011, 'stal'); for (const s of [-.34, .18]) q.rura([s, -.455, z + .285], [s, -.42, z + .285], .008, 'stal', 6); for (const k of [.08, .17, .26]) q.rura([.375, -.4, z + k], [.375, -.43, z + k], .021, 'czarny', 14); }
    }
  },
  szafa: { n: 'Szafa chłodnicza', w: .70, g: .80, h: 2.00, tyl: 1, z: q => { for (const [a, b] of CZT) q.wal(a*.29, b*.33, 0, .12, .02, .024, 'czarny', 10); q.pud(-.35, .35, -.36, .40, .12, 2.0, 'stal', .006).pud(-.342, .342, -.40, -.36, .14, 1.82, 'stal', .008).pud(-.342, .342, -.385, -.36, 1.83, 1.985, 'grafit', .004).pud(-.12, .12, -.389, -.385, 1.88, 1.935, 'szyba', 0).rura([.29, -.435, .85], [.29, -.435, 1.25], .012, 'stal'); for (const z of [.88, 1.22]) q.rura([.29, -.435, z], [.29, -.4, z], .009, 'stal', 6); } },
  zmywarka: { n: 'Zmywarka', w: .60, g: .60, h: .85, tyl: 1, z: q => { for (const [a, b] of CZT) q.wal(a*.24, b*.24, 0, .09, .018, .02, 'czarny', 10); q.pud(-.3, .3, -.27, .3, .09, .85, 'stal', .005).pud(-.292, .292, -.3, -.27, .12, .70, 'stal', .008).pud(-.292, .292, -.29, -.27, .71, .84, 'grafit', .004).rura([-.2, -.33, .655], [.2, -.33, .655], .011, 'stal').pud(.12, .24, -.293, -.29, .755, .80, 'szyba', 0); for (const s of [-.18, .18]) q.rura([s, -.33, .655], [s, -.3, .655], .008, 'stal', 6); } },
  regal: { n: 'Regał magazynowy', w: 1.00, g: .45, h: 1.80, tyl: 1, z: q => { for (const [a, b] of CZT) q.pud(a*.485 - .015, a*.485 + .015, b*.21 - .015, b*.21 + .015, 0, 1.8, 'stal_c', .002); for (const z of [.12, .54, .96, 1.38, 1.77]) q.pud(-.47, .47, -.205, .205, z, z + .025, 'stal', .003); } },
  roslina: { n: 'Roślina', w: .50, g: .50, h: 1.35, z: q => { q.tocz(0, 0, [[0, 0], [.13, 0], [.18, .36], [.18, .38], [.162, .38], [.158, .33], [0, .33]], 'donica', 22).wal(0, 0, .328, .345, .157, .157, 'ziemia', 18); const los = i => (Math.sin(i*127.1 + 3.3)*43758.5453 % 1 + 1) % 1; for (let i = 0; i < 26; i++) { const h = .36 + .28*(i/26), k = i*2.39996, r = .02 + .03*los(i); q.lisc([r*Math.cos(k), r*Math.sin(k), h], k, .26 + .16*los(i + 40) - .06*i/26, .085 + .03*los(i + 9), .28 + .34*(i/26) + .1*los(i + 70), i % 3 ? 'lisc' : 'lisc2'); } for (let i = 0; i < 3; i++) q.rura([.02*Math.cos(i*2.1), .02*Math.sin(i*2.1), .33], [.045*Math.cos(i*2.1), .045*Math.sin(i*2.1), .66], .008, 'ziemia', 6); } },
  osoba: {
    n: 'Osoba 175 cm', w: .50, g: .35, h: 1.75, z: q => {
      for (const s of [-1, 1]) { q.tocz(s*.09, .005, [[0, .02], [.045, .03], [.05, .1], [.062, .35], [.058, .48], [.078, .72], [.085, .86], [.06, .92]], 'osoba', 14).pud(s*.09 - .045, s*.09 + .045, -.17, .07, 0, .07, 'osoba', .025); q.rura([s*.205, 0, 1.38], [s*.24, -.01, 1.10], .043, 'osoba', 10).rura([s*.24, -.01, 1.10], [s*.235, -.07, .84], .035, 'osoba', 10); }
      q.tocz(0, 0, [[0, .82], [.15, .86], [.168, .94], [.148, 1.08], [.175, 1.28], [.19, 1.38], [.15, 1.45], [.06, 1.48], [.052, 1.53], [.07, 1.55], [.082, 1.62], [.08, 1.69], [.05, 1.74], [0, 1.75]], 'osoba', 22, .62);
    }
  }
};
export const KATALOG = ['stol2', 'okragly', 'stol4', 'krzeslo', 'hoker', 'blat', 'lawa', 'lada', 'witryna', 'roboczy', 'zlew', 'zmywarka', 'kuchnia', 'piec', 'szafa', 'regal', 'roslina', 'osoba'];
export const wymiar = (t, zwiezle) => { const c = v => Math.round(v*100); return zwiezle ? `${c(t.w)} × ${c(t.g)} × ${c(t.h)} cm` : `${c(t.w)} × ${c(t.g)} cm, wys. ${c(t.h)}`; };

// ---------------------------------------------------------------- gotowe układy: [typ, x, y, obrót co 45 stopni]

export const UKLADY = {
  bistro: {
    n: 'Bistro', kol: { sciany: 3, podloga: 1, sufit: 1 }, l: [
      ['witryna', 4.87, 3.02, 0], ['lada', 3.87, 3.045, 0], ['lada', 2.87, 3.045, 0], ['kuchnia', 5.02, 3.92, 6], ['roboczy', 4.02, 4.72, 0], ['zlew', .50, 4.77, 0], ['zmywarka', 1.32, 4.77, 0], ['szafa', .40, 3.72, 2],
      ['lawa', 5.11, .66, 6], ['lawa', 5.11, 1.86, 6], ['stol2', 4.53, .42, 0], ['stol2', 4.53, 1.24, 0], ['stol2', 4.53, 2.06, 0], ['krzeslo', 3.99, .42, 2], ['krzeslo', 3.99, 1.24, 2], ['krzeslo', 3.99, 2.06, 2],
      ['stol4', .92, 1.42, 2], ['krzeslo', .36, 1.14, 2], ['krzeslo', .36, 1.72, 2], ['krzeslo', 1.48, 1.14, 6], ['krzeslo', 1.48, 1.72, 6], ['roslina', .30, .30, 0], ['regal', 5.635, 5.90, 6]
    ]
  },
  kawiarnia: {
    n: 'Kawiarnia', kol: { sciany: 2, podloga: 5, sufit: 1 }, l: [
      ['witryna', 3.87, 3.25, 0], ['lada', 4.87, 3.275, 0], ['lada', 2.87, 3.275, 0], ['roboczy', 4.72, 4.72, 0], ['zmywarka', 3.78, 4.77, 0], ['zlew', .50, 4.77, 0], ['szafa', .40, 4.08, 2],
      ['blat', 3.86, .175, 0], ['hoker', 3.42, .50, 0], ['hoker', 3.86, .50, 0], ['hoker', 4.30, .50, 0], ['blat', 1.18, .175, 0], ['hoker', .86, .50, 0], ['hoker', 1.42, .50, 0],
      ['lawa', .26, 1.64, 2], ['lawa', .26, 2.84, 2], ['okragly', .82, 1.40, 0], ['okragly', .82, 2.14, 0], ['okragly', .82, 2.98, 0], ['krzeslo', 1.36, 1.40, 6], ['krzeslo', 1.36, 2.14, 6], ['krzeslo', 1.36, 2.98, 6],
      ['okragly', 4.62, 1.72, 0], ['krzeslo', 4.08, 1.72, 2], ['krzeslo', 5.12, 1.72, 6], ['roslina', 5.07, .30, 0], ['regal', 5.635, 5.90, 6]
    ]
  },
  wynos: {
    n: 'Na wynos', kol: { sciany: 1, podloga: 3, sufit: 3 }, l: [
      ['witryna', 4.87, 1.83, 0], ['lada', 3.87, 1.855, 0], ['lada', 2.87, 1.855, 0], ['lada', 1.87, 1.855, 0], ['kuchnia', 5.02, 3.92, 6], ['piec', 4.945, 3.02, 6], ['roboczy', 3.10, 3.32, 4], ['roboczy', 3.10, 4.02, 0], ['roboczy', 4.72, 4.72, 0],
      ['zmywarka', 3.80, 4.77, 0], ['zlew', .50, 4.77, 0], ['szafa', .40, 3.95, 2], ['szafa', .40, 3.25, 2], ['blat', 3.86, .175, 0], ['hoker', 3.55, .50, 0], ['hoker', 4.17, .50, 0], ['roslina', .35, .35, 0], ['regal', 5.635, 5.90, 6], ['regal', 4.90, 6.365, 0]
    ]
  }
};

// ---------------------------------------------------------------- materiał
const VERT = `
attribute vec3 kol, lD, lL; attribute vec4 par; attribute float ao;
varying vec3 vW, vN, vK, vD, vQ; varying vec4 vP; varying vec2 vU; varying float vA;
void main(){
  vec4 w = modelMatrix*vec4(position, 1.); vW = w.xyz; vN = mat3(modelMatrix)*normal; vU = uv; vK = kol; vP = par; vA = ao; vD = lD; vQ = lL;
  gl_Position = projectionMatrix*viewMatrix*w;
}`;
const FRAG = `
precision highp float;
uniform sampler2D tD, tK; varying vec3 vN, vK, vD, vQ; varying vec4 vP; varying vec2 vU; varying float vA;
${GLSL_WYJSCIE}
${GLSL_SWIATLO}
void main(){
  vec3 al = vK; if (vP.x > 1.5) al *= texture2D(tK, vU*1.1).rgb; else if (vP.x > .5) al *= texture2D(tD, vU*vec2(1., 2.)).rgb;
  vec3 N = normalize(vN); if (!gl_FrontFacing) N = -N;
  gl_FragColor = vec4(wyjscie(swiec(al, (vD*uD + vQ*uL)*vA, N, vP.y, vP.z, vP.w)), 1.);
}`;
const FRAG_SZKLO = `
precision highp float;
varying vec3 vN, vD, vQ;
${GLSL_WYJSCIE}
${GLSL_SWIATLO}
void main(){ vec3 N = normalize(vN); if (!gl_FrontFacing) N = -N; gl_FragColor = vec4(wyjscie(swiec(vec3(0.), vD*uD + vQ*uL, N, .05, 1.2, 0.)), .10); }`;
const VERT_SZKLO = `attribute vec3 lD, lL; varying vec3 vW, vN, vD, vQ; void main(){ vec4 w = modelMatrix*vec4(position, 1.); vW = w.xyz; vN = mat3(modelMatrix)*normal; vD = lD; vQ = lL; gl_Position = projectionMatrix*viewMatrix*w; }`;

const OSM = Math.PI/4, PAMIEC = 'spacer-uklad';
const naloz = (a, b) => {       // czy dwa obrócone prostokąty zachodzą na siebie o więcej niż 1,5 cm
  for (const q of [a, b]) for (const k of [0, 1]) { const c = Math.cos(q.k + k*Math.PI/2), s = Math.sin(q.k + k*Math.PI/2), r = p => Math.abs(Math.cos(p.k)*c + Math.sin(p.k)*s)*p.w/2 + Math.abs(-Math.sin(p.k)*c + Math.cos(p.k)*s)*p.g/2; if (Math.abs((a.x - b.x)*c + (a.y - b.y)*s) > r(a) + r(b) - .015) return false; }
  return true;
};

export class Meble {
  constructor(sc, ruch, nak, zmiana, dane) {
    this.s = sc; this.r = ruch; this.nak = nak; this.zmiana = zmiana; this.dane = dane; this.w = sc.i.wym; this.L = []; this.hist = []; this.typy = {}; this.wyb = null; this.naZmiane = null; this.naWybor = null;
    this.g = new THREE.Group(); this.g.visible = false; sc.sc.add(this.g); this.ray = new THREE.Raycaster(); this.ciagnij = { start: ev => this.chwyc(ev), ruch: (ev, c) => this.ciag(ev, c), koniec: c => this.pusc(c) };
    const m = (z, v, f, o) => new THREE.ShaderMaterial({ vertexShader: v, fragmentShader: f, side: THREE.DoubleSide, uniforms: { ...wsp, ...sc.uniformyOdbic(z), tD: { value: sc.tex.dab_m }, tK: { value: sc.tex.lastryko } }, ...o });
    this.mat = {}; for (const z of ['g', 'z']) this.mat[z] = [m(z, VERT, FRAG), m(z, VERT_SZKLO, FRAG_SZKLO, { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor })];
    this.matC = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { c: { value: null }, gr: { value: new THREE.Vector4(this.w.W, this.w.D, this.w.DS, this.w.XE) } }, vertexShader: 'varying vec2 u; varying vec3 w; void main(){ u = uv; vec4 q = modelMatrix*vec4(position,1.); w = q.xyz; gl_Position = projectionMatrix*viewMatrix*q; }',
      fragmentShader: 'precision highp float; uniform sampler2D c; uniform vec4 gr; varying vec2 u; varying vec3 w; void main(){ if (w.x < 0. || w.y < -.1 || w.y < gr.y + .05 && w.x > gr.x || w.x > gr.w) discard; gl_FragColor = vec4(0., 0., 0., texture2D(c, u).r*.92); }'
    });
    const ob = this.obr = new THREE.Group(), mo = this.matO = new THREE.MeshBasicMaterial({ color: 0xf0a6c5 }); ob.visible = false; sc.sc.add(ob); for (let i = 0; i < 4; i++) ob.add(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), mo));
    this.odl = [0, 1, 2, 3].map(() => { const g = new THREE.Group(), p = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), nak.matL), a = new THREE.Mesh(p.geometry, nak.matL), b = new THREE.Mesh(p.geometry, nak.matL); g.add(p, a, b); g.visible = false; sc.sc.add(g); const z = nak.znak('zw', [0, 0, .02], { gr: 'odstep', st: 'BC' }); return { g, p, a, b, z }; });
  }
  // --- modele i światło
  typ(t) {
    if (this.typy[t]) return this.typy[t];
    const T = TYPY[t], q = new Model(); T.z(q); const [ao, cien] = cieniuj(q, T.w, T.g), B = (a, n) => new THREE.BufferAttribute(a instanceof Float32Array ? a : new Float32Array(a), n), kol = new Float32Array(q.ile*3), par = new Float32Array(q.ile*4), c = {};
    q.m.forEach((m, i) => { const [k, ...r] = MAT[m]; kol.set((c[m] ||= new THREE.Color(k).toArray()), 3*i); par.set(r, 4*i); });
    const d = new THREE.DataTexture(Uint8Array.from(cien, v => Math.min(255, v*255)), SZER, SZER, THREE.RedFormat); d.minFilter = d.magFilter = THREE.LinearFilter; d.unpackAlignment = 1; d.needsUpdate = true; const mc = this.matC.clone(); mc.uniforms.c.value = d; mc.uniforms.gr.value = this.matC.uniforms.gr.value;
    const o = { p: q.p, n: q.n, at: { position: B(q.p, 3), normal: B(q.n, 3), uv: B(q.u, 2), kol: B(kol, 3), par: B(par, 4), ao: B(ao, 1) }, idx: new THREE.BufferAttribute(new Uint16Array(q.i), 1), mc, cg: new THREE.PlaneGeometry(T.w + 2*ZAPAS, T.g + 2*ZAPAS) };
    if (q.sz.length) { const p = [], n = [], i = []; for (const [a, b, e, f] of q.sz) { const k = p.length/3, N = jed(wek(rozn(b, a), rozn(e, a))); p.push(...a, ...b, ...e, ...f); for (let j = 0; j < 4; j++) n.push(...N); i.push(k, k + 1, k + 2, k, k + 2, k + 3); } o.sz = { p, n, at: { position: B(p, 3), normal: B(n, 3) }, idx: i }; }
    return this.typy[t] = o;
  }
  siatka(a, idx) { const g = new THREE.BufferGeometry(); for (const k in a) g.setAttribute(k, a[k]); g.setIndex(idx); const n = a.position.count; for (const k of ['lD', 'lL']) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(n*3), 3).setUsage(THREE.DynamicDrawUsage)); return g; }
  wczytaj() { return this.wcz ||= this.dane().then(s => { this.so = s; }).catch(e => { this.wcz = null; throw e; }); }
  przygotuj() {                 // modele liczone po jednym, żeby nie zatrzymywać obrazu
    return this.gotowe ||= (async () => { await this.wczytaj(); for (const t of KATALOG) { this.typ(t); await new Promise(q => setTimeout(q, 12)); } })().catch(e => { this.gotowe = null; throw e; });
  }
  oswietl(m) {
    const S = this.so, D = S[this.stanS + '_dzien'], Q = S[this.stanS + '_lampy'], nx = S.x.length, ny = S.y.length, nz = S.z.length, T = this.typ(m.typ), c = Math.cos(m.o*OSM), s = Math.sin(m.o*OSM), kl = (v, n) => Math.min(n - 1.001, Math.max(0, v));
    const z = m.y > this.w.D + .06, n = this.s.i.nas, fD = z ? n[this.stanS + '_dzien'].zaplecze/n[this.stanS + '_dzien'].kuchnia : 1, fL = z ? n[this.stanS + '_lampy'].zaplecze/n[this.stanS + '_lampy'].kuchnia : 1;
    for (const [me, P, N] of [[m.me, T.p, T.n], ...(m.sz ? [[m.sz, T.sz.p, T.sz.n]] : [])]) {
      const a = me.geometry.attributes.lD, b = me.geometry.attributes.lL, A = a.array, B = b.array;
      for (let k = 0; k < P.length; k += 3) {
        const x = m.x + P[k]*c - P[k + 1]*s, y = m.y + P[k]*s + P[k + 1]*c, h = P[k + 2], u = N[k]*c - N[k + 1]*s, v = N[k]*s + N[k + 1]*c, w = N[k + 2];
        const gx = kl((x - S.x[0])/(S.x[1] - S.x[0]), nx), gy = kl((y - S.y[0])/(S.y[1] - S.y[0]), ny); let iz = 0; while (iz < nz - 2 && h > S.z[iz + 1]) iz++; const tz = Math.min(1, Math.max(0, (h - S.z[iz])/(S.z[iz + 1] - S.z[iz]))), ix = gx | 0, iy = gy | 0, tx = gx - ix, ty = gy - iy;
        const F = [u > 0 ? 0 : 1, v > 0 ? 2 : 3, w > 0 ? 4 : 5], W = [u*u, v*v, w*w]; let r0 = 0, r1 = 0, r2 = 0, q0 = 0, q1 = 0, q2 = 0;
        for (let e = 0; e < 8; e++) { const f = (e & 1 ? tx : 1 - tx)*(e & 2 ? ty : 1 - ty)*(e & 4 ? tz : 1 - tz); if (f < 1e-4) continue; const o = (((iz + (e >> 2))*ny + iy + (e >> 1 & 1))*nx + ix + (e & 1))*18; for (let j = 0; j < 3; j++) { const g = f*W[j], i = o + F[j]*3; r0 += g*D[i]; r1 += g*D[i + 1]; r2 += g*D[i + 2]; q0 += g*Q[i]; q1 += g*Q[i + 1]; q2 += g*Q[i + 2]; } }
        A[k] = r0*fD; A[k + 1] = r1*fD; A[k + 2] = r2*fD; B[k] = q0*fL; B[k + 1] = q1*fL; B[k + 2] = q2*fL;
      }
      a.needsUpdate = b.needsUpdate = true;
    }
  }
  postaw(m) {                   // położenie, światło i materiał zgodny z pomieszczeniem
    const z = m.y > this.w.D + .06 ? 'z' : 'g'; m.gr.position.set(m.x, m.y, 0); m.gr.rotation.z = m.o*OSM; m.me.material = this.mat[z][0]; if (m.sz) m.sz.material = this.mat[z][1]; this.oswietl(m); m.gr.updateMatrixWorld(true);
  }
  wstaw({ typ, x, y, o }) {
    const T = this.typ(typ), m = { typ, x, y, o, gr: new THREE.Group() }; m.me = new THREE.Mesh(this.siatka(T.at, T.idx), this.mat.g[0]); m.me.userData.m = m; m.gr.add(m.me); if (T.sz) { m.sz = new THREE.Mesh(this.siatka(T.sz.at, T.sz.idx), this.mat.g[1]); m.sz.renderOrder = 4; m.gr.add(m.sz); }
    const c = new THREE.Mesh(T.cg, T.mc); c.position.z = .004; c.renderOrder = 1.5; m.gr.add(c); this.g.add(m.gr); this.L.push(m); this.postaw(m); return m;
  }
  zdejmij(m) { this.g.remove(m.gr); m.me.geometry.dispose(); m.sz?.geometry.dispose(); this.L = this.L.filter(q => q !== m); if (this.wyb === m) this.wybierz(null); }
  // --- stan listy, cofanie, zapis
  spis() { return this.L.map(m => [m.typ, +m.x.toFixed(3), +m.y.toFixed(3), m.o]); }
  zapisz() { this.hist.push(JSON.stringify(this.spis())); if (this.hist.length > 40) this.hist.shift(); }
  gotoweZmiany() { const s = JSON.stringify(this.spis()); try { localStorage.setItem(PAMIEC, s); } catch { /* pamięć przeglądarki bywa zablokowana */ } this.naZmiane?.(); this.zmiana(); }
  zapamietane() { try { const l = JSON.parse(localStorage.getItem(PAMIEC)); return Array.isArray(l) ? l.filter(q => TYPY[q[0]]) : []; } catch { return []; } }
  ustaw(l) { while (this.L.length) this.zdejmij(this.L[0]); for (const [typ, x, y, o] of l) if (TYPY[typ]) this.wstaw({ typ, x, y, o }); this.chowaj(); this.gotoweZmiany(); }
  uklad(k) { this.zapisz(); this.ustaw(UKLADY[k].l); }
  wyczysc() { if (!this.L.length) return; this.zapisz(); this.ustaw([]); }
  cofnij() { const s = this.hist.pop(); if (s) this.ustaw(JSON.parse(s)); }
  przeszkodyChodu() { return this.widoczne().map(m => ({ ...this.prost(m), r: TYPY[m.typ].siada ? .05 : .15 })); }
  widoczne() { return this.L.filter(m => !m.ukr); }
  chowaj() { for (const m of this.L) { m.ukr = this.zZabudowa(m); m.gr.visible = !m.ukr; } if (this.wyb?.ukr) this.wybierz(null); }   // przy obecnej zabudowie znika to, co by w nią weszło
  miejsca() { return this.widoczne().reduce((s, m) => s + (TYPY[m.typ].miejsca || 0), 0); }
  stan(t) { this.stanS = t === 'C' ? 'C' : 'B'; this.g.visible = t !== 'A'; if (t === 'A') this.wybierz(null); else if (this.so) { for (const m of this.L) this.postaw(m); this.chowaj(); } this.nak.kiedy = 0; }
  // --- geometria ustawienia
  polowy(m) { const T = TYPY[m.typ], c = Math.abs(Math.cos(m.o*OSM)), s = Math.abs(Math.sin(m.o*OSM)); return [(T.w*c + T.g*s)/2, (T.w*s + T.g*c)/2]; }
  pokoj(y) { const w = this.w; return y < (w.D + w.DS)/2 ? [0, w.W, 0, w.D] : [w.XW, w.XE, w.DS, w.DN]; }
  stale() { return this.stanS === 'B' ? this.s.i.zaj || [] : []; }   // ścianki, lada i wyposażenie, które zostaje: [x0, x1, y0, y1]
  prost(m) { const T = TYPY[m.typ]; return { x: m.x, y: m.y, w: T.w, g: T.g, k: m.o*OSM }; }
  pomijaj(a, b) { const A = TYPY[a.typ], B = TYPY[b.typ]; return A.siada && B.blat || B.siada && A.blat; }
  zderzenia(m) { const p = this.prost(m); return this.widoczne().some(q => q !== m && !this.pomijaj(m, q) && naloz(p, this.prost(q))) || this.zZabudowa(m); }
  zZabudowa(m) { const p = this.prost(m); return this.stale().some(([a, b, c, d]) => naloz(p, { x: (a + b)/2, y: (c + d)/2, w: b - a, g: d - c, k: 0 })); }
  przeszkody(m) { const o = this.stale().map(([x0, x1, y0, y1]) => ({ x0, x1, y0, y1 })); for (const q of this.widoczne()) { if (q === m || this.pomijaj(m, q) || TYPY[q.typ].siada && !TYPY[m.typ].siada) continue; const [a, b] = this.polowy(q); o.push({ x0: q.x - a, x1: q.x + a, y0: q.y - b, y1: q.y + b, m: q }); } return o; }
  dosun(m, x, y) {              // trzyma mebel w pomieszczeniu, przyciąga do ścian i do sąsiadów
    const [x0, x1, y0, y1] = this.pokoj(y), T = TYPY[m.typ];
    if (T.tyl && !m.reczny) { const d = T.g/2 + .16, K = [[y1 - y, 0], [x - x0, 2], [y - y0, 4], [x1 - x, 6]].filter(q => q[0] < d).sort((a, b) => a[0] - b[0])[0]; if (K) m.o = K[1]; }
    const [a, b] = this.polowy(m), zl = (v, l, h) => l > h ? (l + h)/2 : Math.min(h, Math.max(l, v)), P = this.przeszkody(m); let nx = zl(x, x0 + a, x1 - a), ny = zl(y, y0 + b, y1 - b);
    const S = (v, kand, e) => { let n = v, d = e; for (const k of kand) if (Math.abs(k - v) < d) { d = Math.abs(k - v); n = k; } return n; };
    const kx = [x0 + a, x1 - a], ky = [y0 + b, y1 - b]; for (const q of P) { if (ny + b > q.y0 + .03 && ny - b < q.y1 - .03) kx.push(q.x0 - a, q.x1 + a); if (nx + a > q.x0 + .03 && nx - a < q.x1 - .03) ky.push(q.y0 - b, q.y1 + b); }
    nx = S(nx, kx, .055); ny = S(ny, ky, .055);
    for (const q of P) { if (Math.abs(q.x0 - a - nx) < .02 || Math.abs(q.x1 + a - nx) < .02) ny = S(ny, [q.y0 + b, q.y1 - b], .045); if (Math.abs(q.y0 - b - ny) < .02 || Math.abs(q.y1 + b - ny) < .02) nx = S(nx, [q.x0 + a, q.x1 - a], .045); }
    m.x = zl(nx, x0 + a, x1 - a); m.y = zl(ny, y0 + b, y1 - b);
  }
  // --- dodawanie i edycja
  dodaj(typ) {
    this.zapisz(); const r = this.r, gora = r.tryb === 'gora', x0 = gora ? r.g.cx : r.x, y0 = gora ? Math.min(r.g.cy, 4) : r.y, o = gora ? 0 : ((Math.round((r.yaw - Math.PI/2)/(Math.PI/2))*2) % 8 + 8) % 8, m = this.wstaw({ typ, x: x0, y: y0, o }), c = Math.cos(r.yaw), s = Math.sin(r.yaw); let naj = null;
    const L = gora ? [0, .5, 1, 1.5, 2, 2.6].flatMap(d => [0, 1, 2, 3, 4, 5, 6, 7].map(k => [d*Math.cos(k*OSM), d*Math.sin(k*OSM)])) : [1.7, 2.1, 1.4, 2.6, 3.1].flatMap(d => [0, .45, -.45, .9, -.9, 1.4, -1.4].map(b => [c*d - s*b, s*d + c*b]));
    for (const [dx, dy] of L) { m.o = o; const X = x0 + dx, Y = y0 + dy; if (!gora && (Y > this.w.D) !== (y0 > this.w.D)) continue; this.dosun(m, X, Y); const u = Math.hypot(m.x - X, m.y - Y); if (u < .5 && (gora || Math.hypot(m.x - r.x, m.y - r.y) > .9) && !this.zderzenia(m)) { naj = [m.x, m.y, m.o]; break; } naj ||= [m.x, m.y, m.o]; }
    [m.x, m.y, m.o] = naj; this.postaw(m); this.wybierz(m); this.gotoweZmiany(); return m;
  }
  obroc() { const m = this.wyb; if (!m) return; this.zapisz(); m.reczny = true; m.o = (m.o + 1) % 8; this.dosun(m, m.x, m.y); this.postaw(m); this.wybierz(m); this.gotoweZmiany(); }
  kopiuj() { const m = this.wyb; if (!m) return; this.zapisz(); const n = this.wstaw({ typ: m.typ, x: m.x, y: m.y, o: m.o }), [a, b] = this.polowy(m); n.reczny = true; let ok = false; for (const [dx, dy] of [[2*a, 0], [-2*a, 0], [0, 2*b], [0, -2*b], [2*a + .3, 0], [-2*a - .3, 0], [0, 2*b + .3], [0, -2*b - .3]]) { this.dosun(n, m.x + dx, m.y + dy); if (Math.hypot(n.x - m.x, n.y - m.y) > .1 && !this.zderzenia(n)) { ok = true; break; } } if (!ok) this.dosun(n, m.x + .25, m.y + .25); this.postaw(n); this.wybierz(n); this.gotoweZmiany(); }
  usun() { const m = this.wyb; if (!m) return; this.zapisz(); this.zdejmij(m); this.gotoweZmiany(); }
  wybierz(m) {
    const inny = m !== this.wyb; this.wyb = m; this.obr.visible = !!m; for (const q of this.odl) { q.g.visible = false; q.z.ukryty = true; }
    if (m) {
      const T = TYPY[m.typ], g = .014, z = .012, zle = this.zderzenia(m); this.matO.color.set(zle ? 0xff3b30 : 0xf0a6c5); this.obr.position.set(m.x, m.y, z); this.obr.rotation.z = m.o*OSM;
      [[0, -T.g/2 - .03, T.w + .06 + g, g], [0, T.g/2 + .03, T.w + .06 + g, g], [-T.w/2 - .03, 0, g, T.g + .06 + g], [T.w/2 + .03, 0, g, T.g + .06 + g]].forEach(([x, y, a, b], i) => { const o = this.obr.children[i]; o.position.set(x, y, 0); o.scale.set(a, b, .012); });
      const [a, b] = this.polowy(m), [x0, x1, y0, y1] = this.pokoj(m.y); let D = [m.x - a - x0, x1 - m.x - a, m.y - b - y0, y1 - m.y - b];
      for (const q of this.przeszkody(m)) { if (q.y0 < m.y + b - .02 && q.y1 > m.y - b + .02) { if (q.x1 <= m.x - a + .02) D[0] = Math.min(D[0], m.x - a - q.x1); if (q.x0 >= m.x + a - .02) D[1] = Math.min(D[1], q.x0 - m.x - a); } if (q.x0 < m.x + a - .02 && q.x1 > m.x - a + .02) { if (q.y1 <= m.y - b + .02) D[2] = Math.min(D[2], m.y - b - q.y1); if (q.y0 >= m.y + b - .02) D[3] = Math.min(D[3], q.y0 - m.y - b); } }
      D.forEach((d, i) => { const q = this.odl[i]; if (d < .06) return; const [ux, uy] = [[-1, 0], [1, 0], [0, -1], [0, 1]][i], s = ux ? a : b, X = m.x + ux*(s + d/2), Y = m.y + uy*(s + d/2), gr = .012; q.g.visible = true; q.p.position.set(X, Y, z); q.p.scale.set(ux ? d : gr, uy ? d : gr, gr); for (const [e, k] of [[q.a, -1], [q.b, 1]]) { e.position.set(X + ux*k*d/2, Y + uy*k*d/2, z); e.scale.set(ux ? gr : .12, uy ? gr : .12, gr); } q.z.p.set(X, Y, .02); q.z.ukryty = false; q.z.e.textContent = zl(d) + ' m'; });
    }
    this.nak.kiedy = 0; if (inny) this.naWybor?.(m); this.zmiana();
  }
  // --- palec
  trafienie(ray, maks = 60) {   // najpierw dokładnie w bryłę, potem w obrys mebla
    const W = this.widoczne(); if (!this.g.visible || !W.length) return null; ray.far = maks; const h = ray.intersectObjects(W.map(m => m.me), false)[0]; if (h) return { m: h.object.userData.m, d: h.distance, p: h.point };
    let n = null; for (const m of W) { const T = TYPY[m.typ], b = new THREE.Box3(new THREE.Vector3(-T.w/2, -T.g/2, 0), new THREE.Vector3(T.w/2, T.g/2, T.h)), M = m.gr.matrixWorld.clone().invert(), p = ray.ray.clone().applyMatrix4(M).intersectBox(b, new THREE.Vector3()); if (p) { p.applyMatrix4(m.gr.matrixWorld); const d = p.distanceTo(ray.ray.origin); if (d < maks && (!n || d < n.d)) n = { m, d, p, luz: true }; } } return n;
  }
  promien(x, y) { this.ray.setFromCamera(new THREE.Vector2(x/this.r.w*2 - 1, 1 - y/this.r.h*2), this.r.k); return this.ray; }
  podloga(x, y) { const o = this.promien(x, y).ray, t = o.direction.z < -.02 ? -o.origin.z/o.direction.z : 99; return o.at(Math.min(t, 9), new THREE.Vector3()); }
  chwyc(ev) {                   // w środku lokalu przesuwa się tylko mebel zaznaczony wcześniej, w widoku z góry każdy
    if (!this.g.visible) return null; const h = this.trafienie(this.promien(ev.clientX, ev.clientY)), f = this.podloga(ev.clientX, ev.clientY); let m = this.wyb;
    if (m && h?.m !== m) { const [a, b] = this.polowy(m); if (Math.abs(f.x - m.x) > a + .08 || Math.abs(f.y - m.y) > b + .08) m = null; } if (!m && this.wprost?.()) m = h?.m; if (!m) return null;
    const v = new THREE.Vector3(m.x, m.y, 0).project(this.r.k); return { m, x: ev.clientX, y: ev.clientY, sx: (v.x*.5 + .5)*this.r.w, sy: (.5 - v.y*.5)*this.r.h, przed: JSON.stringify(this.spis()) };
  }
  ciag(ev, c) { const f = this.podloga(c.sx + ev.clientX - c.x, c.sy + ev.clientY - c.y); this.dosun(c.m, f.x, f.y); this.postaw(c.m); this.wybierz(c.m); this.naRuch?.(); }
  przesun(dx, dy) { const m = this.wyb; if (!m) return; this.zapisz(); m.reczny = true; const [a, b] = this.polowy(m), [x0, x1, y0, y1] = this.pokoj(m.y); m.x = Math.min(x1 - a, Math.max(x0 + a, m.x + dx)); m.y = Math.min(y1 - b, Math.max(y0 + b, m.y + dy)); this.postaw(m); this.wybierz(m); this.gotoweZmiany(); }
  pusc(c) { if (JSON.stringify(this.spis()) !== c.przed) { this.hist.push(c.przed); this.gotoweZmiany(); } }
}
