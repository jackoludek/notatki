// Ile czego używasz (Jacek, 7.12.2026: „inteligentnie uczyć, czego najczęściej używam, i to głównie wyświetlać, a reszta
// colapsable do kropek”). Każde działanie z paska nad notatką, paska formatowania i menu ma licznik, który z czasem
// słabnie (połowa po 21 dniach), więc na widoku stoi to, czego używasz teraz, a nie przed miesiącem. Reszta czeka pod ⋯
// i wraca na widok, gdy zaczniesz jej używać. Kolejność na widoku zostaje Twoja (przeciąganie, js/kolejnosc.js):
// zmienia się tylko to, co widać. Liczniki leżą na tym urządzeniu (localStorage), bez wysyłania gdziekolwiek.
const KLUCZ = 'ikeeper.uzycie';
const POLOWA_MS = 21 * 24 * 3600 * 1000;
// Rzecz z widoku spada pod ⋯ dopiero, gdy schowana ma wyraźnie więcej użyć (bez skakania przycisków po jednym kliku).
const ZAPAS = 1.5;
let dane = null;
let timer = 0;

function wczytaj() {
  if (dane) return dane;
  try {
    const v = JSON.parse(localStorage.getItem(KLUCZ) || '{}');
    dane = v && typeof v === 'object' ? v : {};
  } catch {
    dane = {};
  }
  return dane;
}

function zapiszPozniej() {
  clearTimeout(timer);
  timer = setTimeout(() => {
    try {
      localStorage.setItem(KLUCZ, JSON.stringify(dane));
    } catch {
      /* bez pamięci przeglądarki liczniki zostają do zamknięcia okna */
    }
  }, 500);
}

/** Wynik rzeczy teraz: suma użyć ważona wiekiem. `start` – waga na początek, zanim cokolwiek policzono. */
export function wynik(id, start = 0) {
  const w = wczytaj()[id];
  if (!w) return start;
  return w[0] * 0.5 ** ((Date.now() - w[1]) / POLOWA_MS);
}

export function wszystkoNaWidoku() {
  try {
    return localStorage.getItem('ikeeper.uzycie.wszystko') === '1';
  } catch {
    return false;
  }
}

/** Jedno użycie rzeczy `id`. */
export function uzyto(id, start = 0) {
  const d = wczytaj();
  d[id] = [wynik(id, start) + 1, Date.now()];
  zapiszPozniej();
}

/**
 * Które z `rzeczy` stoją na widoku: najwyżej `ile` z najwyższym wynikiem (rzecz: { id, start }). `teraz` – zbiór
 * widocznych do tej pory: zostają, póki schowana nie ma wyraźnie więcej (ZAPAS). Remis wygrywa wcześniejsza na liście.
 */
export function naWidoku(rzeczy, ile, teraz = null) {
  // Testy układu i przeciągania (narzedzia\test-kolejnosc.ps1, test-uklad.ps1) mierzą wszystkie przyciski naraz.
  if (wszystkoNaWidoku()) return new Set(rzeczy.map((r) => r.id));
  const punkty = rzeczy.map((r, i) => ({ id: r.id, i, p: wynik(r.id, r.start || 0) + (teraz && teraz.has(r.id) ? 0.0001 : 0) }));
  const kolejnosc = [...punkty].sort((a, b) => b.p - a.p || a.i - b.i);
  const wybrane = new Set(kolejnosc.slice(0, ile).map((x) => x.id));
  if (teraz && teraz.size) {
    // Bez skakania: schowana wchodzi tylko z wynikiem ZAPAS razy większym niż najsłabsza widoczna, którą by wypchnęła.
    const zostaje = new Set([...teraz].filter((id) => rzeczy.some((r) => r.id === id)));
    for (const x of kolejnosc) {
      if (zostaje.size < ile && !zostaje.has(x.id)) zostaje.add(x.id);
    }
    for (const x of kolejnosc) {
      if (zostaje.has(x.id) || !wybrane.has(x.id)) continue;
      const slaba = [...zostaje].map((id) => punkty.find((q) => q.id === id)).sort((a, b) => a.p - b.p || b.i - a.i)[0];
      if (slaba && x.p > slaba.p * ZAPAS + 0.5) {
        zostaje.delete(slaba.id);
        zostaje.add(x.id);
      }
    }
    while (zostaje.size > ile) {
      const slaba = [...zostaje].map((id) => punkty.find((q) => q.id === id)).sort((a, b) => a.p - b.p || b.i - a.i)[0];
      zostaje.delete(slaba.id);
    }
    return zostaje;
  }
  return wybrane;
}