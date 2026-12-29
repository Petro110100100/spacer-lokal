// Znaki nad widokiem: linie wymiarowe, punkty instalacji, nazwy pomieszczeń i miarka.
import * as THREE from 'three';
import { zl, m2, nb, pokoje } from './plan.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

export function punkty(w) {     // to, co widać na zdjęciach i filmach
  return [
    { n: 'Rozdzielnia elektryczna', o: 'Skrzynka na ścianie zaplecza, środek ok. 1,6 m nad podłogą.', p: [3.725, w.DN - .09, 1.62], z: [3.55, 5.62] },
    { n: 'Woda i odpływ w kuchni', o: 'Zlew z baterią przy lewej ścianie i mała umywalka w rogu.', p: [.36, 4.60, 1.02], z: [1.35, 4.15] },
    { n: 'Okap z wyciągiem', o: 'Okap ok. 1,9 m długości, rura ok. 16 cm wchodzi w sufit.', p: [4.86, 3.92, 2.22], z: [3.05, 3.75], st: 'AB' },
    { n: 'WC', o: 'Miska i umywalka. Na lewej ścianie dwie rury grzewcze.', p: [.95, 6.05, .75], z: [1.45, 5.55] },
    { n: 'Drugie wyjście', o: `Stalowe drzwi w zapleczu, ok. ${zl(w.sdx1 - w.sdx0)} × ${zl(w.sdh)} m.`, p: [2.82, w.DN - .02, 1.3], z: [2.85, 5.62] },
    { n: 'Ścianki działowe', o: `Dwie ścianki między salą a kuchnią, wysokie na ok. ${zl(w.eh)} m. Nie sięgają sufitu.`, p: [4.55, w.ey - .01, 2.05], z: [3.6, 1.15], st: 'AB' },
    { n: 'Sufit z płyt 60 × 60 cm', o: 'Sufit na stalowej siatce, wysokość ok. 3,04 m.', p: [3.93, 1.62, w.H - .01], z: [2.6, .8] },
    { n: 'Witryna z drzwiami', o: `Szerokość ${zl(w.ox1 - w.ox0)} m, szyby od ${zl(w.sill)} do ${zl(w.ot)} m. Drzwi wejściowe ok. ${zl(w.dxb - w.dxa)} m w ościeżnicy.`, p: [3.55, -.15, 1.55], z: [2.6, 1.9] }
  ];
}
const GNIAZDA = w => [[w.W - .02, .51, .285], [.02, .505, .36], [.02, 2.80, 1.17], [w.W - .02, 4.67, .25], [3.43, w.DN - .02, 1.22], [4.31, w.DN - .02, 1.24]];

function wymiary(w) {           // [od, do, opis, stany, strefa]
  const e = .012;
  return [
    [[0, 1.42, e], [w.W, 1.42, e], zl(w.W) + ' m'], [[1.27, 0, e], [1.27, w.D, e], zl(w.D) + ' m'], [[w.W - .015, 1.98, 0], [w.W - .015, 1.98, w.H], 'wys. ' + zl(w.H) + ' m'],
    [[w.ox0, .012, 2.50], [w.ox1, .012, 2.50], 'witryna ' + zl(w.ox1 - w.ox0) + ' m'], [[w.ox1 + .10, .012, w.sill], [w.ox1 + .10, .012, w.ot], zl(w.ot - w.sill) + ' m'], [[w.ox1 + .10, .012, 0], [w.ox1 + .10, .012, w.sill], zl(w.sill) + ' m'],
    [[w.dxa, .10, e], [w.dxb, .10, e], 'drzwi ' + zl(w.dxb - w.dxa) + ' m'],
    [[w.dx0, w.D - .015, w.dh + .11], [w.dx1, w.D - .015, w.dh + .11], zl(w.dx1 - w.dx0) + ' m'], [[w.dx1 + .17, w.D - .015, 0], [w.dx1 + .17, w.D - .015, w.dh], zl(w.dh) + ' m'],
    [[1.63, 2.35, 1.055], [3.68, 2.35, 1.055], 'lada 2,05 m', 'AB'], [[w.px, 2.72, e], [1.70, 2.72, e], 'przejście ' + zl(.76) + ' m', 'AB'], [[w.ex + .02, w.ey - .012, 0], [w.ex + .02, w.ey - .012, w.eh], 'ścianka ' + zl(w.eh) + ' m', 'AB'],
    [[w.XW, 5.92, e], [w.XE, 5.92, e], zl(w.XE - w.XW) + ' m'], [[3.42, w.DS, e], [3.42, w.DN, e], zl(w.DN - w.DS) + ' m'], [[w.sdx0, w.DN - .035, w.sdh + .05], [w.sdx1, w.DN - .035, w.sdh + .05], zl(w.sdx1 - w.sdx0) + ' m'],
    [[0, 5.62, e], [w.XV, 5.62, e], zl(w.XV) + ' m'], [[1.72, w.DS, e], [1.72, w.DN, e], zl(w.DN - w.DS) + ' m']
  ];
}

