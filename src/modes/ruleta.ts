// Ruleta de shots: eliges un shot y decides quién se lo toma. Algunos están malditos.
import { $, G, st, rec, saveRec, pick, other, wait, say, render, hit, hooks, LINES, type Who } from '../core';
import { sfx } from '../audio';

const MAX = 3;
const ITEMS: Record<string, { n: string; d: string }> = {
  olfato: { n: 'Olfatear', d: 'Revela un shot' },
  agua: { n: 'Agua', d: '+1 aguante' },
  chile: { n: 'Chile', d: 'Su próximo maldito quita 2' },
  hielo: { n: 'Hielo', d: 'Pierde su próximo turno' },
};
const glass = (c: string | 0) => `<svg viewBox="0 0 46 62"><path d="M4 4H42L37 58H9Z" fill="#ffffff22" stroke="#fff" stroke-width="2.5"/>${c ? `<path d="M7 18H39L36.5 55H9.5Z" fill="${c}"/>` : ''}</svg>`;

const S = () => st.S;
const addLog = (t: string) => { S().log.unshift(t); S().log = S().log.slice(0, 6); };

export function newGame() {
  st.S = { hp: { you: MAX, her: MAX }, items: { you: [], her: [] }, flags: { you: { chile: 0, hielo: 0 }, her: { chile: 0, hielo: 0 } },
    shots: [], round: 0, turn: 'you', sel: -1, ai: -1, over: '', log: [] };
  say('idle', pick(LINES.start));
  newRound(true);
}

function newRound(first = false) {
  const s = S(); s.round++;
  const n = Math.min(5 + s.round, 9), b = Math.min(1 + Math.ceil(s.round / 2) + (Math.random() < 0.4 ? 1 : 0), n - 2);
  const bad = new Set<number>(); while (bad.size < b) bad.add((Math.random() * n) | 0);
  s.shots = Array.from({ length: n }, (_, i) => ({ bad: bad.has(i), gone: 0, kyou: 0, kher: 0 }));
  for (const w of ['you', 'her'] as Who[]) for (let i = 0; i < 2; i++) if (s.items[w].length < 5) s.items[w].push(pick(Object.keys(ITEMS)));
  addLog(`Ronda ${s.round}: ${n} shots, ${b} malditos. Cada quien recibe 2 objetos.`);
  if (!first) say('idle', pick(LINES.round));
}

export function renderRuleta() {
  const s = S(), rem = s.shots.filter((x) => !x.gone), rb = rem.filter((x) => x.bad).length;
  for (const w of ['you', 'her'] as Who[]) {
    const f = s.flags[w];
    $(w === 'you' ? 'hpYou' : 'hpHer').innerHTML = `<b>${w === 'you' ? 'Tu aguante' : 'Aguante de Mirra'}</b><div class="pips">${Array.from({ length: MAX }, (_, i) => `<i class="pip${i < s.hp[w] ? '' : ' off'}"></i>`).join('')}</div>` +
      (f.chile ? '<span class="flag">Enchilado: su próximo maldito quita 2</span>' : '') + (f.hielo ? '<span class="flag">Congelado: pierde un turno</span>' : '');
  }
  $('turn').textContent = s.over ? 'Fin del juego' : s.turn === 'you' ? (s.sel < 0 ? 'Tu turno: elige un shot' : '¿Quién se lo toma?') : 'Turno de Mirra...';
  $('info').innerHTML = `<span>Ronda <strong>${s.round}</strong></span><span>Quedan <strong>${rem.length}</strong> shots</span><span class="b">Malditos <strong>${rb}</strong></span><span>Limpios <strong>${rem.length - rb}</strong></span>`;
  const mine = s.turn === 'you' && !st.busy && !s.over;
  $('shots').innerHTML = s.shots.map((x, i) => {
    const k = x.gone || x.kyou ? (x.bad ? 'k-bad' : 'k-ok') : '';
    const lab = x.gone ? (x.bad ? 'maldito' : 'limpio') : x.kyou ? (x.bad ? '¡maldito!' : 'limpio') : '';
    return `<button class="shot ${k}${x.gone ? ' gone' : ''}${s.sel === i ? ' sel' : ''}${s.ai === i ? ' ai' : ''}" data-i="${i}" ${x.gone || !mine ? 'disabled' : ''} aria-label="Shot ${i + 1}${lab ? ', ' + lab : ''}">${glass(x.gone ? 0 : '#ff5fa8')}<small>${lab}</small></button>`;
  }).join('');
  $('me').disabled = $('you').disabled = !(mine && s.sel >= 0);
  const cnt: Record<string, number> = {}; s.items.you.forEach((x) => (cnt[x] = (cnt[x] || 0) + 1));
  $('items').innerHTML = Object.keys(cnt).map((k) => `<button class="item" data-k="${k}" ${mine ? '' : 'disabled'}>${ITEMS[k].n} <em>×${cnt[k]}</em><span>${ITEMS[k].d}</span></button>`).join('') || '<span style="color:var(--soft)">Sin objetos</span>';
  $('log').innerHTML = s.log.map((t) => `<li>${t}</li>`).join('');
  $('rec').textContent = `Récord: ${rec.w} ganadas, ${rec.l} perdidas`;
  $('again').hidden = false; $('ok').hidden = true;
  if (s.over) {
    $('endT').textContent = s.over === 'you' ? '¡Ganaste!' : 'Perdiste';
    $('endP').textContent = s.over === 'you' ? 'Mirra cayó rendida sobre la barra. Por hoy.' : 'Mirra te ve tambalearte con una sonrisa satisfecha.';
  }
  $('end').classList.toggle('on', !!s.over);
}

