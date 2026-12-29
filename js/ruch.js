// Poruszanie się: rozglądanie palcem, przejście po stuknięciu, widok z góry, wejście w kadr zdjęcia.
import * as THREE from 'three';

const R2D = 180/Math.PI, OCZY = 1.6;
export const gladko = t => t*t*(3 - 2*t);
const kat = (a, b, t) => { let d = (b - a) % (2*Math.PI); if (d > Math.PI) d -= 2*Math.PI; if (d < -Math.PI) d += 2*Math.PI; return a + d*t; };

export class Ruch {
  constructor(el, info, { stuk, zmiana, ciagnij }) {
    this.el = el; this.i = info; this.stuk = stuk; this.zmiana = zmiana; this.ciagnij = ciagnij;
    this.k = new THREE.PerspectiveCamera(70, 1, .05, 600); this.k.up.set(0, 0, 1);
    this.x = 2.47; this.y = .62; this.yaw = Math.PI/2; this.pitch = -.06; this.zoom = 1; this.tryb = 'chod';
    this.g = { az: -Math.PI/2, el: 1.16, r: 12, cx: 2.8, cy: 3.0 }; this.wolneMiejsce = () => [this.w, this.h]; this.v = [0, 0]; this.anim = null; this.w = 1; this.h = 1; this.spokoj = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.maski = {}; const c = info.chod;
    for (const t of 'ABC') { const b = atob(c[t]), m = new Uint8Array(c.nx*c.ny); for (let i = 0; i < m.length; i++) m[i] = b.charCodeAt(i >> 3) >> (7 - (i & 7)) & 1; this.maski[t] = m; }
    this.maska = this.maski.A; this.gesty();
  }
  // --- gesty
  gesty() {
    const P = new Map(); let ruszone = 0, t0 = 0, d0 = 0, z0 = 1, sr = null, chwyt = null;
    const e = this.el;
    e.addEventListener('pointerdown', ev => {
      try { e.setPointerCapture(ev.pointerId); } catch { /* palec już oderwany */ } P.set(ev.pointerId, [ev.clientX, ev.clientY]); this.v = [0, 0];
      if (P.size === 1) { ruszone = 0; t0 = performance.now(); chwyt = this.ciagnij?.start(ev) || null; }
      if (P.size === 2) { const [a, b] = [...P.values()]; d0 = Math.hypot(a[0] - b[0], a[1] - b[1]); z0 = this.tryb === 'gora' ? this.g.r : this.zoom; this.g.reczny = true; sr = [(a[0] + b[0])/2, (a[1] + b[1])/2]; ruszone = 99; }
    });
    e.addEventListener('pointermove', ev => {
      const p = P.get(ev.pointerId); if (!p) return;
      const dx = ev.clientX - p[0], dy = ev.clientY - p[1]; P.set(ev.pointerId, [ev.clientX, ev.clientY]);
      if (P.size === 2) {
        const [a, b] = [...P.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, s = [(a[0] + b[0])/2, (a[1] + b[1])/2];
        if (this.tryb === 'gora') { this.g.r = Math.min(20, Math.max(3.5, z0*d0/d)); this.przesun(s[0] - sr[0], s[1] - sr[1]); } else this.zoom = Math.min(2.6, Math.max(.8, z0*d/d0));
        sr = s; this.zmiana(); return;
      }
      ruszone += Math.hypot(dx, dy); if (ruszone < 7) return;
      if (chwyt) { this.ciagnij.ruch(ev, chwyt); return; }
      if (this.anim?.blok) return;
      this.obrot(dx, dy); this.v = [dx, dy]; this.vt = performance.now();
    });
    const koniec = ev => {
      if (!P.delete(ev.pointerId)) return;
      if (chwyt) { const c = chwyt; chwyt = null; if (ruszone >= 7) { this.ciagnij.koniec(c); return; } }
      if (ev.type === 'pointerup' && P.size === 0 && ruszone < 7 && performance.now() - t0 < 500) { this.v = [0, 0]; this.stuk(ev); }
      else if (performance.now() - (this.vt || 0) > 60) this.v = [0, 0];
    };
    e.addEventListener('pointerup', koniec); e.addEventListener('pointercancel', koniec);
    e.addEventListener('wheel', ev => { ev.preventDefault(); const f = Math.exp(ev.deltaY*.0012); if (this.tryb === 'gora') { this.g.r = Math.min(20, Math.max(3.5, this.g.r*f)); this.g.reczny = true; } else this.zoom = Math.min(2.6, Math.max(.8, this.zoom/f)); this.zmiana(); }, { passive: false });
    this.klaw = new Set();
    addEventListener('keydown', ev => {
      if (ev.target.closest?.('input,select,textarea,[role=slider]') || ev.ctrlKey || ev.metaKey || ev.shiftKey) return;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'w', 'a', 's', 'd', 'q', 'e'].includes(ev.key)) { this.klaw.add(ev.key); if (ev.key.startsWith('Arrow') && !ev.target.closest?.('button')) ev.preventDefault(); this.zmiana(); }
    });
    addEventListener('keyup', ev => { this.klaw.delete(ev.key); this.klaw.delete(ev.key.toLowerCase()); }); addEventListener('blur', () => this.klaw.clear()); document.addEventListener('visibilitychange', () => this.klaw.clear());
    e.addEventListener('contextmenu', ev => ev.preventDefault());
  }
  obrot(dx, dy) {
    if (this.tryb === 'gora') { this.g.reczny = true; this.g.az -= dx*.0062; this.g.el = Math.min(1.55, Math.max(.35, this.g.el + dy*.005)); }
    else if (this.tryb === 'chod') { const s = this.k.fov/R2D/this.h*1.1; this.yaw += dx*s; this.pitch = Math.min(1.3, Math.max(-1.3, this.pitch + dy*s)); }
    this.zmiana();
  }
  przesun(dx, dy) { const s = this.g.r*.0011, c = Math.cos(this.g.az), n = Math.sin(this.g.az); this.g.cx += (dx*n + dy*c)*s; this.g.cy += (-dx*c + dy*n)*s; this.g.cx = Math.min(6.5, Math.max(-1, this.g.cx)); this.g.cy = Math.min(7.5, Math.max(-1, this.g.cy)); }
  // --- siatka chodzenia
  ustawMaske(t, L = []) {       // L: obrócone prostokąty mebli z zapasem r, których się nie przechodzi
    const m = this.maski[t]; if (!L.length) { this.maska = m; return; } const c = this.i.chod, n = m.slice();
    for (const { x, y, w, g, k, r } of L) { const C = Math.cos(k), S = Math.sin(k), z = Math.hypot(w, g)/2 + r, [a, b] = this.kom(x - z, y - z), [d, e] = this.kom(x + z, y + z); for (let j = Math.max(0, b); j <= Math.min(c.ny - 1, e); j++) for (let i = Math.max(0, a); i <= Math.min(c.nx - 1, d); i++) { const [X, Y] = this.srod(i, j), u = (X - x)*C + (Y - y)*S, v = (Y - y)*C - (X - x)*S; if (Math.abs(u) < w/2 + r && Math.abs(v) < g/2 + r) n[j*c.nx + i] = 0; } }
    this.maska = n;
  }
  kom(x, y) { const c = this.i.chod; return [Math.floor((x - c.x0)/c.c), Math.floor((y - c.y0)/c.c)]; }
  srod(i, j) { const c = this.i.chod; return [c.x0 + (i + .5)*c.c, c.y0 + (j + .5)*c.c]; }
  wolne(i, j) { const c = this.i.chod; return i >= 0 && j >= 0 && i < c.nx && j < c.ny && this.maska[j*c.nx + i] === 1; }
  najblizej(x, y, r = 1.2) {
    const [a, b] = this.kom(x, y); if (this.wolne(a, b)) return [x, y];
    let best = null, bd = 1e9; const n = Math.ceil(r/this.i.chod.c);
    for (let j = b - n; j <= b + n; j++) for (let i = a - n; i <= a + n; i++) if (this.wolne(i, j)) { const d = (i - a)**2 + (j - b)**2; if (d < bd) { bd = d; best = [i, j]; } }
    return best && bd <= n*n ? this.srod(...best) : null;
  }
  widac(p, q) { const n = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1])/.025) + 1; for (let k = 0; k <= n; k++) if (!this.wolne(...this.kom(p[0] + (q[0] - p[0])*k/n, p[1] + (q[1] - p[1])*k/n))) return false; return true; }
  droga(p, q) {                 // A* po siatce 5 cm, potem wygładzenie
    if (this.widac(p, q)) return [p, q];
    const c = this.i.chod, S = this.kom(...p), E = this.kom(...q), N = c.nx*c.ny, id = (i, j) => j*c.nx + i, G = new Float32Array(N).fill(1e9), od = new Int32Array(N).fill(-1), H = [];
    const w = (f, n) => { H.push([f, n]); let i = H.length - 1; while (i > 0) { const r = i - 1 >> 1; if (H[r][0] <= H[i][0]) break; [H[r], H[i]] = [H[i], H[r]]; i = r; } };
    const z = () => { const t = H[0], l = H.pop(); if (H.length) { H[0] = l; let i = 0; for (;;) { let a = 2*i + 1; if (a >= H.length) break; if (a + 1 < H.length && H[a + 1][0] < H[a][0]) a++; if (H[i][0] <= H[a][0]) break; [H[a], H[i]] = [H[i], H[a]]; i = a; } } return t; };
    const s = id(...S), e = id(...E); G[s] = 0; w(0, s);
    while (H.length) {
      const [, n] = z(); if (n === e) break; const i = n % c.nx, j = n/c.nx | 0;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        if (!di && !dj || !this.wolne(i + di, j + dj) || di && dj && !(this.wolne(i + di, j) && this.wolne(i, j + dj))) continue;
        const m = id(i + di, j + dj), g = G[n] + (di && dj ? 1.414 : 1); if (g < G[m] - 1e-4) { G[m] = g; od[m] = n; w(g + Math.hypot(i + di - E[0], j + dj - E[1]), m); }
      }
    }
    if (od[e] < 0) return null;
    const P = []; for (let n = e; n >= 0; n = od[n]) { P.unshift(this.srod(n % c.nx, n/c.nx | 0)); if (n === s) break; } P[0] = p; P[P.length - 1] = q;
    const o = [P[0]]; let a = 0; while (a < P.length - 1) { let b = P.length - 1; while (b > a + 1 && !this.widac(P[a], P[b])) b--; o.push(P[b]); a = b; } return o;
  }
  idz(x, y, { yaw = null, pitch = null, szybko = false } = {}) {
    const q = this.najblizej(x, y); if (!q) return false;
    const p0 = this.najblizej(this.x, this.y) || [this.x, this.y], P = this.droga(p0, q); if (!P) { this.x = q[0]; this.y = q[1]; if (yaw !== null) this.yaw = yaw; if (pitch !== null) this.pitch = pitch; this.zmiana(); return true; }
    const L = [0]; for (let i = 1; i < P.length; i++) L.push(L[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
    const D = L[L.length - 1], T = this.spokoj ? 1 : Math.min(szybko ? 1800 : 2900, Math.max(420, 300 + D/2.3*1000)), y0 = this.yaw, h0 = this.pitch, z0 = this.zoom;
    const punkt = s => { let i = 1; while (i < L.length - 1 && L[i] < s) i++; const t = (s - L[i - 1])/Math.max(1e-6, L[i] - L[i - 1]); return [P[i - 1][0] + (P[i][0] - P[i - 1][0])*t, P[i - 1][1] + (P[i][1] - P[i - 1][1])*t]; };
    const zakrety = P.length > 2; let yd = y0;
    this.start(T, (t, dt) => {
      const s = gladko(t)*D, a = punkt(s); [this.x, this.y] = a; this.zoom = z0 + (1 - z0)*t;
      if (zakrety) { const b = punkt(Math.min(D, s + .55)), c = Math.hypot(b[0] - a[0], b[1] - a[1]) > .12 ? Math.atan2(b[1] - a[1], b[0] - a[0]) : yd; yd = kat(yd, c, 1 - Math.exp(-dt*5)); const u = yaw === null ? 0 : gladko(Math.max(0, (t - .55)/.45)); this.yaw = kat(yd, yaw ?? 0, u); }
      else if (yaw !== null) this.yaw = kat(y0, yaw, gladko(t));
      if (pitch !== null) this.pitch = h0 + (pitch - h0)*gladko(t); else if (zakrety) this.pitch = h0 + (-.05 - h0)*t;
    }); return true;
  }
  start(T, f, koniec, blok) { this.anim = { t: 0, T: Math.max(1, T), f, koniec, blok }; this.zmiana(); }
  // --- kamera
  fovChod() { const a = this.w/this.h; const v = a < .75 ? 90 : a < 1.2 ? 74 : 62; return 2*Math.atan(Math.tan(v/2/R2D)/this.zoom)*R2D; }
  fovGora() { const a = this.w/this.h; return a < 1 ? 2*Math.atan(Math.tan(20/R2D)/Math.max(a, .45))*R2D : 38; }
  ustawChod(k = this.k) { const c = Math.cos(this.pitch); k.up.set(0, 0, 1); k.position.set(this.x, this.y, OCZY); k.lookAt(this.x + Math.cos(this.yaw)*c, this.y + Math.sin(this.yaw)*c, OCZY + Math.sin(this.pitch)); k.fov = this.fovChod(); }
  ustawGora(k = this.k) { const g = this.g, c = Math.cos(g.el); k.up.set(0, 0, 1); k.position.set(g.cx + Math.cos(g.az)*c*g.r, g.cy + Math.sin(g.az)*c*g.r, .6 + Math.sin(g.el)*g.r); if (g.el > 1.5) k.up.set(-Math.cos(g.az), -Math.sin(g.az), 0); k.lookAt(g.cx, g.cy, .6); k.fov = this.fovGora(); }
  przelot(cel, T, koniec) {     // płynne przejście między dwoma ustawieniami kamery
    const k = this.k, p0 = k.position.clone(), q0 = k.quaternion.clone(), f0 = k.fov, c = new THREE.PerspectiveCamera(60, 1, .05, 600); c.up.set(0, 0, 1); cel(c); const p1 = c.position.clone(), q1 = c.quaternion.clone(), f1 = c.fov;
    this.start(this.spokoj ? 1 : T, t => { const s = gladko(t); k.position.lerpVectors(p0, p1, s); k.quaternion.slerpQuaternions(q0, q1, s); k.fov = f0 + (f1 - f0)*s; }, koniec, true);
  }
  naGore() {                    // z góry zawsze prosto, od tej strony, w którą się patrzyło
    if (this.tryb === 'gora') return; this.tryb = 'gora'; const g = this.g; g.az = Math.round((this.yaw + Math.PI)/(Math.PI/2))*Math.PI/2; g.el = 1.16; g.reczny = false; [g.r, g.cx, g.cy] = this.dopasuj(); this.przelot(k => this.ustawGora(k), 1100);
  }
  dopasuj() {                   // odległość i środek, przy których cały lokal mieści się w wolnym prostokącie ekranu
    const [fw, fh] = this.wolneMiejsce(), w = this.i.wym, { az, el } = this.g, f = this.h/2/Math.tan(this.fovGora()/2/R2D), ce = Math.cos(el), se = Math.sin(el), ca = Math.cos(az), sa = Math.sin(az), P = []; let cx = 2.8, cy = 3, r = 12;
    for (const x of [-.24, w.XE + .24]) for (const y of [-.3, w.DN + .24]) for (const z of [0, w.H]) P.push([x, y, z]);
    for (let n = 0; n < 24; n++) {
      let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (const [x, y, z] of P) { const X = x - cx, Y = y - cy, Z = z - .6, g = r - (X*ca + Y*sa)*ce - Z*se, u = f*(Y*ca - X*sa)/g, v = f*(Z*ce - (X*ca + Y*sa)*se)/g; a = Math.min(a, u); b = Math.max(b, u); c = Math.min(c, v); d = Math.max(d, v); }
      const mx = (a + b)/2*r/f, my = (c + d)/2*r/f/se; cx += -sa*mx - ca*my; cy += ca*mx - sa*my; r *= Math.max((b - a)/fw, (d - c)/fh)**.8;
    }
    return [r, cx, cy];
  }
  popraw() {                    // po otwarciu lub zamknięciu panelu, o ile widoku nie ustawiono ręcznie
    const g = this.g; if (this.tryb !== 'gora' || g.reczny || this.anim?.blok) return; const c = this.dopasuj(), p = [g.r, g.cx, g.cy]; if (Math.abs(c[0] - p[0]) + Math.abs(c[1] - p[1]) + Math.abs(c[2] - p[2]) < .02) return;
    this.start(this.spokoj ? 1 : 380, t => { const s = gladko(t); [g.r, g.cx, g.cy] = c.map((v, i) => p[i] + (v - p[i])*s); });
  }
  naDol(x, y, yaw, pitch = -.05) { const q = x === undefined ? null : this.najblizej(x, y, 2); if (q) [this.x, this.y] = q; if (yaw !== undefined) this.yaw = yaw; this.pitch = pitch; this.zoom = 1; this.przelot(k => this.ustawChod(k), 1000, () => { this.tryb = 'chod'; }); }
  kadr(kam, wys, koniec) {      // ustawienie dokładnie w miejscu zdjęcia; wys = wysokość kadru w pikselach
    const { R, C } = kam; this.tryb = 'foto'; this.fotoF = 2*Math.atan(this.i.kamh/2/this.i.kamf*this.h/wys)*R2D;
    this.fotoK = k => { k.position.set(...C); k.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(...R[0]), new THREE.Vector3(...R[1]).negate(), new THREE.Vector3(...R[2]).negate())); k.fov = this.fotoF; };
    this.przelot(this.fotoK, 1000, koniec);
    const f = R[2]; this.po = { x: C[0], y: C[1], yaw: Math.atan2(f[1], f[0]), pitch: Math.asin(Math.max(-1, Math.min(1, f[2]))) };
  }
  zKadru() { if (this.tryb !== 'foto') return; const p = this.po, q = this.najblizej(p.x, p.y, 2) || [p.x, p.y]; [this.x, this.y] = q; this.yaw = p.yaw; this.pitch = Math.max(-.5, Math.min(.35, p.pitch)); this.zoom = 1; this.przelot(k => this.ustawChod(k), 700, () => { this.tryb = 'chod'; }); }
  rozmiar(w, h) { this.w = w; this.h = h; this.k.aspect = w/h; this.zmiana(); if (this.tryb === 'gora' && !this.g.reczny && !this.anim) [this.g.r, this.g.cx, this.g.cy] = this.dopasuj(); }
  krok(dt) {                    // zwraca true, gdy coś się rusza
    let zyje = false;
    if (this.anim && !this.anim.blok && this.klaw.size && this.tryb === 'chod') this.anim = null;     // strzałka przerywa przejście
    if (!this.klaw.size) this.rozbieg = 0;
    if (this.anim) { const a = this.anim; a.t = Math.min(1, a.t + dt*1000/a.T); a.f(a.t, dt); zyje = true; if (a.t >= 1) { this.anim = null; a.koniec?.(); } }
    else if (this.klaw.size && this.tryb === 'chod') {
      const k = this.klaw, f = (k.has('ArrowUp') || k.has('w') ? 1 : 0) - (k.has('ArrowDown') || k.has('s') ? 1 : 0), b = (k.has('d') ? 1 : 0) - (k.has('a') ? 1 : 0), o = (k.has('ArrowLeft') || k.has('q') ? 1 : 0) - (k.has('ArrowRight') || k.has('e') ? 1 : 0);
      this.rozbieg = Math.min(1, (this.rozbieg || 0) + dt*3.2); const p = .4 + .6*this.rozbieg; this.zoom += (1 - this.zoom)*Math.min(1, dt*6);
      this.yaw += o*dt*1.55*p; const c = Math.cos(this.yaw), s = Math.sin(this.yaw), dx = (c*f + s*b)*dt*1.7*p, dy = (s*f - c*b)*dt*1.7*p;
      if (this.wolne(...this.kom(this.x + dx, this.y))) this.x += dx; if (this.wolne(...this.kom(this.x, this.y + dy))) this.y += dy; zyje = true;
    } else if (Math.abs(this.v[0]) + Math.abs(this.v[1]) > .25 && !this.spokoj) { const q = Math.exp(-dt*5.5); this.v[0] *= q; this.v[1] *= q; this.obrot(this.v[0], this.v[1]); zyje = true; }
    if (!this.anim?.blok) { if (this.tryb === 'chod') this.ustawChod(); else if (this.tryb === 'gora') this.ustawGora(); else if (this.tryb === 'foto') this.fotoK(this.k); }
    this.k.aspect = this.w/this.h; this.k.updateProjectionMatrix(); this.k.updateMatrixWorld(); return zyje;
  }
}