export class Nakladki {
  constructor(scena, ruch, el, zmiana) {
    this.s = scena; this.r = ruch; this.el = el; this.zmiana = zmiana; this.w = scena.i.wym; this.tryb = null; this.znaki = []; this.ray = new THREE.Raycaster(); this.kiedy = 0; this.v = new THREE.Vector3();
    this.matL = new THREE.MeshBasicMaterial({ color: 0xffffff }); this.matK = new THREE.MeshBasicMaterial({ color: 0x14181c }); this.matM = new THREE.MeshBasicMaterial({ color: 0xffc94d, depthTest: false, transparent: true });
    this.gw = new THREE.Group(); this.gm = new THREE.Group(); this.gw.visible = this.gm.visible = false; scena.sc.add(this.gw, this.gm);
    this.gr = 'brak'; this.pokoje = pokoje(this.w); this.punkty = punkty(this.w); this.zrobWymiary(); this.zrobPunkty(); this.zrobPokoje(); this.miara = [];
    this.cel = new THREE.Mesh(new THREE.RingGeometry(.13, .17, 40), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false })); this.cel.position.z = .02; this.cel.visible = false; scena.sc.add(this.cel);
  }
  linia(a, b, mat, gr = .012) {
    const A = V(...a), B = V(...b), d = B.clone().sub(A), L = d.length(), g = new THREE.Group(); d.normalize();
    const m = (len, g1, g2, p, q, mt) => { const o = new THREE.Mesh(new THREE.BoxGeometry(len, g1, g2), mt); o.position.copy(p); o.quaternion.copy(q); g.add(o); };
    const Q = new THREE.Quaternion().setFromUnitVectors(V(1, 0, 0), d), sr = A.clone().add(B).multiplyScalar(.5);
    m(L, gr, gr, sr, Q, mat); const pop = Math.abs(d.z) > .7 ? V(Math.abs(A.x - this.w.W) < .1 || A.x < .1 ? 0 : 1, Math.abs(A.x - this.w.W) < .1 || A.x < .1 ? 1 : 0, 0) : Math.abs(A.z) < .1 ? V(-d.y, d.x, 0) : V(0, 0, 1), Qt = new THREE.Quaternion().setFromUnitVectors(V(1, 0, 0), pop);
    for (const p of [A, B]) m(.13, gr, gr, p, Qt, mat); return g;
  }
  znak(kl, p, o = {}) { const e = document.createElement(o.guzik ? 'button' : 'div'); e.className = kl; if (o.guzik) e.type = 'button'; this.el.append(e); const z = { e, p: V(...p), ...o }; this.znaki.push(z); return z; }
  zrobWymiary() {
    for (const [a, b, t, st] of wymiary(this.w)) {
      const g = this.linia(a, b, this.matL); g.userData.st = st || 'ABC'; this.gw.add(g);
      const z = this.znak('zw', a.map((v, i) => (v + b[i])/2), { gr: 'wymiary', st: st || 'ABC', zas: true }); z.e.textContent = nb(t);
    }
  }
  zrobPunkty() {
    this.punkty.forEach((q, i) => { const z = this.znak('zp', q.p, { gr: 'media', st: q.st || 'ABC', guzik: true, zas: true, i }), s = document.createElement('span'); s.textContent = i + 1; z.e.append(s); z.e.tabIndex = -1; z.e.setAttribute('aria-label', q.n); z.e.onclick = () => this.wybrano?.(i); q.z3 = z; });
    for (const p of GNIAZDA(this.w)) { const z = this.znak('zp maly', p, { gr: 'media', st: 'ABC', zas: true }); z.e.append(document.createElement('span')); z.e.style.pointerEvents = 'none'; }
  }
  zrobPokoje() { for (const p of this.pokoje) { const z = this.znak('zw pokoj', [(p.x0 + p.x1)/2, (p.y0 + p.y1)/2 + (p.id === 'kuchnia' ? .1 : 0), p.y0 > 5 ? 2.2 : .9], { gr: 'gora', st: 'ABC' }); z.e.append(p.nazwa, document.createElement('br')); const s = document.createElement('span'); s.textContent = m2(p.pow); s.style.fontWeight = 400; z.e.append(s); } }
  ustaw(tryb) { this.tryb = tryb; this.gw.visible = tryb === 'wymiary'; this.kiedy = 0; this.zmiana(); }
  wybierz(i) { this.punkty.forEach((q, j) => q.z3.e.classList.toggle('wybr', j === i)); }
  // --- miarka
  miarkaStart(tak) { this.mier = tak; this.czyscMiarke(); }
  czyscMiarke() { this.miara = []; this.gm.clear(); this.gm.visible = false; if (this.mz) { this.mz.e.remove(); this.znaki = this.znaki.filter(z => z !== this.mz); this.mz = null; } this.zmiana(); }
  zlap(p) { const w = this.w, q = p.clone(), S = (v, ...a) => { for (const c of a) if (Math.abs(v - c) < .055) return c; return v; }; if (p.y < w.D + .06) { q.x = S(q.x, 0, w.W); q.y = S(q.y, 0, w.D); q.z = S(q.z, 0, w.H); } else { q.x = S(q.x, 0, w.XV, w.XW, w.XE); q.y = S(q.y, w.DS, w.DN); q.z = S(q.z, 0, w.HZ); } return q; }
  miarkaPunkt(p) {
    if (this.miara.length > 1) this.czyscMiarke(); const q = this.zlap(p); this.miara.push(q); this.gm.visible = true;
    const k = new THREE.Mesh(new THREE.SphereGeometry(.022, 16, 12), this.matM); k.position.copy(q); k.renderOrder = 20; this.gm.add(k); let d = null;
    if (this.miara.length > 1) { const [a, b] = this.miara; d = a.distanceTo(b); const g = this.linia(a.toArray(), b.toArray(), this.matM, .009); g.traverse(o => o.renderOrder = 20); this.gm.add(g); this.mz = this.znak('zw', a.clone().add(b).multiplyScalar(.5).toArray(), { gr: '*', st: 'ABC' }); this.mz.e.textContent = zl(d) + '\u00a0m'; this.kiedy = 0; }
    this.zmiana(); return d;
  }
  pokazCel(x, y) { this.cel.position.set(x, y, .02); this.cel.visible = true; this.celT = 1; }
  // --- odświeżanie położenia w każdej klatce, zasłanianie co chwilę
  odswiez(dt, teraz, ruch) {
    if (this.celT > 0) { this.celT = Math.max(0, this.celT - dt*1.3); this.cel.material.opacity = Math.min(1, this.celT*1.6)*.85; this.cel.scale.setScalar(1 + (1 - this.celT)*.5); if (!this.celT) this.cel.visible = false; }
    const k = this.r.k, W = this.r.w, H = this.r.h, st = this.s.stan, gora = this.r.tryb === 'gora', akt = gora ? (this.tryb || 'gora') : this.tryb, licz = teraz - this.kiedy > (ruch ? 260 : 90); if (licz) this.kiedy = teraz;
    for (const g of this.gw.children) g.visible = g.userData.st.includes(st);
    const zaj = [], okno = this.okno?.() || [0, 0, W, H];
    for (const z of this.znaki) {
      let ok = (z.gr === akt || z.gr === '*' || z.gr === 'odstep' && !z.ukryty) && z.st.includes(st) && this.r.tryb !== 'foto' && !(z.gr === 'gora' && this.bezNazw); const v = this.v.copy(z.p).project(k);
      if (ok) ok = v.z < 1 && Math.abs(v.x) < .97 && Math.abs(v.y) < .97;
      if (ok && z.zas) { if (licz) { const d = z.p.clone().sub(k.position), L = d.length(); this.ray.set(k.position, d.normalize()); this.ray.far = L - .07; z.wid = L < 9 && (gora || !this.ray.intersectObjects(this.s.cel.filter(o => o.visible), false).length) || gora; if (!gora && L > 5.2 && z.gr === 'wymiary') z.wid = false; } ok = z.wid; }
      if (ok) {
        let x = (v.x*.5 + .5)*W, y = (.5 - v.y*.5)*H;
        if (z.gr === 'wymiary') { z.szer ||= z.e.offsetWidth/2 + 6; if (y > okno[3] - 4 || y < okno[1] || x < okno[0] - 8 || x > okno[2] + 8) ok = false; else { x = Math.min(okno[2] - z.szer, Math.max(okno[0] + z.szer, x)); y = Math.min(okno[3] - 18, y); } }   // opis zostaje cały w widocznej części ekranu
        if (ok) {
        if (z.gr === 'wymiary' && zaj.some(q => Math.abs(q[0] - x) < 74 && Math.abs(q[1] - y) < 26)) ok = false; else { zaj.push([x, y]); z.e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; }
        }
      }
      if (ok !== z.jest) { z.jest = ok; z.e.classList.toggle('jest', ok); }
    }
    return this.celT > 0 || (this.tryb && !licz);
  }
}
