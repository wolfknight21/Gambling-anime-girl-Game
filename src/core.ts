// Estado compartido, utilidades y la parte de la interfaz común a todos los modos.
import { sfx } from './audio';

export type Who = 'you' | 'her';
export type Mode = 'ruleta' | 'bj' | 'sl' | 'cd';
export interface Face { eyes: string; mouth: string; blush: number; green?: number }

export const $ = (id: string) => document.getElementById(id) as HTMLButtonElement;
export const pick = <T,>(a: T[]): T => a[(Math.random() * a.length) | 0];
export const other = (w: Who): Who => (w === 'you' ? 'her' : 'you');
export const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export const MOODS: Record<string, Face> = {
  idle: { eyes: 'open', mouth: 'smile', blush: 0.35 },
  smug: { eyes: 'half', mouth: 'smug', blush: 0.35 },
  happy: { eyes: 'closed', mouth: 'laugh', blush: 0.5 },
  shock: { eyes: 'wide', mouth: 'open', blush: 0.2 },
  sick: { eyes: 'half', mouth: 'wavy', blush: 0.2, green: 0.55 },
  tipsy: { eyes: 'spiral', mouth: 'smile', blush: 0.8 },
  lose: { eyes: 'spiral', mouth: 'wavy', blush: 0.6, green: 0.4 },
  think: { eyes: 'half', mouth: 'frown', blush: 0.35 },
};

export const LINES: Record<string, string[]> = {
  start: ['Bienvenido a mi bar. Aquí se paga con aguante, no con dinero.', '¿Otra víctima? Digo... ¿otro cliente?', 'Siéntate. Los shots malditos no muerden. Mucho.'],
  youSafe: ['¿Limpio? Qué suerte tan aburrida.', 'Sigue, sigue. Te estoy viendo.', 'Hmm, ese era de los buenos.'],
  youBad: ['¡Jajaja! Esa cara no tiene precio.', 'Uy, ese venía con sorpresa.', 'Salud... o lo que te quede de ella.'],
  herSafe: ['Delicioso. Te toca sufrir a ti.', 'Fresquito y sin maldición.', 'Lo sabía.'],
  herBad: ['Ugh... eso... no estaba en la carta...', '¿Quién sirvió esto?', 'Mi estómago divino protesta.'],
  giveSafe: ['¿Me invitas? Qué generosidad. Y estaba limpio.', 'Gracias por el detalle. Ahora me toca.'],
  giveBad: ['¡Tramposo! Me las vas a pagar.', 'Eso fue a propósito, ¿verdad?'],
  item: ['Ah, ¿con trucos ahora?', 'Usar objetos es de cobardes. Me encanta.'],
  round: ['Nueva charola, recién servida.', 'Rellenando... no mires cuáles maldigo.'],
  think: ['Déjame pensar...', 'Mmm, ¿cuál será?', 'Este tiene buena pinta.'],
};

// Estado global que se guarda en el navegador
export const G: any = { mode: 'ruleta' as Mode, chips: 100, mareo: { you: 0, her: 0 }, bet: 10, bj: null, cd: null, mood: 'idle', say: '', music: false, endOn: 0 };
try { Object.assign(G, JSON.parse(localStorage.getItem('brindis-g') || 'null') || {}); } catch {}
G.endOn = 0;
export const rec = { w: 0, l: 0 };
try { Object.assign(rec, JSON.parse(localStorage.getItem('brindis-rec') || 'null') || {}); } catch {}
export const saveRec = () => { try { localStorage.setItem('brindis-rec', JSON.stringify(rec)); } catch {} };

// Estado que cambia de valor (no solo de contenido): la ruleta en curso y si hay una animación corriendo
export const st: { S: any; busy: boolean } = { S: null, busy: false };

const saveAll = () => {
  try {
    localStorage.setItem('brindis-g', JSON.stringify(G));
    localStorage.setItem('brindis-s', JSON.stringify(st.S));
  } catch {}
};

export function say(mood: string, text: string) { G.mood = mood; G.say = text; }

// Mirra (3D) y los dibujos de cada modo se registran aquí desde main.ts
export const hooks: { mirra: null | { mood(f: Face, name: string): void; drink(): void }; renderers: Partial<Record<Mode, () => void>> } = { mirra: null, renderers: {} };

export function hit() {
  const s = $('stage');
  document.body.classList.remove('hurt'); s.classList.remove('shake');
  void s.offsetWidth;
  s.classList.add('shake'); document.body.classList.add('hurt');
}