function useItem(w: Who, k: string) {
  const s = S(), o = other(w), a = s.items[w]; a.splice(a.indexOf(k), 1); sfx.item();
  if (k === 'agua') { s.hp[w] = Math.min(MAX, s.hp[w] + 1); addLog(w === 'you' ? 'Tomas Agua y recuperas 1 de aguante.' : 'Mirra toma Agua y recupera 1 de aguante.'); }
  if (k === 'chile') { s.flags[o].chile = 1; addLog(o === 'you' ? 'Mirra enchila tus shots.' : 'Enchilas los shots de Mirra.'); }
  if (k === 'hielo') { s.flags[o].hielo = 1; addLog(o === 'you' ? 'Mirra te congela: pierdes tu próximo turno.' : 'Congelas a Mirra: pierde su próximo turno.'); }
  if (k === 'olfato') {
    const key = w === 'you' ? 'kyou' : 'kher', c: number[] = s.shots.map((_, i: number) => i).filter((i) => !s.shots[i].gone && !s.shots[i][key]);
    if (c.length) { const i = pick<number>(c); s.shots[i][key] = 1; addLog(w === 'you' ? `Olfateas el shot ${i + 1}: está ${s.shots[i].bad ? 'maldito' : 'limpio'}.` : 'Mirra olfatea uno de los shots...'); }
    else addLog('Ya no hay nada nuevo que oler.');
  }
  if (w === 'you') say('think', pick(LINES.item));
}

function drink(w: Who, i: number, target: Who) {
  const s = S(), shot = s.shots[i]; shot.gone = 1;
  if (target === 'her') hooks.mirra?.drink();
  s.sel = -1; s.ai = -1; sfx.gulp();
  let next: Who;
  if (shot.bad) {
    const d = 1 + s.flags[target].chile; s.flags[target].chile = 0; s.hp[target] = Math.max(0, s.hp[target] - d);
    setTimeout(sfx.bad, 250);
    if (target === 'you') hit();
    addLog(target === 'you' ? `Te tomas el shot ${i + 1}: ¡maldito! Pierdes ${d} de aguante.` : `Mirra se toma el shot ${i + 1}: ¡maldito! Pierde ${d} de aguante.`);
    if (target === 'you') say('happy', pick(LINES.youBad)); else say('sick', pick(w === 'you' ? LINES.giveBad : LINES.herBad));
    next = other(w);
  } else {
    setTimeout(sfx.ok, 250);
    addLog(`${target === 'you' ? 'Te tomas' : 'Mirra se toma'} el shot ${i + 1}: limpio.`);
    if (target === 'you') say('smug', pick(LINES.youSafe)); else say('idle', pick(w === 'you' ? LINES.giveSafe : LINES.herSafe));
    next = target === w ? w : other(w);
  }
  if (s.hp[target] <= 0) {
    s.over = other(target);
    if (s.over === 'you') { rec.w++; G.chips += 100; say('lose', 'No... puede... ser... *hic* Toma, 100 fichas de premio.'); }
    else { rec.l++; say('happy', 'Otra alma para mi colección. ¿Revancha?'); }
    saveRec(); render(); return;
  }
  if (next !== w && s.flags[next].hielo) { s.flags[next].hielo = 0; addLog(next === 'you' ? 'Estás congelado y pierdes el turno.' : 'Mirra está congelada y pierde el turno.'); next = w; }
  if (s.shots.every((x) => x.gone)) newRound();
  s.turn = next; render();
  if (s.turn === 'her') herTurn();
}

