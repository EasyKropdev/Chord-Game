// «Майстерня»: запис власної мелодії табулатурою під вибраний стрій.
(() => {
  const SEMI = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const SHARPS = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
  const FLATS = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B'];
  const TECH = [['h', 'Хамер-он'], ['p', 'Пул-оф'], ['/', 'Слайд угору'], ['\\', 'Слайд униз'], ['b', 'Бенд'], ['~', 'Вібрато'], ['x', 'Глуха нота']];
  const ORDER = [5, 4, 3, 2, 1, 0]; // зверху найтонша струна

  const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  let tuning = null; // { name, notes }
  const views = new Set(); // усі редактори на сторінці

  // opt: { title, cols, folded, store(cols), setFolded(value) }
  function editor(root, opt) {
  const blank = () => Array(6).fill('');
  // крок — масив із 6 клітинок (від найтовщої струни) або '|' — тактова риска
  let cols = opt.cols;
  if (!Array.isArray(cols) || !cols.length) cols = Array.from({ length: 16 }, blank);

  const cur = { col: 0, str: 5 };
  let typed = { at: '', time: 0 }; // друга цифра ладу з клавіатури
  let collapsed = false; // панель під табулатурою
  try { collapsed = localStorage.getItem('gr-tab-collapsed') === '1'; } catch (e) {}

  let folded = opt.folded; // уся секція згорнута в одну плашку
  let audio = null, timer = 0; // поки грає мелодія
  const hasNotes = () => cols.some(col => col !== '|' && col.some(Boolean));
  const playButton = () => tuning ? `<button type="button" class="tab-play" data-act="play" aria-label="${audio ? 'Зупинити' : 'Прослухати'}" title="${audio ? 'Зупинити' : 'Прослухати'}" ${audio || hasNotes() ? '' : 'disabled'}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${audio ? 'M7 7h10v10H7z' : 'M8 5l11 7-11 7z'}"/></svg></button>` : '';
  const head = () => `<h2><button type="button" class="tab-head" data-act="fold" aria-expanded="${!folded}">${esc(opt.title)}</button>${playButton()}</h2>`;

  const midi = note => {
    const [, letter, sign, octave] = note.match(/^([A-G])([♯♭]?)(\d)$/);
    return 12 * (+octave + 1) + SEMI[letter] + (sign === '♯' ? 1 : sign === '♭' ? -1 : 0);
  };
  const label = s => tuning.notes[s].replace(/\d/, '');

  function hint() {
    const col = cols[cur.col];
    if (col === '|') return 'Тактова риска';
    const value = col[cur.str];
    const where = `Струна ${6 - cur.str} (${label(cur.str)})`;
    if (!value) return `${where} · обери лад`;
    if (value === 'x') return `${where} · глуха нота`;
    const fret = parseInt(value, 10);
    const pitch = midi(tuning.notes[cur.str]) + fret;
    const names = tuning.notes.some(n => n.includes('♭')) ? FLATS : SHARPS;
    return `${where} · лад ${fret} = ${names[pitch % 12]}${Math.floor(pitch / 12) - 1}`;
  }

  function text() {
    const width = Math.max(...ORDER.map(s => label(s).length));
    return ORDER.map(s => label(s).padEnd(width) + '|' + cols.map(col => col === '|'
      ? '|'
      : col[s].padEnd(Math.max(1, ...col.map(v => v.length)) + 1, '-')).join('') + '|').join('\n');
  }

  function cell(c, s) {
    const value = cols[c][s];
    const on = c === cur.col && s === cur.str;
    return `<button type="button" class="tab-cell" data-c="${c}" data-s="${s}" tabindex="${on ? 0 : -1}" aria-pressed="${on}" aria-label="Крок ${c + 1}, струна ${6 - s}: ${value || 'порожньо'}"><span>${value}</span></button>`;
  }

  function render() {
    if (!tuning) {
      root.innerHTML = `${head()}<div class="tab-empty" ${folded ? 'hidden' : ''}><p>Обери стрій, щоб записати мелодію.</p><button type="button" class="tab-main" data-go-tunings>Обрати стрій</button></div>`;
      return;
    }
    const left = root.querySelector('.tab-scroll')?.scrollLeft || 0;
    const focused = root.contains(document.activeElement) ? document.activeElement : null;
    const act = focused?.dataset.act, value = focused?.dataset.value;
    const opened = root.querySelector('details')?.open;
    const isBar = cols[cur.col] === '|';
    const tool = (name, content, title = '', extra = '') => `<button type="button" data-act="${name}" ${title ? `aria-label="${title}" title="${title}"` : ''} ${extra}>${content}</button>`;

    root.innerHTML = `
      ${head()}
      <div class="tab-body" ${folded ? 'hidden' : ''}>
      <div class="tab-board">
        <div class="tab-names" aria-hidden="true">${ORDER.map(s => `<b>${label(s)}</b>`).join('')}</div>
        <div class="tab-scroll" role="group" aria-label="Табулатура">${cols.map((col, c) => col === '|'
          ? `<button type="button" class="tab-barline" data-c="${c}" tabindex="${c === cur.col ? 0 : -1}" aria-pressed="${c === cur.col}" aria-label="Тактова риска"></button>`
          : `<div class="tab-col">${ORDER.map(s => cell(c, s)).join('')}</div>`).join('')}</div>
      </div>
      ${tool('toggle', collapsed ? 'Розгорнути панель' : 'Згорнути панель', '', `class="tab-toggle" aria-expanded="${!collapsed}"`)}
      <div class="tab-tools" ${collapsed ? 'hidden' : ''}>
      <p class="tab-hint" role="status">${hint()}</p>
      <div class="tab-row">
        ${tool('prev', '←', 'Попередній крок')}
        ${tool('next', '→', 'Наступний крок')}
        ${tool('add', '+ крок')}
        ${tool('bar', '+ такт')}
        ${tool('drop', '− крок', 'Видалити крок')}
      </div>
      <div class="tab-frets" role="group" aria-label="Лад">${Array.from({ length: 16 }, (_, f) => tool('fret', f, `Лад ${f}`, `data-value="${f}" ${isBar ? 'disabled' : ''}`)).join('')}</div>
      <div class="tab-row" role="group" aria-label="Прийоми">
        ${TECH.map(([sign, name]) => tool('tech', sign, name, `data-value="${sign}" ${isBar ? 'disabled' : ''}`)).join('')}
        ${tool('erase', 'Стерти')}
      </div>
      <details ${opened ? 'open' : ''}><summary>Текстом</summary><pre></pre></details>
      <div class="tab-row">
        ${tool('copy', 'Скопіювати', '', 'class="tab-main"')}
        ${tool('clear', 'Очистити')}
      </div>
      </div>
      </div>`;

    root.querySelector('pre').textContent = text();
    const scroll = root.querySelector('.tab-scroll');
    scroll.scrollLeft = left;
    const active = scroll.querySelector('[aria-pressed="true"]');
    // тримаємо вибраний крок у видимій частині
    const box = scroll.getBoundingClientRect(), at = active.getBoundingClientRect();
    if (at.left < box.left) scroll.scrollLeft -= box.left - at.left;
    else if (at.right > box.right) scroll.scrollLeft += at.right - box.right;
    if (focused) {
      const again = act ? root.querySelector(`[data-act="${act}"]${value !== undefined ? `[data-value="${CSS.escape(value)}"]` : ''}`) : active;
      again?.focus({ preventScroll: true });
    }
  }

  function stop() {
    if (!audio) return;
    clearTimeout(timer);
    audio.close();
    audio = null;
    render();
  }

  function play() {
    if (audio) return stop();
    // створюється прямо з натискання, інакше iOS не дасть звуку
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    ctx.resume();
    audio = ctx;
    const steps = cols.filter(col => col !== '|');
    while (steps.length && !steps.at(-1).some(Boolean)) steps.pop();
    const STEP = .28;
    steps.forEach((col, i) => col.forEach((value, s) => {
      if (!value) return;
      const muted = value === 'x';
      const sign = value.slice(-1);
      const pitch = midi(tuning.notes[s]) + (parseInt(value, 10) || 0);
      const freq = 440 * 2 ** ((pitch - 69) / 12);
      const start = ctx.currentTime + .05 + i * STEP;
      const length = muted ? .07 : 1.2;
      const osc = ctx.createOscillator(), gain = ctx.createGain(), filter = ctx.createBiquadFilter();
      osc.type = muted ? 'square' : 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      // бенд і слайди — плавна зміна висоти
      const shift = { b: 2, '/': 2, '\\': -2 }[sign];
      if (shift) {
        osc.frequency.setValueAtTime(freq, start + .08);
        osc.frequency.linearRampToValueAtTime(freq * 2 ** (shift / 12), start + STEP);
      }
      if (sign === '~') {
        const lfo = ctx.createOscillator(), depth = ctx.createGain();
        lfo.frequency.value = 6;
        depth.gain.value = freq * .012;
        lfo.connect(depth).connect(osc.frequency);
        lfo.start(start);
        lfo.stop(start + length);
      }
      filter.type = 'lowpass';
      filter.frequency.value = muted ? 600 : 2000;
      gain.gain.setValueAtTime(.0001, start);
      gain.gain.linearRampToValueAtTime(muted ? .08 : .16, start + .01);
      gain.gain.exponentialRampToValueAtTime(.0001, start + length);
      osc.connect(filter).connect(gain).connect(ctx.destination);
      osc.start(start);
      osc.stop(start + length);
    }));
    timer = setTimeout(stop, (steps.length * STEP + 1.2) * 1000);
    render();
  }

  function save() {
    opt.store(cols);
    render();
  }

  function move(step) {
    const next = cur.col + step;
    if (next < 0) return;
    if (next >= cols.length) cols.push(blank());
    cur.col = next;
    save();
  }

  function put(value) {
    if (cols[cur.col] === '|') return;
    cols[cur.col][cur.str] = value;
    save();
  }

  function technique(sign) {
    if (cols[cur.col] === '|') return;
    const value = cols[cur.col][cur.str];
    if (sign === 'x') return put(value === 'x' ? '' : 'x');
    const fret = value.match(/^\d+/)?.[0];
    if (fret) put(value === fret + sign ? fret : fret + sign);
  }

  const actions = {
    play,
    fold: () => {
      folded = !folded;
      opt.setFolded(folded);
      render();
    },
    toggle: () => {
      collapsed = !collapsed;
      try { localStorage.setItem('gr-tab-collapsed', collapsed ? '1' : '0'); } catch (e) {}
      render();
    },
    prev: () => move(-1),
    next: () => move(1),
    add: () => { cols.splice(cur.col + 1, 0, blank()); move(1); },
    bar: () => { cols.splice(cur.col + 1, 0, '|', blank()); move(2); },
    drop: () => {
      cols.splice(cur.col, 1);
      if (!cols.length) cols.push(blank());
      cur.col = Math.min(cur.col, cols.length - 1);
      save();
    },
    fret: value => put(value),
    tech: technique,
    erase: () => put(''),
    clear: () => {
      if (!confirm('Стерти всі ноти тут?')) return;
      cols = Array.from({ length: 16 }, blank);
      cur.col = 0;
      save();
    }
  };

  async function copy(button) {
    try {
      await navigator.clipboard.writeText(text());
      button.textContent = 'Скопійовано';
    } catch (e) {
      root.querySelector('details').open = true;
      button.textContent = 'Виділи текст вище';
    }
  }

  root.addEventListener('click', e => {
    const button = e.target.closest('button');
    if (!button) return;
    if (button.hasAttribute('data-go-tunings')) return document.querySelector('#options [data-view="tunings"]').click();
    const { c, s, act, value } = button.dataset;
    if (c !== undefined) {
      cur.col = +c;
      if (s !== undefined) cur.str = +s;
      render();
      root.querySelector('.tab-scroll [aria-pressed="true"]').focus({ preventScroll: true });
    } else if (act === 'copy') copy(button);
    else actions[act]?.(value);
  });

  root.addEventListener('keydown', e => {
    if (!tuning || e.ctrlKey || e.metaKey || e.altKey || !e.target.closest('.tab-scroll')) return;
    const arrows = { ArrowLeft: () => move(-1), ArrowRight: () => move(1), ArrowUp: () => { cur.str = Math.min(5, cur.str + 1); render(); }, ArrowDown: () => { cur.str = Math.max(0, cur.str - 1); render(); } };
    if (arrows[e.key]) arrows[e.key]();
    else if (/^\d$/.test(e.key)) {
      const at = `${cur.col}:${cur.str}`;
      const prev = cols[cur.col] === '|' ? '' : cols[cur.col][cur.str];
      const joined = +(prev + e.key);
      const two = typed.at === at && Date.now() - typed.time < 900 && /^[12]$/.test(prev) && joined <= 24;
      typed = { at, time: Date.now() };
      put(two ? String(joined) : e.key);
    } else if (e.key === 'Backspace' || e.key === 'Delete') put('');
    else if (TECH.some(([sign]) => sign === e.key)) technique(e.key);
    else return;
    e.preventDefault();
  });

  // не граємо, коли пішли з меню чи згорнули застосунок
  addEventListener('gr-view', stop);
  addEventListener('pagehide', stop);
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });

  views.add({ root, render });
  render();
  }

  addEventListener('gr-tuning', e => {
    tuning = e.detail;
    views.forEach(v => v.root.isConnected ? v.render() : views.delete(v));
  });

  const read = key => { try { return localStorage.getItem(key); } catch (e) { return null; } };
  const write = (key, value) => { try { localStorage.setItem(key, value); } catch (e) {} };
  let melody = [];
  try { melody = JSON.parse(read('gr-melody')) || []; } catch (e) {}
  editor(document.querySelector('.tab-editor'), {
    title: 'Моя мелодія',
    cols: melody,
    folded: read('gr-tab-folded') === '1',
    store: cols => write('gr-melody', JSON.stringify(cols)),
    setFolded: value => write('gr-tab-folded', value ? '1' : '0')
  });
})();
