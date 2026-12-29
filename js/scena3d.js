// Scena: wczytanie bryły, materiały ze światłem z map, odbicia, stany lokalu, malowanie ścian i podłóg.
// Układ: x = wschód, y = w głąb lokalu, z = góra; jednostką jest metr.
import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';

const BIEL = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
BIEL.needsUpdate = true;

export const wsp = {            // uniformy wspólne dla wszystkich materiałów
  lmD: { value: BIEL }, lmL: { value: BIEL },
  uD: { value: 1 }, uL: { value: 0 }, uE: { value: 6 }, uRaw: { value: 0 }, uOdb: { value: 1 }, uKon: { value: .36 }
};

const VERT = `
attribute vec2 uvl; attribute vec2 skl; uniform mat3 uT;
varying vec3 vW, vN; varying vec2 vU, vL, vS;
void main(){
  vec4 w = modelMatrix * vec4(position, 1.);
  vW = w.xyz; vN = mat3(modelMatrix) * normal; vU = (uT * vec3(uv, 1.)).xy; vL = uvl; vS = skl;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

export const GLSL_WYJSCIE = `
uniform float uE, uRaw;
vec3 ton(vec3 c){                       // Khronos PBR Neutral: nie przekłamuje kolorów farb
  float x = min(c.r, min(c.g, c.b)), o = x < .08 ? x - 6.25*x*x : .04; c -= .5*o;      // połowa odjęcia z oryginału: ciemne kolory nie zapadają się w czerń, cienie jak na zdjęciach
  float p = max(c.r, max(c.g, c.b)); if (p < .76) return c;
  float n = 1. - .24*.24/(p + .24 - .76); c *= n/p; float g = 1. - 1./(.15*(p - n) + 1.); return mix(c, vec3(n), g);
}
vec3 naSrgb(vec3 c){ c = clamp(c, 0., 1.); return mix(c*12.92, 1.055*pow(max(c, vec3(1e-5)), vec3(.41667)) - .055, step(.0031308, c)); }
float szum(vec2 p){ return fract(52.9829189*fract(dot(p, vec2(.06711056, .00583715)))) - .5; }
vec3 wyjscie(vec3 c){
  if (uRaw > .5) return sqrt(clamp(c*.25, 0., 1.));
  return naSrgb(ton(c*uE)) + szum(gl_FragCoord.xy)/255.;
}`;

// światło z map, łagodzenie kontrastu i odbicia z sześcianów dopasowanych do ścian pomieszczenia
export const GLSL_SWIATLO = `
uniform samplerCube cA, cB; uniform vec3 pA, pB, b0, b1; uniform vec2 mY; uniform float uD, uL, uOdb, uKon;
varying vec3 vW;
vec3 odb(samplerCube c, vec3 p, vec3 R, float l){
  vec3 v = 1./(R + vec3(1e-5)), a = (b1 - vW)*v, b = (b0 - vW)*v, m = max(a, b);
  float t = min(min(m.x, m.y), m.z); vec3 e = textureLod(c, vW + R*t - p, l).rgb; return e*e*4.;
}
vec3 swiec(vec3 al, vec3 L, vec3 N, float rg, float sp, float met){
  L *= pow(max(dot(L, vec3(.3, .6, .1))*uE/.62, .02), -uKon);     // łagodniejszy kontrast między witryną a głębią lokalu
  vec3 V = normalize(vW - cameraPosition), c = al*L*(1. - met);
  float nv = clamp(-dot(N, V), 0., 1.);
  if (uOdb > .5) {
    vec3 R = reflect(V, N), F0 = mix(vec3(.04*sp), al, met), e;
    float l = max(0., 8. + 1.6*log2(rg + .001)), w = smoothstep(mY.x, mY.y, vW.y);
    if (w < .01) e = odb(cA, pA, R, l); else if (w > .99) e = odb(cB, pB, R, l);
    else e = mix(odb(cA, pA, R, l), odb(cB, pB, R, l), w);
    vec4 r = rg*vec4(-1., -.0275, -.572, .022) + vec4(1., .0425, 1.04, -.04);
    float k = min(r.x*r.x, exp2(-9.28*nv))*r.x + r.y; vec2 ab = vec2(-1.04, 1.04)*k + r.zw;
    float oc = clamp(dot(L, vec3(.333))*uE*2.2, 0., 1.);
    c += e*(F0*ab.x + ab.y*min(1., sp*.8 + met))*mix(oc, 1., .12);
  } else c += al*L*met*.6;
  return c;
}`;

const FRAG = `
precision highp float;
uniform sampler2D map, lmD, lmL; uniform vec3 tint; uniform float rg, sp, met, mul, emi, kryc;
varying vec3 vN; varying vec2 vU, vL, vS;
${GLSL_WYJSCIE}
${GLSL_SWIATLO}
void main(){
  vec4 t = texture2D(map, vU);
  vec3 al = mul > .5 ? tint*t.rgb*4.63 : tint*t.rgb;
  if (emi > 0.) { gl_FragColor = vec4(wyjscie(vec3(1., .95, .87)*emi), 1.); return; }
  vec3 d = texture2D(lmD, vL).rgb, q = texture2D(lmL, vL).rgb;
  gl_FragColor = vec4(wyjscie(swiec(al, d*d*vS.x*uD + q*q*vS.y*uL, normalize(vN), rg, sp, met)), t.a*kryc);
}`;

const lin = h => new THREE.Color(h);   // Color trzyma wartości liniowe

export class Scena {
  constructor(renderer) {
    this.r = renderer; this.sc = new THREE.Scene(); this.sc.background = new THREE.Color(0x000000);
    this.kawalki = []; this.lm = {}; this.stan = 'A'; this.cel = [];
    this.wyb = { sciany: null, podloga: null, sufit: null };
  }
  tekstura(img, { srgb = true, powt = true, lm = false } = {}) {
    const t = new THREE.Texture(img);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    if (powt) t.wrapS = t.wrapT = THREE.RepeatWrapping;
    if (lm) { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; }
    else t.anisotropy = Math.min(8, this.r.capabilities.getMaxAnisotropy());
    t.needsUpdate = true; return t;
  }
  zbuduj(info, bryla, obrazy) {
    this.i = info; this.tex = {};
    for (const [n, im] of Object.entries(obrazy)) this.tex[n] = this.tekstura(im, { powt: n !== 'ulica' });
    const w = info.wym, V = (x, y, z) => new THREE.Vector3(x, y, z);
    const kostka = () => new THREE.WebGLCubeRenderTarget(256, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    this.sondy = {
      sala: { rt: kostka(), p: V(2.65, 1.25, 1.5) }, kuch: { rt: kostka(), p: V(2.8, 3.85, 1.55) },
      zap: { rt: kostka(), p: V(3.7, 5.9, 1.5) }, wc: { rt: kostka(), p: V(1.0, 5.62, 1.5) }
    };
    for (const k of Object.values(this.sondy)) k.u = { value: k.rt.texture };       // wspólny uniform, na czas liczenia odbić podmieniany na pusty
    this.pusta = new THREE.WebGLCubeRenderTarget(4).texture;
    this.pudla = {
      g: ['sala', 'kuch', V(0, -w.rv, 0), V(w.W, w.D, w.H)],
      z: ['zap', 'zap', V(w.XW, w.DS, 0), V(w.XE, w.DN, w.HZ)], w: ['wc', 'wc', V(0, w.DS, 0), V(w.XV, w.DN, w.HZ)]
    };
    for (const k of bryla) this.kawalek(k);
    this.okna(); this.lustro(); this.czapy();
  }
  uniformyOdbic(strefa) {
    const [a, b, b0, b1] = this.pudla[strefa], s = this.sondy;
    return { cA: s[a].u, cB: s[b].u, pA: { value: s[a].p }, pB: { value: s[b].p }, b0: { value: b0 }, b1: { value: b1 }, mY: { value: new THREE.Vector2(2.35, 3.05) } };
  }
  material(m, strefa, naklejka) {
    return new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG, transparent: !!m.alfa, depthWrite: !m.alfa,
      polygonOffset: !!naklejka, polygonOffsetFactor: -1, polygonOffsetUnits: -2,
      uniforms: {
        ...wsp, ...this.uniformyOdbic(strefa), map: { value: m.tex ? this.tex[m.tex] : BIEL }, uT: { value: new THREE.Matrix3() }, tint: { value: lin(m.kol) },
        rg: { value: m.r ?? .8 }, sp: { value: m.sp ?? 0 }, met: { value: m.metal ?? 0 }, mul: { value: 0 }, emi: { value: 0 }, kryc: { value: 1 }
      }
    });
  }
  ustawTeksture(mat, m) {      // m: {tex, tw, th, kol, kat}
    const u = mat.uniforms; u.map.value = m.tex ? this.tex[m.tex] : BIEL; u.mul.value = m.tex === 'tynk' ? 1 : 0;
    u.tint.value = m.barwa ? lin(m.barwa).multiplyScalar(1.33) : m.tex && m.tex !== 'tynk' ? new THREE.Color(1, 1, 1) : lin(m.kol);   // barwa: malowanie z zachowaniem rysunku tekstury
    const sx = m.fit ? 1 : 1/(m.tw || 1), sy = m.fit ? 1 : 1/(m.th || 1), a = m.kat || 0, c = Math.cos(a), s = Math.sin(a), o = m.off || [0, 0];
    u.uT.value.set(c*sx, -s*sy, o[0], s*sx, c*sy, o[1], 0, 0, 1);
    u.rg.value = m.r ?? .8; u.sp.value = m.sp ?? 0; u.met.value = m.metal ?? 0;
  }
  kawalek(k) {
    const g = new THREE.BufferGeometry(), n = k.p.length/3, f = (a, d) => Float32Array.from(a, v => v/d);
    g.setAttribute('position', new THREE.BufferAttribute(f(k.p, 2000), 3)); g.setAttribute('normal', new THREE.BufferAttribute(f(k.n, 100), 3));
    g.setAttribute('uv', new THREE.BufferAttribute(f(k.u, 2000), 2)); g.setAttribute('uvl', new THREE.BufferAttribute(f(k.v, this.i.N*8), 2));
    g.setAttribute('skl', new THREE.BufferAttribute(new Float32Array(n*2), 2)); g.setIndex(k.i);
    const baza = { ...this.i.mat[k.m], nazwa: k.m };
    if (k.m === 'podloga' || k.m === 'podl_zap') { baza.kat = Math.PI/4; baza.off = this.i.skos; }
    if (k.m === 'podl_zap') baza.tint2 = 1;
    const mat = this.material(baza, k.z, k.d), me = new THREE.Mesh(g, mat);
    this.ustawTeksture(mat, baza);
    if (k.m === 'led') mat.uniforms.emi.value = .32;
    me.renderOrder = baza.alfa ? 2 : k.d ? 1 : 0; me.matrixAutoUpdate = false;
    this.sc.add(me); this.kawalki.push({ me, mat, baza, l: k.l, d: k.d, z: k.z, c: k.c, e: k.e, m: k.m });
    if (!baza.alfa) this.cel.push(me);
  }
  okna() {
    const plane = (w, h) => new THREE.PlaneGeometry(w, h);
    this.tex.ulica.wrapS = THREE.MirroredRepeatWrapping; this.ulica = new THREE.Mesh(plane(280, 14), new THREE.ShaderMaterial({
      uniforms: { ...wsp, map: { value: this.tex.ulica }, jas: { value: 1 } },
      vertexShader: 'varying vec2 u; void main(){ u = vec2(position.x/40. + .5, uv.y); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `precision highp float; uniform sampler2D map; uniform float jas; varying vec2 u; ${GLSL_WYJSCIE}
        void main(){ vec3 c = texture2D(map, u).rgb; gl_FragColor = vec4(uRaw > .5 ? sqrt(clamp(c*c*jas*.4, 0., 1.)) : naSrgb(c*mix(vec3(.55,.68,1.), vec3(1.), min(jas*1.4,1.))*jas), 1.); }`
    }));
    this.ulica.rotation.x = Math.PI/2; this.ulica.material.side = THREE.DoubleSide; this.ulica.position.set(0, -12, 6.4); this.sc.add(this.ulica);
    this.jezdnia = new THREE.Mesh(plane(280, 12), new THREE.ShaderMaterial({
      uniforms: { ...wsp, jas: this.ulica.material.uniforms.jas }, vertexShader: 'varying vec2 u; void main(){ u = position.xy; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `precision highp float; uniform float jas; varying vec2 u; ${GLSL_WYJSCIE}
        void main(){ float y = u.y + 6.; vec3 c = mix(vec3(.70, .70, .71), vec3(.80, .80, .80), step(y, 9.2)); c *= .97 + .03*step(.03, fract(y/.5))*step(.03, fract(u.x/.5)); c = mix(c, vec3(.86), smoothstep(3., 11.5, 12. - y)*.25);
          gl_FragColor = vec4(uRaw > .5 ? sqrt(clamp(c*c*jas*.4, 0., 1.)) : naSrgb(c*c*mix(vec3(.55,.68,1.), vec3(1.), min(jas*1.4,1.))*jas), 1.); }`
    }));
    this.jezdnia.position.set(2.5, -6.215, -.12); this.sc.add(this.jezdnia);
    const [, , b0, b1] = this.pudla.g, s = this.sondy.sala;
    this.szkloMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...wsp, cA: s.u, pA: { value: s.p }, b0: { value: b0 }, b1: { value: b1 }, jas: this.ulica.material.uniforms.jas },
      vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }',
      fragmentShader: `precision highp float; uniform samplerCube cA; uniform vec3 pA, b0, b1; uniform float uOdb, jas; varying vec3 vW; ${GLSL_WYJSCIE}
        void main(){ if (uOdb < .5) discard; vec3 V = normalize(vW - cameraPosition), R = vec3(V.x, -V.y, V.z), v = 1./(R + 1e-5), m = max((b1 - vW)*v, (b0 - vW)*v);
          float t = min(min(m.x, m.y), m.z), f = .045 + .9*pow(1. - abs(V.y), 5.); vec3 e = textureLod(cA, vW + R*t - pA, 0.).rgb; gl_FragColor = vec4(naSrgb(ton(e*e*4.*f*uE))*mix(1., .3, jas), 1.); }`   // w dzień odbicie ginie na tle jasnej ulicy
    });
    this.szkla = new THREE.Group(); this.sc.add(this.szkla);
    for (const [x0, x1, z0, z1] of this.i.szyby) {
      const m = new THREE.Mesh(plane(x1 - x0, z1 - z0), this.szkloMat); m.rotation.x = Math.PI/2; m.material.side = THREE.DoubleSide;
      m.position.set((x0 + x1)/2, -this.i.wym.rv + .01, (z0 + z1)/2); m.renderOrder = 3; this.szkla.add(m);
    }
  }
  lustro() {
    const [y0, y1, z0, z1] = this.i.lustro, skala = Math.min(devicePixelRatio, 2);
    const m = this.lus = new Reflector(new THREE.PlaneGeometry(y1 - y0, z1 - z0), {
      textureWidth: 512*skala, textureHeight: 340*skala, clipBias: .001, multisample: 2,
      shader: {
        name: 'Lustro', uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null } },
        vertexShader: 'uniform mat4 textureMatrix; varying vec4 u; void main(){ u = textureMatrix*vec4(position,1.); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
        fragmentShader: 'uniform sampler2D tDiffuse; varying vec4 u; void main(){ gl_FragColor = vec4(texture2DProj(tDiffuse, u).rgb*vec3(.93,.95,.95), 1.); }'
      }
    });
    m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0)));
    m.position.set(.0105, (y0 + y1)/2, (z0 + z1)/2); this.sc.add(m);
  }
  czapy() {                     // przekrój ścian widoczny tylko w widoku z góry
    const w = this.i.wym, g = this.czapa = new THREE.Group(), mat = new THREE.MeshBasicMaterial({ color: 0x3a3f45, side: THREE.DoubleSide });
    const P = (x0, x1, y0, y1, z) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, y1 - y0), mat); m.position.set((x0 + x1)/2, (y0 + y1)/2, z); g.add(m); };
    const h = w.H, a = .24;
    P(-a, w.W + a, -a, 0, h); P(-a, 0, 0, w.DN + a, h); P(w.W, w.W + a, 0, w.D, h); P(0, w.W + a, w.D, w.DS, h);
    P(0, w.XE + a, w.DN, w.DN + a, h); P(w.XE, w.XE + a, w.DS, w.DN, h); P(w.W + a, w.XE + a, w.D, w.DS, h); P(w.XV, w.XW, w.DS, w.DN, h); P(.95, w.XV, w.DN - .36, w.DN, h); P(.95, w.XV, w.DN - .36, w.DN, .006);
    const f = new THREE.Mesh(new THREE.PlaneGeometry(w.XE - w.W, h + .1), mat); f.rotation.x = Math.PI/2; f.position.set((w.XE + w.W)/2 + a, w.D, h/2); g.add(f);   // zewnętrzna ściana zaplecza
    g.visible = false; this.sc.add(g);
  }
  dodajMape(klucz, img) { this.lm[klucz] = this.tekstura(img, { srgb: false, powt: false, lm: true }); }
  usunMape(klucz) { this.lm[klucz]?.dispose(); delete this.lm[klucz]; }
  ustawStan(t) {
    this.stan = t; const D = this.i.skale[t + '_dzien'], L = this.i.skale[t + '_lampy'];
    wsp.lmD.value = this.lm[t + '_dzien']; wsp.lmL.value = this.lm[t + '_lampy'];
    for (const k of this.kawalki) {
      const s = k.me.geometry.attributes.skl; let o = 0;
      for (let j = 0; j < k.c.length; j += 2) for (let q = 0; q < k.c[j + 1]; q++, o++) { s.array[2*o] = D[k.c[j]]; s.array[2*o + 1] = L[k.c[j]]; }
      s.needsUpdate = true;
    }
    this.widocznosc();
  }
  widocznosc() {
    const t = this.stan, w = this.wyb;
    for (const k of this.kawalki) {
      let v = k.l === 'S' || (k.l === 'P' || k.l === 'E') && t !== 'C' || k.l === 'C' && t === 'A';
      if (k.l === 'A') v = !(k.m === 'plama' || k.m === 'kaseton' ? w.sufit : w.sciany);
      if (k.d && k.l === 'S' && (k.baza.g === 'podloga' || k.m.startsWith('brud') ? w.podloga : w.sciany)) v = false;
      if (k.l === 'L') v = !!k.e || wsp.uL.value > .02;
      k.me.visible = v;
    }
    this.lus.visible = t === 'A';
  }
  maluj(wyb) {                  // sciany: '#hex' | null; podloga: opis | null; sufit: '#hex' | null
    this.wyb = wyb;
    for (const k of this.kawalki) {
      const g = k.baza.g; if (!g || k.d) continue;
      if (k.z !== 'g' && g !== 'podloga') continue;
      let m = k.baza;
      if ((g === 'sciany' || g === 'panele' && k.l === 'S') && wyb.sciany) m = { kol: wyb.sciany, tex: 'tynk', tw: k.baza.fit ? .5 : 1.2, th: k.baza.fit ? 1.4 : 1.2, r: .8, sp: .35 };
      if (g === 'sufit' && wyb.sufit) m = wyb.sufit.barwa && k.baza.tex === 'sufit' ? { ...k.baza, barwa: wyb.sufit.barwa } : { kol: wyb.sufit.barwa || wyb.sufit, tex: 'tynk', tw: 1.2, th: 1.2, r: .95, sp: .1 };
      if (g === 'podloga' && wyb.podloga) m = wyb.podloga;
      if (g === 'cokol' && (wyb.sciany || wyb.podloga)) m = { kol: '#e9e9e7', r: .5, sp: .5 };
      this.ustawTeksture(k.mat, m);
    }
    this.widocznosc();
  }
  swiatlo(d, l) { wsp.uD.value = d; wsp.uL.value = l; this.ulica.material.uniforms.jas.value = .035 + .965*d; this.widocznosc(); }
  odbicia(ukryj = []) {         // mapy odbić z czterech punktów; liczone raz po zmianie stanu lub światła
    const u = ukryj.concat([this.lus, this.czapa, this.szkla]).map(o => [o, o.visible]); u.forEach(([o]) => o.visible = false);
    const e = wsp.uE.value; wsp.uRaw.value = 1; wsp.uOdb.value = 0;
    for (const s of Object.values(this.sondy)) s.u.value = this.pusta;
    for (const s of Object.values(this.sondy)) { const c = new THREE.CubeCamera(.05, 40, s.rt); c.position.copy(s.p); c.updateMatrixWorld(); c.update(this.r, this.sc); }
    for (const s of Object.values(this.sondy)) s.u.value = s.rt.texture;
    wsp.uRaw.value = 0; wsp.uOdb.value = 1; wsp.uE.value = e; u.forEach(([o, v]) => o.visible = v);
  }
  jasnosc(p, gora) {            // docelowe naświetlenie zależnie od miejsca, jak przyzwyczajanie się oka
    const n = this.i.nas, w = this.i.wym, a = n[this.stan + '_dzien'], b = n[this.stan + '_lampy'], E = k => a[k]*wsp.uD.value + b[k]*wsp.uL.value + .002;
    const s = (x, a, b) => { x = Math.min(1, Math.max(0, (x - a)/(b - a))); return x*x*(3 - 2*x); };
    let e;
    if (gora) e = Math.sqrt(E('sala')*E('kuchnia'));
    else if (p.y < w.D) e = Math.exp(Math.log(E('sala'))*(1 - s(p.y, 2.0, 3.3)) + Math.log(E('kuchnia'))*s(p.y, 2.0, 3.3));
    else { const k = s(p.y, w.D - .3, w.DS + .3), z = p.x < w.XW - .05 ? E('wc') : E('zaplecze'); e = Math.exp(Math.log(E('kuchnia'))*(1 - k) + Math.log(z)*k); }
    return 1.12*Math.pow(e, -.78);
  }
}
