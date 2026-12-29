// Spacer po lokalu: wczytanie, sterowanie i panele.
import * as THREE from 'three';
import { Scena, wsp } from './scena3d.js';
import { Ruch, gladko } from './ruch.js';
import { Plan, zl, m2, nb } from './plan.js';
import { Nakladki } from './nakladki.js';
import { Aranzacja } from './aranzacja.js';
import { Meble, TYPY, wymiar } from './meble.js';
import { Trasa } from './trasa.js';
import { TEX, LM, DANE } from './rozmiary.js';

const $ = id => document.getElementById(id), el = (n, kl, t) => { const e = document.createElement(n); if (kl) e.className = kl; if (t !== undefined) e.textContent = nb(String(t)); return e; };
const FOTO = [['f17', 'Kuchnia i napis nad wejściem na zaplecze'], ['f16', 'Lada od strony sali'], ['f18', 'Lewa ściana i przejście'], ['f15', 'Prawa ściana i lada'], ['f14', 'Prawa ściana sali'], ['f13', 'Okno i prawa ściana'], ['f12', 'Lewa ściana sali'], ['f01', 'Sala od strony zaplecza'], ['f02', 'Piec i okap'], ['f06', 'Kuchnia'], ['f07', 'Kuchnia przy piecu'], ['f08', 'Szafki w kuchni'], ['f09', 'Kuchnia, lewy róg'], ['f10', 'Kuchnia, zlew'], ['f11', 'Kuchnia, półki'], ['f05', 'Kuchnia'], ['f03', 'Zaplecze'], ['f04', 'Drzwi stalowe na zapleczu']];
const slaby = (navigator.deviceMemory && navigator.deviceMemory <= 3) || navigator.connection?.saveData || /2g|3g/.test(navigator.connection?.effectiveType || ''), POL = slaby ? '_m' : '';

// --- wczytywanie z postępem w bajtach (rozmiary przybliżone, w KB)
let jest = 0, razem = 0;
const plik = async (u, kb, proba = 0) => {           // przy zerwanym połączeniu próbuje jeszcze dwa razy
  if (!proba) razem += kb;
  try { return await pobierz(u, kb); } catch (e) { if (proba > 1) throw e; await new Promise(q => setTimeout(q, 500*(proba + 1))); return plik(u, kb, proba + 1); }
};
const pobierz = async (u, kb) => {
  const o = await fetch(u); if (!o.ok) throw new Error(u + ' ' + o.status); let n = 0;
  if (o.body?.getReader) { const cz = [], r = o.body.getReader(); for (;;) { const { done, value } = await r.read(); if (done) break; cz.push(value); const k = Math.min(value.length/1024, kb - n); n += k; jest += k; postep(); } jest += kb - n; postep(); return new Blob(cz, { type: o.headers.get('content-type') || '' }); }
  const b = await o.blob(); jest += kb; postep(); return b;
};
const postep = () => { if (!$('postep')) return; const p = razem ? jest/razem : 0; $('postep').style.transform = `scaleX(${p.toFixed(3)})`; $('postep').parentElement.setAttribute('aria-valuenow', Math.round(p*100)); $('start-stan').textContent = p < .995 ? `Wczytuję model: ${Math.round(p*100)}%` : 'Ustawiam światło'; };
const json = async (u, kb) => JSON.parse(await (await plik(u, kb)).text());
const obraz = async (u, kb) => zBloba(await plik(u, kb)), zBloba = async b => { const url = URL.createObjectURL(b); try { const i = new Image(); i.src = url; await i.decode(); return i; } finally { setTimeout(() => URL.revokeObjectURL(url), 4000); } };
function blad(t) { $('blad')?.remove(); const d = el('div'); d.id = 'blad'; d.setAttribute('role', 'alert'); const g = el('button', 'guzik glowny', 'Wczytaj ponownie'); g.onclick = () => location.reload(); d.append(el('p', '', t), g); g.style.marginTop = '10px'; document.body.append(d); }

