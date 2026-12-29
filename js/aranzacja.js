// Przymiarka: kolory ścian, podłogi i sufit, meble z katalogu i gotowe układy.
import { TYPY, KATALOG, UKLADY, wymiar } from './meble.js';
import { nb } from './plan.js';

export const SCIANY = [
  [null, 'Dziś', 'linear-gradient(135deg,#c6cad4 50%,#cfd79c 50%)'], ['#f3f0ea', 'Biel'], ['#ddcfb8', 'Piasek'], ['#a8b79f', 'Szałwia'], ['#2f4a3f', 'Zieleń'], ['#2c3b54', 'Granat'], ['#b6664a', 'Terakota'], ['#dab6ab', 'Róż'], ['#3f4347', 'Grafit']
];
export const PODLOGI = [
  [null, 'Dziś', 'url(tex/podloga.webp)'],
  [{ tex: 'dab', tw: 1.6, th: 1.6, r: .45, sp: .6 }, 'Dąb', 'url(tex/dab.webp)'], [{ tex: 'orzech', tw: 1.6, th: 1.6, r: .42, sp: .6 }, 'Orzech', 'url(tex/orzech.webp)'],
  [{ tex: 'beton', tw: 2.4, th: 2.4, r: .4, sp: .7 }, 'Beton', 'url(tex/beton.webp)'], [{ tex: 'gres', tw: 1.2, th: 1.2, r: .28, sp: 1 }, 'Gres', 'url(tex/gres.webp)'], [{ tex: 'lastryko', tw: 1.4, th: 1.4, r: .25, sp: 1 }, 'Lastryko', 'url(tex/lastryko.webp)']
];
export const SUFITY = [[null, 'Dziś', 'url(tex/sufit.webp)'], ['#f4f4f2', 'Gładki biały'], [{ barwa: '#a9adb0' }, 'Płyty szare', '#a9adb0'], [{ barwa: '#4a4f54' }, 'Płyty grafit', '#4a4f54'], [{ barwa: '#26292c' }, 'Płyty czarne', '#26292c']];
const PAMIEC = 'spacer-kolory';
const el = (n, kl, t) => { const e = document.createElement(n); if (kl) e.className = kl; if (t !== undefined) e.textContent = nb(t); return e; };

export class Aranzacja {
  constructor(scena, meble, zmiana) { this.s = scena; this.m = meble; this.zmiana = zmiana; this.w = { sciany: 0, podloga: 0, sufit: 0 }; this.zakl = 'meble'; this.przed = async () => {}; this.poUkladzie = this.poKolorach = () => {}; }
  zastosuj() { const a = this.s.stan === 'A', w = this.w; this.s.maluj(a ? { sciany: null, podloga: null, sufit: null } : { sciany: SCIANY[w.sciany][0], podloga: PODLOGI[w.podloga][0], sufit: SUFITY[w.sufit][0] }); this.zmiana(); }   // widok „Dziś” zostaje taki, jaki jest naprawdę
  zapisz() { try { localStorage.setItem(PAMIEC, JSON.stringify([this.w, !!this.zUkladu])); } catch { /* pamięć przeglądarki bywa zablokowana */ } }
  przypomnij() {                // kolory z poprzedniej wizyty; telefon potrafi zamknąć kartę w tle
    try { const [w, u] = JSON.parse(localStorage.getItem(PAMIEC)); for (const [k, L] of [['sciany', SCIANY], ['podloga', PODLOGI], ['sufit', SUFITY]]) if (L[w[k]]) this.w[k] = w[k]; this.zUkladu = !!u; } catch { /* nic nie zapisano */ }
  }
  rzad(tyt, lista, klucz, kl = '') {
    const f = document.createDocumentFragment(), h = el('h3', '', tyt), d = el('div', 'pr ' + kl); d.setAttribute('role', 'group'); d.setAttribute('aria-label', tyt);
    lista.forEach(([v, n, tlo], i) => { const b = el('button'), k = el('i'); b.type = 'button'; k.style.background = tlo || v; if (tlo?.startsWith('url')) k.style.backgroundSize = 'cover'; b.append(k, n); b.setAttribute('aria-pressed', this.w[klucz] === i); b.onclick = async () => { this.w[klucz] = i; this.zUkladu = false; this.zapisz(); d.querySelectorAll('button').forEach((x, j) => x.setAttribute('aria-pressed', j === i)); await this.przed(); this.zastosuj(); this.poKolorach(); }; d.append(b); });
    f.append(h, d); return f;
  }
  meble(t) {
    const u = el('div', 'uklady'), k = el('div', 'pr kat'), p = el('p', 'cichy'); u.setAttribute('role', 'group'); u.setAttribute('aria-label', 'Gotowe układy'); k.setAttribute('role', 'group'); k.setAttribute('aria-label', 'Dodaj mebel');
    const g = (n, f, kl = '') => { const b = el('button', 'guzik ' + kl, n); b.type = 'button'; b.onclick = f; u.append(b); return b; };
    for (const [id, q] of Object.entries(UKLADY)) g(q.n, async () => { await this.przed('C'); await this.m.wczytaj(); if (!(this.w.sciany + this.w.podloga + this.w.sufit) || this.zUkladu) { this.w = { ...q.kol }; this.zUkladu = true; this.zapisz(); this.zastosuj(); this.poKolorach(); } this.m.uklad(id); this.poUkladzie(); });
    const c = g('Cofnij', () => this.m.cofnij(), 'plaski'), w = g('Usuń wszystko', () => this.m.wyczysc(), 'plaski');
    KATALOG.forEach((id, i) => { const T = TYPY[id], b = el('button'), o = el('i'), s = el('small', '', wymiar(T).split(',')[0]); b.type = 'button'; o.style.backgroundPosition = `${i/(KATALOG.length - 1)*100}% 0`; b.append(o, T.n, s); b.onclick = async () => { await this.przed(); await this.m.wczytaj(); this.m.dodaj(id); }; k.append(b); });
    this.odswiez = () => { if (!p.isConnected) return; const n = this.m.miejsca(), m = this.m.L.length; p.textContent = nb(m ? `Miejsca siedzące: ${n}. Stuknij mebel i przeciągnij go w inne miejsce.` : 'Wybierz gotowy układ albo dodawaj meble pojedynczo.'); c.disabled = !this.m.hist.length; w.disabled = !m; };
    t.append(u, k, p); this.odswiez();
  }
  kolory(t) { this.odswiez = null; t.append(this.rzad('Ściany', SCIANY, 'sciany'), this.rzad('Podłoga', PODLOGI, 'podloga', 'kw'), this.rzad('Sufit', SUFITY, 'sufit', 'kw')); }
  panel(t, gdzie, poZmianie) {
    const z = el('div', 'stany dwa'), c = el('div'); z.setAttribute('role', 'tablist');
    const L = [['meble', 'Meble'], ['kolory', 'Kolory i podłogi']].map(([id, n]) => { const b = el('button', '', n); b.type = 'button'; b.setAttribute('role', 'tab'); b.onclick = () => pokaz(id); z.append(b); return [id, b]; });
    const pokaz = id => { this.zakl = id; for (const [q, b] of L) b.setAttribute('aria-selected', q === id); c.replaceChildren(); this[id](c); poZmianie?.(); }; gdzie.replaceChildren(z); t.append(c); pokaz(this.zakl);
  }
}