let prevChips: number | null = null;
function chipFx() {
  if (prevChips !== null && G.chips !== prevChips) {
    const d = G.chips - prevChips, s = document.createElement('span');
    s.className = 'float'; s.style.color = d > 0 ? 'var(--ok)' : 'var(--bad)'; s.textContent = (d > 0 ? '+' : '') + d;
    $('chips').appendChild(s); setTimeout(() => s.remove(), 1200);
  }
  prevChips = G.chips;
}

function setMood() {
  const low = G.mode === 'ruleta' ? st.S?.hp.her === 1 : G.mareo.her >= 3;
  const name = low && G.mood === 'idle' ? 'tipsy' : G.mood;
  hooks.mirra?.mood(MOODS[name] || MOODS.idle, name);
}

function renderMareo() {
  for (const w of ['you', 'her'] as Who[])
    $(w === 'you' ? 'hpYou' : 'hpHer').innerHTML = `<b>${w === 'you' ? 'Tu mareo' : 'Mareo de Mirra'}</b><div class="pips">${Array.from({ length: 5 }, (_, i) => `<i class="pip${i < G.mareo[w] ? '' : ' off'}" style="border-color:var(--gold);${i < G.mareo[w] ? 'background:var(--gold)' : ''}"></i>`).join('')}</div>`;
  $('end').classList.toggle('on', !!G.endOn);
}

export function render() {
  document.querySelectorAll<HTMLElement>('#modes [data-m]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.m === G.mode)));
  for (const m of ['ruleta', 'bj', 'sl', 'cd']) $('p-' + m).hidden = G.mode !== m;
  const chips = $('chips');
  if (chips.firstChild) chips.firstChild.textContent = G.chips + ' fichas'; else chips.append(G.chips + ' fichas');
  chipFx();
  $('say').textContent = G.say;
  if (G.mode !== 'ruleta') renderMareo();
  hooks.renderers[G.mode as Mode]?.();
  setMood(); saveAll();
}

export function showEnd(t: string, p: string) {
  G.endOn = 1; $('endT').textContent = t; $('endP').textContent = p; $('again').hidden = true; $('ok').hidden = false;
}

// Tomar un shot en los modos de casino: sube el mareo y quien llega a 5 se desmaya
export function chug(w: Who, n = 1) {
  G.mareo[w] = Math.min(5, G.mareo[w] + n); sfx.gulp();
  if (w === 'her') hooks.mirra?.drink();
  if (w === 'you') { setTimeout(sfx.bad, 250); hit(); }
  if (G.mareo[w] >= 5) {
    G.mareo = { you: 0, her: 0 };
    if (w === 'her') { G.chips += 150; showEnd('Mirra se desmayó', 'Se quedó dormida sobre la barra. Te llevas 150 fichas de su caja.'); say('lose', 'zzz... *hic*... un shot más...'); }
    else { const l = Math.floor(G.chips / 2); G.chips -= l; showEnd('Te desmayaste', `Despiertas sin ${l} fichas. Mirra jura que no sabe nada.`); say('happy', 'Qué bien duermes. Tus fichas también.'); }
  }
}

export function betBtns(id: string, dis: boolean) {
  $(id).innerHTML = [10, 25, 50, 100].map((v) => `<button class="chip" data-v="${v}" aria-pressed="${G.bet === v}" ${dis || v > G.chips ? 'disabled' : ''}>${v}</button>`).join('') +
    (G.chips < 10 && !dis ? `<button class="item" data-loan>Préstamo de Mirra<span>50 fichas a cambio de un shot</span></button>` : '');
}
export function betClick(e: Event) {
  const b = (e.target as HTMLElement).closest('button') as HTMLButtonElement | null;
  if (!b || b.disabled) return; sfx.click();
  if (b.hasAttribute('data-loan')) { G.chips += 50; chug('you'); say('smug', 'Te las presto. Los intereses se pagan en tragos.'); }
  else G.bet = +b.dataset.v!;
  render();
}

export const MODE_LINES: Record<Mode, () => string> = {
  ruleta: () => pick(LINES.start),
  bj: () => '¿Unas manos de cartas? Yo reparto, tú bebes.',
  sl: () => 'Mi máquina favorita. Casi nunca paga... a los demás.',
  cd: () => (G.cd ? '¿Seguimos con nuestro pacto?' : 'Juguemos a las manos del diablo. Tus pactos contra mi meta.'),
};