const lekko = slaby || matchMedia('(pointer: coarse)').matches;    // telefon i tablet: w pamięci grafiki leżą tylko mapy światła bieżącego widoku
const bloby = {}, blob = (t, g) => { const k = `${t}_${g}`; return bloby[k] ||= plik(`lm/${k}${POL}.webp`, LM[k + POL]).catch(e => { bloby[k] = null; throw e; }); };
const czasy = []; const znacz = n => czasy.push([n, Math.round(performance.now())]);
async function start(dane = {}) {
  znacz('start');
  const cv = $('widok'); let r;
  try { r = new THREE.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' }); }
  catch { $('start-stan').textContent = 'Ta przeglądarka nie obsługuje grafiki 3D (WebGL 2).'; return; }
  let info, bryla, obrazy, ld, ll;
  try {
    const O = Object.entries(TEX).map(async ([n, k]) => [n, await obraz(`tex/${n}.webp`, k)]);
    [info, bryla, ld, ll, obrazy] = await Promise.all([json('dane/scena.json', DANE.scena), json('dane/bryla.json', DANE.bryla), blob('A', 'dzien').then(zBloba), blob('A', 'lampy').then(zBloba), Promise.all(O)]);
  } catch (e) { console.error(e); blad('Nie udało się wczytać modelu. Sprawdź połączenie i spróbuj jeszcze raz.'); return; }
  znacz('pliki'); await new Promise(q => setTimeout(q, 30));

  let brudne = true; const zmiana = () => { brudne = true; };
  const sc = new Scena(r); sc.zbuduj(info, bryla, Object.fromEntries(obrazy)); znacz('zbuduj'); sc.dodajMape('A_dzien', ld); sc.dodajMape('A_lampy', ll); sc.ustawStan('A');
  const ruch = new Ruch(cv, info, { stuk, zmiana, ciagnij: null });
  const nak = new Nakladki(sc, ruch, $('znaki'), zmiana), me = new Meble(sc, ruch, nak, zmiana, () => json('dane/sondy.json', DANE.sondy)), ar = new Aranzacja(sc, me, zmiana), w = info.wym; ruch.ciagnij = me.ciagnij; me.stan('A');
  const mini = new Plan(w, false); $('mini').append(mini.el); let duzy = null;

  // --- obraz: rozdzielczość, jasność, światło
  let pr = Math.min(devicePixelRatio || 1, 2), wolno = 0, klatki = 0; const ciemny = () => getComputedStyle(document.documentElement).colorScheme.includes('dark');
  const rozmiar = () => { const W = innerWidth, H = innerHeight; r.setPixelRatio(pr); r.setSize(W, H, false); ruch.rozmiar(W, H); kadrUstaw(); };
  const S = { sw: 0, d: 1, l: 0, px: 0, py: 0, pxC: 0, pyC: 0, wolne: [innerWidth, innerHeight], sr: [innerWidth/2, innerHeight/2] };
  const TRYBY = [['Światło: dzień', 1, 0], ['Światło: dzień i lampy', 1, 1], ['Światło: wieczór', 0, 1]];
  function swiatlo(i, od = 650) {
    S.sw = i; const [n, d, l] = TRYBY[i], d0 = S.d, l0 = S.l, t0 = performance.now(), b = $('b-swiatlo'); b.dataset.tryb = i; b.setAttribute('aria-label', n);
    const krok = () => { const t = Math.min(1, (performance.now() - t0)/od), s = gladko(t); S.d = d0 + (d - d0)*s; S.l = l0 + (l - l0)*s; sc.swiatlo(S.d, S.l); if (t < 1) requestAnimationFrame(krok); else sc.odbicia(ukryte()); zmiana(); };
    if (ruch.spokoj || od < 1) { S.d = d; S.l = l; sc.swiatlo(d, l); sc.odbicia(ukryte()); zmiana(); } else krok();
  }
  // --- stan lokalu
  const wczytane = { A: Promise.resolve() };
  const mapy = t => wczytane[t] ||= Promise.all(['dzien', 'lampy'].map(async g => { sc.dodajMape(`${t}_${g}`, await zBloba(await blob(t, g))); if (!lekko) r.initTexture(sc.lm[`${t}_${g}`]); })).catch(e => { wczytane[t] = null; throw e; });
  let zadany = 'A';
  async function stan(t) {
    zadany = t; document.querySelectorAll('[data-stan]').forEach(b => { const s = b.dataset.stan === t; b.setAttribute('aria-checked', s); b.tabIndex = s ? 0 : -1; });
    try { await mapy(t); } catch { podpowiedz('Nie udało się wczytać tego widoku. Spróbuj jeszcze raz.', 4000); return; }
    if (zadany !== t) return; sc.ustawStan(t); if (lekko) for (const q of 'ABC') if (q !== t && wczytane[q]) { sc.usunMape(q + '_dzien'); sc.usunMape(q + '_lampy'); wczytane[q] = null; }
    ar.zastosuj(); me.stan(t); poMeblach(); trasa.opis();
    sc.odbicia(ukryte()); mini.stan(t); duzy?.stan(t); nak.kiedy = 0; zmiana(); if (t === 'B' && me.L.some(m => m.ukr)) raz('ukr', 'Meble, które nie mieszczą się przy obecnej zabudowie, są tu ukryte.');
  }
  // --- meble: przeszkody przy chodzeniu, plan, pasek zaznaczonego mebla
  const ukryte = () => [nak.gw, nak.gm, nak.cel, me.g, me.obr, ...me.odl.map(o => o.g)];
  const rysujMeble = () => { const W = me.widoczne(), L = sc.stan === 'A' ? [] : W.map(m => { const T = TYPY[m.typ]; return [m.x, m.y, T.w, T.g, m.o*Math.PI/4, ['okragly', 'hoker', 'roslina'].includes(m.typ)]; }), i = me.wyb ? W.indexOf(me.wyb) : -1; nak.bezNazw = L.length > 0; mini.meble(L, i); duzy?.meble(L, i); if (ruch.tryb === 'gora') gdzie(true); };
  function poMeblach() { ruch.ustawMaske(sc.stan, sc.stan === 'A' ? [] : me.przeszkodyChodu()); if (ruch.tryb === 'chod' && !ruch.wolne(...ruch.kom(ruch.x, ruch.y))) { const q = ruch.najblizej(ruch.x, ruch.y, 2.5); if (q) ruch.idz(...q); } rysujMeble(); ar.odswiez?.(); }
  me.naZmiane = poMeblach; me.naRuch = rysujMeble; me.wprost = () => ruch.tryb === 'gora' && otwarty === 'aranz';
  me.naWybor = m => { $('mebel').hidden = !m; document.body.classList.toggle('mebel', !!m); if (m) { $('mebel-nazwa').textContent = TYPY[m.typ].n; $('mebel-wym').textContent = wymiar(TYPY[m.typ], true); } miejsce(); rysujMeble(); };
  document.querySelectorAll('[data-mebel]').forEach(b => b.onclick = () => ({ obroc: () => me.obroc(), kopiuj: () => me.kopiuj(), usun: () => me.usun(), ok: () => me.wybierz(null) })[b.dataset.mebel]());
  addEventListener('keydown', e => {
    if (!me.wyb || e.target.closest?.('input')) return; const k = e.key;
    if (k === 'Delete' || k === 'Backspace') { me.usun(); e.preventDefault(); } else if (k === 'r') me.obroc();
    else if (e.shiftKey && k.startsWith('Arrow')) { const o = Math.round((ruch.tryb === 'gora' ? ruch.g.az + Math.PI : ruch.yaw)/(Math.PI/2)), j = { ArrowUp: 0, ArrowLeft: 1, ArrowDown: 2, ArrowRight: 3 }[k] + o; me.przesun(Math.round(Math.cos(j*Math.PI/2))*.05, Math.round(Math.sin(j*Math.PI/2))*.05); e.preventDefault(); }
  });
  document.querySelectorAll('[data-stan]').forEach(b => { b.onclick = () => stan(b.dataset.stan); b.onkeydown = e => { const i = 'ABC'.indexOf(b.dataset.stan) + (e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0); const n = document.querySelector(`[data-stan="${'ABC'[(i + 3) % 3]}"]`); if (n !== b) { n.focus(); n.click(); e.stopPropagation(); e.preventDefault(); } }; });

  // --- podpowiedź
  let pt; function podpowiedz(t, ms = 5000) { const p = $('podp'); p.textContent = nb(t); p.classList.add('jest'); clearTimeout(pt); if (ms) pt = setTimeout(() => p.classList.remove('jest'), ms); }
  const bezPodp = () => $('podp').classList.remove('jest'), byly = new Set(), raz = (k, t) => { if (!byly.has(k)) { byly.add(k); podpowiedz(t, 5000); } };

  // --- stuknięcie w widok
  const ray = new THREE.Raycaster(), nd = new THREE.Vector2();
  function traf(ev) { nd.set(ev.clientX/innerWidth*2 - 1, 1 - ev.clientY/innerHeight*2); ray.setFromCamera(nd, ruch.k); ray.far = 60; return ray.intersectObjects(sc.cel.filter(o => o.visible), false)[0]; }
  function stuk(ev) {
    if (ruch.tryb === 'foto') return; let h = traf(ev); const f = me.trafienie(me.promien(ev.clientX, ev.clientY), h ? h.distance + .02 : 60);
    if (nak.mier && f && !f.luz) h = { point: f.p };
    if (nak.mier) { if (h) { const d = nak.miarkaPunkt(h.point); podpowiedz(d === null ? 'Stuknij drugi punkt.' : `Odległość ${zl(d)} m. Stuknij, żeby zmierzyć od nowa.`, d === null ? 0 : 6000); } return; }
    if (f) { me.wybierz(f.m === me.wyb ? null : f.m); if (me.wyb && ruch.tryb === 'chod') raz('ciag', 'Przeciągnij zaznaczony mebel po podłodze.'); return; }
    if (me.wyb) { me.wybierz(null); return; }
    if (!h) return; bezPodp(); $('b-trasa').hidden = true; const p = h.point, k = ruch.k.position;
    if (ruch.tryb === 'gora') { const q = ruch.najblizej(p.x, p.y, 1.6); if (q) { ustawGora(false); ruch.naDol(q[0], q[1], Math.atan2(2.6 - q[1], 2.6 - q[0])); } return; }
    let x = p.x, y = p.y, yaw = null; const pod = p.z < .06;
    if (!pod) { const d = Math.hypot(p.x - k.x, p.y - k.y), c = Math.min(d, 1.05)/(d || 1); if (d < 1.15) return; x = p.x - (p.x - k.x)*c; y = p.y - (p.y - k.y)*c; }
    const q = ruch.najblizej(x, y, 1.4); if (!q) return; if (!pod) yaw = Math.atan2(p.y - q[1], p.x - q[0]); nak.pokazCel(...q); ruch.idz(q[0], q[1], { yaw });
  }

  // --- widok z góry
  function ustawGora(t) { $('b-gora').setAttribute('aria-pressed', t); $('b-gora').setAttribute('aria-label', t ? 'Wróć do środka' : 'Widok z góry'); sc.czapa.visible = t; document.body.classList.toggle('zgory', t); miejsce(); gdzie(true); }
  $('b-gora').onclick = () => { if (ruch.tryb === 'gora') { bezPodp(); ustawGora(false); ruch.naDol(); } else { ustawGora(true); ruch.naGore(); podpowiedz('Obracaj palcem, przybliżaj dwoma. Stuknij miejsce, żeby w nim stanąć.', 5000); } };
  $('b-swiatlo').onclick = () => { swiatlo((S.sw + 1) % 3); podpowiedz(['Światło dzienne, lampy zgaszone', 'Światło dzienne i lampy (układ lamp przykładowy)', 'Wieczór, same lampy (układ lamp przykładowy)'][S.sw], 2600); };
  if (document.fullscreenEnabled) { $('b-ekran').hidden = false; $('b-ekran').onclick = () => { (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().then(() => screen.orientation?.lock?.('landscape'))).catch(() => {}); }; }   // Android: pełny ekran od razu poziomo

  // --- strzałki na ekranie: przytrzymanie prowadzi, drugi palec może w tym czasie obracać widok
  document.querySelectorAll('[data-ruch]').forEach(b => {
    const k = b.dataset.ruch, pusc = () => { ruch.klaw.delete(k); b.classList.remove('wcisniety'); };
    const wcisnij = () => { bezPodp(); if ($('b-trasa').hidden === false) { $('b-trasa').hidden = true; miejsce(); } ruch.klaw.add(k); b.classList.add('wcisniety'); zmiana(); };
    b.addEventListener('pointerdown', e => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch { /* palec już oderwany */ } wcisnij(); });
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(n, pusc);
    b.addEventListener('contextmenu', e => e.preventDefault());
    b.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (!e.repeat) wcisnij(); } }); b.addEventListener('keyup', pusc); b.addEventListener('blur', pusc);
  });

  // --- panele
  const P = $('panel'), T = $('panel-tresc'); let otwarty = null, skad = null;
  function zamknij() { if (!otwarty) return; const o = otwarty; otwarty = null; ar.odswiez = null; P.hidden = true; $('panel-zakladki').replaceChildren(); P.classList.remove('zakl'); P.classList.remove('wysoki'); document.body.classList.remove('otwarte', 'foto'); nak.miarkaStart(false); nak.ustaw(null); nak.wybierz(-1); if (o === 'foto') { $('kadr').hidden = true; ruch.zKadru(); } duzy = null; miejsce(); document.querySelectorAll('[data-panel]').forEach(b => b.removeAttribute('aria-expanded')); skad?.focus({ preventScroll: true }); bezPodp(); zmiana(); }
  function otworz(n, ty, b) {
    if (otwarty) { const s = b; zamknij(); skad = s; } skad = b; otwarty = n; T.replaceChildren(); T.scrollTop = 0; $('b-trasa').hidden = true; $('panel-tytul').textContent = ty; PANELE[n](T); P.hidden = false; bezPodp(); document.body.classList.add('otwarte'); b?.setAttribute('aria-expanded', 'true'); $('panel-tytul').focus({ preventScroll: true });
    miejsce();
  }
  function miejsce() {          // część ekranu wolna od paneli: tam trafia środek obrazu, kadr zdjęcia, podpowiedzi i pasek mebla
    const W = innerWidth, H = innerHeight, gora = document.body.classList.contains('zgory'), bok = W >= 900 && H >= 500, niski = H <= 480, chowaj = !!otwarty && !bok && !niski && !!me.wyb && !gora;   // przy zaznaczonym meblu panel znika, żeby było widać podłogę
    const r = P.getBoundingClientRect(), jest = otwarty && !P.hidden && !chowaj, l = jest && bok ? r.right : 0, p = jest && niski ? W - r.left : 0, dol = jest && !bok && !niski ? H - r.top : 0, bar = H - $('dol').getBoundingClientRect().top, nad = chowaj ? 2 : dol || (jest && niski || otwarty === 'foto' ? 2 : bar);
    const wPanelu = gora && dol > 0 && otwarty === 'aranz';       // pasek mebla wchodzi wtedy w miejsce zakładek panelu, więc nie zasłania lokalu
    const g = gora ? (W < 600 ? 66 : 14) : 0, d = gora ? nad + (otwarty === 'aranz' && !dol || me.wyb && !otwarty ? 72 : 10) : otwarty === 'plan' && dol ? Math.min(dol, H*.5) : dol; S.wolne = [W - l - p, H - g - d]; S.sr = [(l + W - p)/2, (g + H - d)/2];
    S.pxC = W/2 - S.sr[0]; S.pyC = H/2 - S.sr[1]; document.body.classList.toggle('chowaj', chowaj); document.body.classList.toggle('wpanelu', wPanelu); const s = document.body.style; s.setProperty('--nad', Math.round(nad) + 'px'); s.setProperty('--pas', Math.round(wPanelu ? nad - 66 : nad + 8) + 'px'); s.setProperty('--cx', Math.round(S.sr[0]) + 'px'); s.setProperty('--fw', Math.round(S.wolne[0]) + 'px'); kadrUstaw(); ruch.popraw(); zmiana();
  }
  nak.okno = () => [S.sr[0] - S.wolne[0]/2, S.sr[1] - S.wolne[1]/2, S.sr[0] + S.wolne[0]/2, S.sr[1] + S.wolne[1]/2];
  ruch.wolneMiejsce = () => [S.wolne[0] - 16, S.wolne[1]];
  const PANELE = {
    wymiary(t) {
      nak.ustaw('wymiary'); t.append(el('p', '', 'Wymiary odczytane ze zdjęć, dokładność ok. 3%.'));
      const g = el('div', 'guziki odst'), m = el('button', 'guzik', 'Zmierz między dwoma punktami'), p = el('button', 'guzik', 'Plan z wymiarami'); m.type = p.type = 'button'; m.setAttribute('aria-pressed', 'false');
      m.onclick = () => { const a = !nak.mier; nak.miarkaStart(a); nak.ustaw(a ? 'miarka' : 'wymiary'); m.setAttribute('aria-pressed', a); if (a) podpowiedz('Stuknij pierwszy punkt na ścianie, podłodze lub meblu.', 0); else bezPodp(); };
      p.onclick = () => otworz('plan', 'Plan lokalu', $('mini')); g.append(m, p); t.append(g);
    },
    media(t) {
      nak.ustaw('media'); const l = el('ol', 'lista'); nak.punkty.forEach((q, i) => { const li = el('li'), b = el('button'), s = el('span'); b.type = 'button'; b.append(el('span', 'nr', i + 1), s); s.append(el('b', '', q.n), el('small', '', q.o)); b.onclick = () => pokaz(i); li.append(b); l.append(li); q.li = b; });
      t.append(el('p', 'cichy', 'Małe kropki to widoczne gniazda elektryczne.'), l);
    },
    aranz(t) { if (sc.stan === 'A') stan('C'); me.przygotuj().catch(() => {}); P.classList.add('zakl'); ar.panel(t, $('panel-zakladki'), () => { if (otwarty === 'aranz' && !P.hidden) miejsce(); }); },
    plan(t) {
      P.classList.add('wysoki'); duzy = new Plan(w, true); duzy.stan(sc.stan); rysujMeble(); t.append(duzy.el); duzy.el.addEventListener('click', ev => { const q = duzy.punkt(ev); if (q) idzDo(q[0], q[1], null); });
      t.append(el('p', 'cichy', 'Stuknij miejsce na planie, żeby tam przejść.')); const l = el('div', 'guziki odst'), b0 = el('button', 'guzik', 'Wejście'); b0.type = 'button'; b0.onclick = () => idzDo(2.47, .5, Math.PI/2); const bt = el('button', 'guzik glowny', 'Oprowadź mnie'); bt.type = 'button'; bt.onclick = () => { zamknij(); trasa.start(); }; l.append(bt, b0);
      for (const p of nak.pokoje) { const b = el('button', 'guzik', p.nazwa); b.type = 'button'; b.onclick = () => idzDo(p.id === 'sala' ? 1.2 : p.cel[0], p.id === 'sala' ? 1.35 : p.cel[1], p.id === 'sala' ? .1 : p.cel[2]); l.append(b); } t.append(l);
      const tb = el('table', 'tab odst'), tr = (a, b) => { const r = el('tr'); r.append(el('td', '', a), el('td', '', b)); tb.append(r); };
      tr('Sala z kuchnią', `${zl(w.W)} × ${zl(w.D)} m, ${m2(w.W*w.D)}`); tr('Zaplecze', `${zl(w.XE - w.XW)} × ${zl(w.DN - w.DS)} m, ${m2((w.XE - w.XW)*(w.DN - w.DS))}`); tr('WC', `${zl(w.XV)} × ${zl(w.DN - w.DS)} m, ${m2(w.XV*(w.DN - w.DS))}`); tr('Wysokość', `${zl(w.H)} m`); tr('Witryna', `${zl(w.ox1 - w.ox0)} × ${zl(w.ot - w.sill)} m, parapet ${zl(w.sill)} m`); t.append(tb);
    },
    foto(t) {
      document.body.classList.add('foto'); if (sc.stan !== 'A') stan('A'); if (ruch.tryb === 'gora') { sc.czapa.visible = false; $('b-gora').setAttribute('aria-pressed', 'false'); document.body.classList.remove('zgory'); }
      const p = el('p', '', ''), s = el('input'); p.id = 'foto-opis'; s.type = 'range'; s.min = 0; s.max = 100; s.value = 50; s.id = 'foto-suwak'; s.setAttribute('aria-label', 'Zdjęcie albo model'); s.oninput = () => wytrzyj(+s.value); const ta = el('div', 'tasma');
      FOTO.filter(([c]) => info.kam[c]).forEach(([c, o]) => { const b = el('button'), i = el('img'); b.type = 'button'; i.src = `foto/${c}_m.webp`; i.alt = o; i.width = 66; i.height = 88; i.loading = 'lazy'; b.append(i); b.onclick = () => zdjecie(c, o, b, ta); ta.append(b); }); t.append(p, s, ta); ta.firstChild.click();
    }
  };
  $('panel-zamknij').onclick = zamknij; addEventListener('keydown', e => { if (e.key === 'Escape') { if (me.wyb) me.wybierz(null); else zamknij(); } });
  ar.poKolorach = () => { sc.odbicia(ukryte()); zmiana(); };
  ar.przed = async cel => { if (sc.stan === 'A' || cel && sc.stan !== cel) await stan('C'); };      // gotowe układy są pomyślane na pusty lokal
  ar.poUkladzie = () => { if (ruch.tryb === 'chod') { ustawGora(true); ruch.naGore(); } raz('uklad', 'Przeciągnij mebel albo stuknij podłogę, żeby wejść.'); };
  document.querySelectorAll('[data-panel]').forEach(b => b.onclick = () => otwarty === b.dataset.panel ? zamknij() : otworz(b.dataset.panel, b.textContent.trim(), b)); $('mini').onclick = () => otwarty === 'plan' ? zamknij() : otworz('plan', 'Plan lokalu', $('mini'));
  const trasa = new Trasa(w, ruch, { idz: (x, y, k, h) => idzDo(x, y, k, h), stan: () => sc.stan, zmiana: () => { $('b-trasa').hidden = true; miejsce(); } }); $('b-trasa').onclick = () => { bezPodp(); trasa.start(); };
  function idzDo(x, y, yaw, pitch = -.05) { const q = ruch.najblizej(x, y, 1.6); if (!q) return; if (ruch.tryb === 'gora') { ustawGora(false); ruch.naDol(q[0], q[1], yaw ?? undefined, pitch); } else ruch.idz(q[0], q[1], { yaw, pitch }); }
  function pokaz(i) {
    const q = nak.punkty[i]; nak.wybierz(i); if (q.st && !q.st.includes(sc.stan)) stan('B'); const c = ruch.najblizej(q.z[0], q.z[1], 1.5); if (!c) return; if (ruch.tryb === 'gora') ustawGora(false), ruch.tryb = 'chod', [ruch.x, ruch.y] = c;
    const d = Math.hypot(q.p[0] - c[0], q.p[1] - c[1]); ruch.idz(c[0], c[1], { yaw: Math.atan2(q.p[1] - c[1], q.p[0] - c[0]), pitch: Math.max(-.9, Math.min(.95, Math.atan2(q.p[2] - 1.6, d))) });
  }
  nak.wybrano = i => { nak.wybierz(i); if (otwarty === 'media') { nak.punkty[i].li.scrollIntoView({ block: 'start', behavior: ruch.spokoj ? 'auto' : 'smooth' }); nak.punkty[i].li.focus({ preventScroll: true }); } };

  // --- porównanie ze zdjęciem
  let kad = null; const kadrWys = () => Math.max(200, Math.min(S.wolne[1] - 20, (S.wolne[0] - 20)*4/3));
  function kadrUstaw() { if (!kad) return; const h = kadrWys(), d = $('kadr'); Object.assign(d.style, { width: h*.75 + 'px', height: h + 'px', left: S.sr[0] + 'px', top: S.sr[1] + 'px' }); }
  function wytrzyj(v) { $('kadr-foto').style.clipPath = `inset(0 ${100 - v}% 0 0)`; $('kadr-kres').style.left = v + '%'; document.querySelector('.kadr-op.lewo').hidden = v < 18; document.querySelector('.kadr-op.prawo').hidden = v > 82; }
  function zdjecie(c, o, b, ta) {
    kad = c; ta.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); $('foto-opis').textContent = nb(o); $('kadr').hidden = true; const im = $('kadr-foto'); im.alt = 'Zdjęcie: ' + o;
    let ile = 0; const gotowe = () => { if (++ile < 2 || kad !== c || otwarty !== 'foto') return; kadrUstaw(); wytrzyj(+$('foto-suwak').value); $('kadr').hidden = false; };
    im.onload = gotowe; im.onerror = () => { $('foto-opis').textContent = o + ' (zdjęcie się nie wczytało)'; }; im.src = `foto/${c}.webp`;
    requestAnimationFrame(() => ruch.kadr(info.kam[c], kadrWys(), gotowe));
  }

  // --- gdzie jestem
  let ost = ''; function gdzie(wymus) {
    const g = ruch.tryb === 'gora' || document.body.classList.contains('zgory'), id = g ? 'g' : ruch.y < 2.62 ? 's' : ruch.y < w.D + .06 ? 'k' : ruch.x < w.XW - .05 ? 'w' : 'z'; if (id === ost && !wymus) return; ost = id;
    const n = me.g.visible ? me.miejsca() : 0, [a, b] = { g: ['Widok z góry', n ? 'miejsca siedzące: ' + n : 'razem ok. ' + Math.round(w.W*w.D + (w.XE - w.XW + w.XV)*(w.DN - w.DS)) + ' m²'], s: ['Sala', 'z kuchnią ' + m2(w.W*w.D)], k: ['Kuchnia', 'z salą ' + m2(w.W*w.D)], z: ['Zaplecze', m2((w.XE - w.XW)*(w.DN - w.DS))], w: ['WC', m2(w.XV*(w.DN - w.DS))] }[id]; $('gdzie-nazwa').textContent = a; $('gdzie-opis').textContent = b;
  }

  // --- pętla: rysuję tylko wtedy, gdy coś się zmieniło
  let pop = performance.now(), jasC = null; const tmp = new THREE.Vector3();
  function klatka(teraz) {
    requestAnimationFrame(klatka); const dt = Math.min(.05, (teraz - pop)/1000), surowe = teraz - pop; pop = teraz;
    const zyje = ruch.krok(dt); const g = ruch.tryb === 'gora'; const poz = ruch.k.position, kier = ruch.k.getWorldDirection(tmp), cel = g ? sc.jasnosc(poz, true) : Math.sqrt(sc.jasnosc(poz)*sc.jasnosc({ x: poz.x + kier.x*1.5, y: poz.y + kier.y*1.9 }));
    if (jasC === null) jasC = cel; const dj = cel - jasC; if (Math.abs(dj) > cel*.004) { jasC += dj*(1 - Math.exp(-dt*3.6)); brudne = true; } wsp.uE.value = jasC;
    if (Math.abs(S.pxC - S.px) + Math.abs(S.pyC - S.py) > .5) { const q = ruch.spokoj ? 1 : 1 - Math.exp(-dt*11); S.px += (S.pxC - S.px)*q; S.py += (S.pyC - S.py)*q; brudne = true; } else { S.px = S.pxC; S.py = S.pyC; }
    if (!(zyje || brudne || nak.celT > 0)) { if (nak.tryb || g) nak.odswiez(dt, teraz, false); return; }
    brudne = false; const k = ruch.k; if (S.px || S.py) { k.setViewOffset(ruch.w, ruch.h, S.px, S.py, ruch.w, ruch.h); k.updateProjectionMatrix(); } else if (k.view) { k.clearViewOffset(); k.updateProjectionMatrix(); }
    sc.sc.background.set(g ? (ciemny() ? '#101418' : '#dfe3e6') : '#000000'); sc.ulica.visible = sc.jezdnia.visible = sc.szkla.visible = !g; r.render(sc.sc, k); nak.odswiez(dt, teraz, zyje); gdzie();
    const pf = 2*Math.atan(Math.tan(k.fov*Math.PI/360)*k.aspect); mini.ja(ruch.x, ruch.y, ruch.yaw, pf, g); duzy?.ja(ruch.x, ruch.y, ruch.yaw, pf, g);
    if (zyje && surowe < 200) { klatki++; if (surowe > 27) wolno++; if (klatki >= 45) { if (wolno > 26 && pr > 1.05) { pr = Math.max(1, pr*.8); r.setPixelRatio(pr); r.setSize(innerWidth, innerHeight, false); } klatki = wolno = 0; } }
  }
  addEventListener('resize', () => { rozmiar(); miejsce(); }); matchMedia('(prefers-color-scheme: dark)').addEventListener('change', zmiana); new MutationObserver(zmiana).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); }); cv.addEventListener('webglcontextrestored', () => { sc.odbicia(ukryte()); zmiana(); });

  // --- wejście
  if (dane.x !== undefined) { ruch.x = dane.x; ruch.y = dane.y; ruch.yaw = dane.yaw; ruch.pitch = dane.pitch; Object.assign(ar.w, dane.ar || {}); } else ar.przypomnij();
  znacz('ui'); rozmiar(); swiatlo(dane.sw ?? 0, 0); miejsce(); znacz('odbicia'); if (dane.stan && dane.stan !== 'A') stan(dane.stan); requestAnimationFrame(klatka);
  await new Promise(q => setTimeout(q, 60)); znacz('widac'); $('start').classList.add('gotowe'); setTimeout(() => $('start').remove(), 700);
  if (dane.x === undefined) { $('b-trasa').hidden = false; miejsce(); const pion = matchMedia('(pointer: coarse)').matches && innerHeight > innerWidth*1.15; setTimeout(() => podpowiedz(pion ? 'Obróć telefon poziomo, będzie wygodniej. Strzałki prowadzą, palec obraca widok.' : 'Strzałki prowadzą, palec obraca widok. Stuknij podłogę, żeby podejść.', 9000), 700); }
  window.claude?.hot?.snapshot?.(() => ({ x: ruch.x, y: ruch.y, yaw: ruch.yaw, pitch: ruch.pitch, stan: sc.stan, sw: S.sw, ar: ar.w, me: me.spis() }));
  window.spacer = { czasy, trasa, r, info, ar, me, ruch, sc, nak, S, stan, swiatlo, otworz, zamknij, zmiana, THREE };           // do testów
  setTimeout(async () => { try { for (const t of 'CB') await (lekko ? Promise.all([blob(t, 'dzien'), blob(t, 'lampy')]) : mapy(t)); await me.przygotuj(); const z = dane.me ?? me.zapamietane(); if (z.length && !me.L.length && !me.hist.length) me.ustaw(z); } catch { /* wczyta się przy pierwszym użyciu */ } }, 2200);
}
const h = window.claude?.hot; if (h?.ready) h.ready(start); else start(h?.data ?? {});
