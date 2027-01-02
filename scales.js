// Вид «Гами»: нотний запис + горизонтальний гриф. Використовує play() з chords.html
(() => {
  const view = document.getElementById('scalesView');
  const schemes = document.getElementById('schemesView');
  const LETTERS = 'CDEFGAB';
  const UA = ['До', 'Ре', 'Мі', 'Фа', 'Соль', 'Ля', 'Сі'];
  const PC = [0, 2, 4, 5, 7, 9, 11];
  const OPEN = [40, 45, 50, 55, 59, 64]; // від 6-ї струни до 1-ї
  const MAJOR = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
  const MINOR = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'B♭', 'B'];
  // [назва, тоніки, ступені (літери), півтони]
  const TYPES = [
    ['мажор', MAJOR, [0, 1, 2, 3, 4, 5, 6, 7], [0, 2, 4, 5, 7, 9, 11, 12]],
    ['мінор', MINOR, [0, 1, 2, 3, 4, 5, 6, 7], [0, 2, 3, 5, 7, 8, 10, 12]],
    ['гармонічний мінор', MINOR, [0, 1, 2, 3, 4, 5, 6, 7], [0, 2, 3, 5, 7, 8, 11, 12]],
    ['мажорна пентатоніка', MAJOR, [0, 1, 2, 4, 5, 7], [0, 2, 4, 7, 9, 12]],
    ['мінорна пентатоніка', MINOR, [0, 2, 3, 4, 6, 7], [0, 3, 5, 7, 10, 12]],
    ['блюзова', MINOR, [0, 2, 3, 4, 4, 6, 7], [0, 3, 5, 6, 7, 10, 12]]
  ];
  const SIGN = { '-2': '♭♭', '-1': '♭', 0: '', 1: '♯', 2: '×' };
  let type = 0, pc = 0, slow = true, timer = 0, notes = [];

  view.innerHTML = `
    <section>
      <div class="types-row">
        <button type="button" class="arrow" data-step="-1" aria-label="Попередні лади">‹</button>
        <div class="types" role="group" aria-label="Вид гами">${TYPES.map((t, i) => `<button type="button" data-type="${i}">${t[0]}</button>`).join('')}</div>
        <button type="button" class="arrow" data-step="1" aria-label="Наступні лади">›</button>
      </div>
      <div class="tonics" role="group" aria-label="Тоніка"></div>
    </section>
    <section><h2 id="scaleName"></h2><div id="staff"></div></section>
    <section>
      <div id="neck"></div>
      <p class="hint" aria-live="polite"></p>
      <div class="actions"><button type="button" class="go"></button><button type="button" class="speed"></button></div>
    </section>`;
  const q = s => view.querySelector(s);
  const go = q('.go'), speed = q('.speed'), hint = q('.hint');

  // Стрілки прокрутки ладів (видно лише на ПК)
  const types = q('.types'), arrows = view.querySelectorAll('.arrow');
  const syncArrows = () => {
    arrows[0].disabled = types.scrollLeft <= 1;
    arrows[1].disabled = types.scrollLeft >= types.scrollWidth - types.clientWidth - 1;
  };
  arrows.forEach(b => b.addEventListener('click', () => types.scrollBy({ left: b.dataset.step * types.clientWidth * .7, behavior: 'smooth' })));
  types.addEventListener('scroll', syncArrows);
  new ResizeObserver(syncArrows).observe(types);

  function build() {
    const [, tonics, steps, semis] = TYPES[type];
    const tonic = LETTERS.indexOf(tonics[pc][0]);
    notes = steps.map((step, i) => {
      const li = (tonic + step) % 7;
      const alt = ((pc + semis[i] - PC[li] + 18) % 12) - 6;
      const midi = 48 + pc + semis[i];
      return { d: 28 + tonic + step, alt, midi, name: LETTERS[li] + SIGN[alt], ua: UA[li] + SIGN[alt], freq: 440 * 2 ** ((midi - 69) / 12), tonic: semis[i] % 12 === 0 };
    });
    fingering();
  }

  // Шукаємо найзручнішу позицію: найменше розтягування, ближче до верхнього поріжка
  function fingering() {
    let best;
    for (let p = 0; p <= 12; p++) {
      let prev = 0;
      const spots = [];
      for (const n of notes) {
        const s = OPEN.findIndex((open, i) => i >= prev && n.midi - open >= p && n.midi - open <= p + 4);
        if (s < 0) break;
        spots.push({ s, f: n.midi - OPEN[s] });
        prev = s;
      }
      if (spots.length < notes.length) continue;
      const fretted = spots.map(x => x.f).filter(Boolean);
      const min = Math.min(...fretted), max = Math.max(...fretted);
      const score = (max - min) * 10 + p;
      if (!best || score < best.score) best = { score, spots, min, max };
    }
    const open = best.spots.some(x => !x.f);
    const base = open ? 1 : best.min;
    best.spots.forEach((x, i) => Object.assign(notes[i], x, { finger: x.f ? Math.min(4, x.f - base + 1) : 0 }));
    notes.lo = base;
    notes.count = Math.max(5, best.max - base + 1);
  }

  function staff() {
    const gap = 264 / (notes.length - 1), seen = {};
    let s = '<svg class="staff" viewBox="0 0 340 146" aria-label="Нотний запис гами">';
    for (let y = 50; y <= 90; y += 10) s += `<path class="line" d="M6 ${y}H334"/>`;
    s += '<path class="clef" d="M19 101c2-1 5 1 3 3s-7 2-6-2M19 104c4 4 11 2 9-11L21 42c-1-10 8-18 9-8 1 10-18 24-18 42 0 12 8 18 16 17s10-9 7-14c-4-7-15-6-15 3 0 4 3 7 6 7"/><text x="24" y="121" font-size="11" fill="currentColor">8</text>';
    notes.forEach((n, i) => {
      const x = 62 + i * gap, y = 90 - (n.d - 30) * 5, up = y > 70;
      // знак пишемо лише коли він змінюється на цій висоті
      const acc = (seen[n.d] || 0) === n.alt ? '' : SIGN[n.alt] || '♮';
      seen[n.d] = n.alt;
      s += `<g class="n" data-i="${i}">`;
      for (let l = 100; l <= y; l += 10) s += `<path class="line" d="M${x - 10} ${l}h20"/>`;
      for (let l = 40; l >= y; l -= 10) s += `<path class="line" d="M${x - 10} ${l}h20"/>`;
      s += `<ellipse cx="${x}" cy="${y}" rx="6" ry="4.4" transform="rotate(-20 ${x} ${y})"/><path d="M${up ? x + 5.4 : x - 5.4} ${y}v${up ? -30 : 30}"/>`;
      if (acc) s += `<text class="acc" x="${x - 12}" y="${y + 5}">${acc}</text>`;
      s += `<text x="${x}" y="140">${n.name}</text></g>`;
    });
    q('#staff').innerHTML = s + '</svg>';
  }

  const sy = s => 24 + (5 - s) * 26;
  const fx = f => f ? 44 + (f - notes.lo + .5) * (288 / notes.count) : 30;

  function neck() {
    const w = 288 / notes.count;
    let s = '<svg class="neck" viewBox="0 0 340 184" aria-label="Гриф з позиціями нот">';
    for (let k = 0; k <= notes.count; k++) s += `<path class="${k === 0 && notes.lo === 1 ? 'nut' : 'fret'}" d="M${44 + k * w} 24V154"/>`;
    for (let k = 0; k < notes.count; k++) s += `<text class="label" x="${44 + (k + .5) * w}" y="178">${notes.lo + k}</text>`;
    for (let i = 0; i < 6; i++) s += `<path class="string" data-s="${i}" stroke-width="${2.6 - i * .35}" d="M44 ${sy(i)}H332"/><text class="label" x="10" y="${sy(i) + 4}">${'EADGBe'[i]}</text>`;
    s += '<polyline class="trail" points=""/>';
    notes.forEach((n, i) => {
      s += `<g class="dot${n.tonic ? ' tonic' : ''}" data-i="${i}"><circle cx="${fx(n.f)}" cy="${sy(n.s)}" r="11"/><text x="${fx(n.f)}" y="${sy(n.s) + 4}">${n.finger}</text></g>`;
    });
    s += `<g class="cursor" style="transform:translate(${fx(notes[0].f)}px,${sy(notes[0].s)}px)"><circle r="14"/></g></svg>`;
    q('#neck').innerHTML = s;
  }

  function show(i) {
    const n = notes[i];
    view.querySelectorAll('[data-i]').forEach(el => el.classList.toggle('on', +el.dataset.i === i));
    q('.cursor').style.transform = `translate(${fx(n.f)}px,${sy(n.s)}px)`;
    const string = q(`[data-s="${n.s}"]`);
    string.classList.remove('ring');
    string.getBoundingClientRect(); // перезапуск анімації
    string.classList.add('ring');
    hint.textContent = `${n.ua} · струна ${6 - n.s} · ` + (n.f ? `лад ${n.f} · палець ${n.finger}` : 'відкрита');
    play(n.freq, 0, .55);
  }

  const idle = 'Цифра в кружечку — палець (0 — відкрита струна)';
  function stop() {
    clearTimeout(timer);
    timer = 0;
    go.textContent = '▶\uFE0E Зіграти гаму';
  }

  function start() {
    const up = notes.map((_, i) => i);
    const order = [...up, ...up.slice(0, -1).reverse()];
    let k = 0;
    go.textContent = '■ Зупинити';
    (function step() {
      if (k === order.length) return stop();
      const i = order[k];
      show(i);
      // слід росте вгору і згортається назад
      q('.trail').setAttribute('points', notes.slice(0, i + 1).map(n => `${fx(n.f)},${sy(n.s)}`).join(' '));
      k++;
      timer = setTimeout(step, slow ? 700 : 380);
    })();
  }

  function render() {
    stop();
    build();
    const [label, tonics] = TYPES[type];
    q('.tonics').innerHTML = tonics.map((t, i) => `<button type="button" data-pc="${i}" aria-pressed="${i === pc}">${t}</button>`).join('');
    view.querySelectorAll('[data-type]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.type === type));
    q('#scaleName').textContent = `${notes[0].ua} ${label}`;
    speed.textContent = slow ? 'Повільно' : 'Швидко';
    hint.textContent = idle;
    staff();
    neck();
  }

  view.addEventListener('click', e => {
    const el = e.target.closest('[data-type], [data-pc], [data-i], .go, .speed');
    if (!el) return;
    if (el.dataset.type) { type = +el.dataset.type; render(); }
    else if (el.dataset.pc) { pc = +el.dataset.pc; render(); }
    else if (el.dataset.i) { stop(); show(+el.dataset.i); }
    else if (el === speed) { slow = !slow; speed.textContent = slow ? 'Повільно' : 'Швидко'; }
    else if (timer) stop();
    else start();
  });

  function setView(name) {
    const scales = name === 'scales';
    const rhythm = name === 'rhythm';
    const tabs = name === 'tabs';
    const intervals = name === 'intervals';
    const physics = name === 'physics';
    stop();
    view.hidden = !scales;
    document.getElementById('rhythmView').hidden = !rhythm;
    document.getElementById('tabsView').hidden = !tabs;
    document.getElementById('intervalsView').hidden = !intervals;
    document.getElementById('physicsView').hidden = !physics;
    schemes.hidden = scales || rhythm || tabs || intervals || physics;
    document.querySelector('.hero h1').textContent = scales ? 'Гами' : rhythm ? 'Тривалості та паузи' : tabs ? 'Таби' : intervals ? 'Інтервали' : physics ? 'Фізика' : 'Ноти та акорди';
    document.querySelector('.wrap').scrollTop = 0;
    scrollTo(0, 0);
  }

  render();
  let saved;
  try { saved = localStorage.getItem('gr-chords-view'); } catch (e) {}
  setView(saved);
  addEventListener('gr-view', e => setView(e.detail));
  addEventListener('pagehide', stop);
})();