// IA de Mirra: usa objetos cuando le convienen y calcula la probabilidad de que un shot esté maldito
export async function herTurn() {
  const s = S();
  if (st.busy || s.over) return; st.busy = true; render();
  await wait(900);
  const my = s.items.her;
  if (s.hp.her < MAX && my.includes('agua')) { useItem('her', 'agua'); say('idle', 'Un poco de agua bendita...'); render(); await wait(900); }
  const live = () => s.shots.map((_, i) => i).filter((i) => !s.shots[i].gone);
  const rb = live().filter((i) => s.shots[i].bad).length;
  if (my.includes('olfato') && rb > 0 && rb < live().length && live().some((i) => !s.shots[i].kher)) { useItem('her', 'olfato'); say('think', '*snif snif*'); render(); await wait(900); }
  if (my.includes('hielo') && Math.random() < 0.45) { useItem('her', 'hielo'); say('smug', 'Quédate quietecito.'); render(); await wait(900); }
  const L = live(), kb = L.filter((i) => s.shots[i].kher && s.shots[i].bad), ks = L.filter((i) => s.shots[i].kher && !s.shots[i].bad), unk = L.filter((i) => !s.shots[i].kher);
  let idx: number, target: Who;
  if (kb.length) { idx = pick(kb); target = 'you'; }
  else if (ks.length) { idx = pick(ks); target = 'her'; }
  else {
    const p = rb / unk.length; idx = pick(unk);
    target = p === 0 ? 'her' : p >= 0.5 ? 'you' : p < 0.34 ? 'her' : Math.random() < 0.5 ? 'you' : 'her';
  }
  if (target === 'you' && my.includes('chile') && (kb.length || Math.random() < 0.6)) { useItem('her', 'chile'); say('smug', 'Con un toque picante.'); render(); await wait(900); }
  s.ai = idx; say('think', pick(LINES.think)); render(); await wait(1100);
  say(target === 'you' ? 'smug' : 'idle', target === 'you' ? 'Este es para ti. Salud.' : 'Este me lo tomo yo.'); render(); await wait(900);
  st.busy = false; drink('her', idx, target);
}

export function bindRuleta() {
  $('shots').addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest('.shot') as HTMLButtonElement | null;
    if (!b || b.disabled) return; sfx.click();
    const i = +b.dataset.i!; S().sel = S().sel === i ? -1 : i; render();
  });
  $('me').addEventListener('click', () => { if (S().sel >= 0) drink('you', S().sel, 'you'); });
  $('you').addEventListener('click', () => { if (S().sel >= 0) drink('you', S().sel, 'her'); });
  $('items').addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest('.item') as HTMLButtonElement | null;
    if (!b || b.disabled) return; useItem('you', b.dataset.k!); render();
  });
  $('again').addEventListener('click', () => { newGame(); render(); });
  addEventListener('keydown', (e) => {
    const s = S();
    if (G.mode !== 'ruleta' || s.over || s.turn !== 'you' || st.busy) return;
    const n = parseInt(e.key);
    if (n >= 1 && n <= s.shots.length && !s.shots[n - 1].gone) { s.sel = n - 1; render(); }
    if (e.key === 'Enter' && s.sel >= 0) drink('you', s.sel, 'you');
    if (e.key === ' ' && s.sel >= 0) { e.preventDefault(); drink('you', s.sel, 'her'); }
  });
}
