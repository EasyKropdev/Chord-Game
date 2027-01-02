// Свайп режимів і гра «Паузи» на game.html. Звук — через getAudioCtx() зі сторінки
(() => {
  const $ = id => document.getElementById(id);
  const icon = body => `<svg class="rest-icon" viewBox="12 12 48 56" aria-hidden="true"><path class="line" d="${[20, 30, 40, 50, 60].map(y => `M14 ${y}H58`).join('')}"/>${body}</svg>`;
  const dot = (x, y) => `<circle cx="${x}" cy="${y}" r="3.2"/>`;

  // value — частка цілої ноти
  const RESTS = [
    { id: 'whole', name: 'Ціла', value: 1, svg: '<rect x="28" y="30" width="16" height="5.5"/>' },
    { id: 'half', name: 'Половинна', value: 1 / 2, svg: '<rect x="28" y="34.5" width="16" height="5.5"/>' },
    { id: 'quarter', name: 'Четвертна', value: 1 / 4, svg: '<path d="M33 23l10 12c-6 6-5 9 1 16c-8-3-12 1-7 9c-9-5-10-14 0-13l-7-10c6-6 7-9 3-14z"/>' },
    { id: 'eighth', name: 'Восьма', value: 1 / 8, svg: dot(31, 34) + '<path class="stroke" d="M32 37c4 3 10 1 14-5L37 60"/>' },
    { id: 'sixteenth', name: '16-та', value: 1 / 16, svg: dot(33, 33) + dot(29, 43) + '<path class="stroke" d="M34 36c4 3 10 1 15-5M30 46c4 3 10 1 15-5M49 31L39 62"/>' }
  ];
  const METERS = ['2/4', '3/4', '4/4', '6/8'];

  const picked = new Set(['half', 'quarter']);
  let meter = '4/4', bpm = 80, mode = 0, last = null, bus = null, timers = [];

  const panel = $('pausePanel');
  const screen = $('pauseScreen');
  const modes = $('modes');
  const dots = [...document.querySelectorAll('.mode-dots button')];

  let open = null; // 'rests' | 'meter'

  function renderPanel() {
    const names = RESTS.filter(r => picked.has(r.id));
    const trigger = (id, text) => `<button type="button" class="dd-btn" data-open="${id}" aria-expanded="${open === id}">${text}</button>`;
    const item = (data, on, body) => `<button type="button" class="dd-item" ${data} aria-pressed="${on}">${body}</button>`;
    const menu = open === 'rests'
      ? RESTS.map(r => item(`data-rest="${r.id}"`, picked.has(r.id), `${icon(r.svg)}${r.name}`)).join('')
      : open === 'meter' ? METERS.map(m => item(`data-meter="${m}"`, m === meter, m)).join('') : '';
    panel.innerHTML = `
      <div class="dd-row">
        ${trigger('rests', names.length === 1 ? names[0].name : `Паузи · ${names.length}`)}
        ${trigger('meter', meter)}
        ${menu && `<div class="dd-menu">${menu}</div>`}
      </div>
      <div class="tempo">
        <button type="button" data-bpm="-5" aria-label="Повільніше">−</button>
        <output>${bpm} bpm</output>
        <button type="button" data-bpm="5" aria-label="Швидше">+</button>
      </div>`;
  }

  function closeMenu() {
    if (!open) return;
    open = null;
    renderPanel();
  }
  document.addEventListener('pointerdown', e => { if (!panel.contains(e.target)) closeMenu(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeMenu(); });

  panel.addEventListener('click', e => {
    const btn = e.target.closest('button');
    if (!btn) return;
    const { rest, meter: m, bpm: step, open: toggle } = btn.dataset;
    if (toggle) open = open === toggle ? null : toggle;
    if (rest) {
      if (!picked.has(rest)) picked.add(rest);
      else if (picked.size > 1) picked.delete(rest);
    }
    if (m) { meter = m; open = null; }
    if (step) bpm = Math.min(160, Math.max(40, bpm + Number(step)));
    renderPanel();
  });

  function setMode(next) {
    mode = next;
    dots.forEach((d, i) => d.setAttribute('aria-current', i === mode));
    [...modes.children].forEach((card, i) => card.setAttribute('aria-pressed', i === mode));
    panel.classList.toggle('hidden', mode !== 1);
    $('beatPanel').classList.toggle('hidden', mode !== 3);
    $('openSettingsBtn').classList.toggle('hidden', mode === 1 || mode === 3);
    $('settingsError').classList.add('hidden');
    try { localStorage.setItem('gr-game-mode', mode); } catch (e) {}
  }

  const maxScroll = () => modes.scrollWidth - modes.clientWidth;
  modes.addEventListener('scroll', () => {
    if (maxScroll() <= 0) return;
    const next = Math.round(modes.scrollLeft / maxScroll() * (dots.length - 1));
    if (next !== mode) setMode(next);
  }, { passive: true });
  const offsetOf = i => maxScroll() * i / (dots.length - 1);
  const scrollToMode = i => modes.scrollTo({ left: offsetOf(i), behavior: 'smooth' });
  dots.forEach((d, i) => d.addEventListener('click', () => { setMode(i); scrollToMode(i); }));

  // вибір режиму кліком по плашці або клавіатурою
  [...modes.children].forEach((card, i) => {
    card.tabIndex = 0;
    card.setAttribute('role', 'button');
    const pick = () => { setMode(i); scrollToMode(i); };
    card.addEventListener('click', pick);
    card.addEventListener('keydown', e => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      e.preventDefault();
      pick();
    });
  });

  // стрілки (ПК) і згасання країв там, де плашка обрізана
  const arrows = [...document.querySelectorAll('.mode-arrow')];
  arrows.forEach(a => a.addEventListener('click', () => {
    const i = Math.min(dots.length - 1, Math.max(0, mode + Number(a.dataset.step)));
    setMode(i);
    scrollToMode(i);
  }));
  function updateEdges() {
    const x = modes.scrollLeft;
    modes.style.setProperty('--fade-l', `${Math.min(44, Math.max(0, x))}px`);
    modes.style.setProperty('--fade-r', `${Math.min(44, Math.max(0, maxScroll() - x))}px`);
    arrows[0].disabled = x <= 1;
    arrows[1].disabled = x >= maxScroll() - 1;
  }
  modes.addEventListener('scroll', updateEdges, { passive: true });
  new ResizeObserver(updateEdges).observe(modes);

  function stop() {
    timers.forEach(clearTimeout);
    timers = [];
    if (bus) bus.disconnect();
    bus = null;
    $('pauseAgain').textContent = 'Ще раз';
  }

  function click(ctx, time, freq, length, volume) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(volume, time + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + length);
    osc.connect(gain).connect(bus);
    osc.start(time);
    osc.stop(time + length + 0.02);
  }

  function round() {
    stop();
    const pool = RESTS.filter(r => picked.has(r.id));
    const options = pool.length > 1 ? pool.filter(r => r !== last) : pool;
    const rest = last = options[Math.floor(Math.random() * options.length)];
    const [count, unit] = meter.split('/').map(Number);
    // ціла пауза за правилом нотації займає весь такт
    const beats = rest.value === 1 ? count : rest.value * unit;
    const beat = 60 / bpm;

    const ctx = getAudioCtx();
    bus = ctx.createGain();
    bus.connect(ctx.destination);
    const lead = 0.2;
    const start = ctx.currentTime + lead;
    const at = (seconds, fn) => timers.push(setTimeout(fn, (lead + seconds) * 1000));

    $('pauseCard').innerHTML = `${icon(rest.svg)}<h2>${rest.name} пауза</h2><p class="muted">${meter} · ${bpm} bpm</p>`;
    $('pauseBeat').textContent = '•';
    $('pauseStatus').textContent = 'Вступ: рахуй долі';
    $('pauseAgain').textContent = 'Стоп';

    for (let i = 0; i < count; i++) {
      const accent = i === 0 || (meter === '6/8' && i === 3);
      click(ctx, start + i * beat, accent ? 1000 : 700, 0.08, accent ? 0.25 : 0.15);
      at(i * beat, () => { $('pauseBeat').textContent = i + 1; });
    }
    at(count * beat, () => {
      $('pauseBeat').textContent = '…';
      $('pauseStatus').textContent = 'Тиша. Рахуй паузу про себе';
    });
    const end = (count + beats) * beat;
    click(ctx, start + end, 1568, 0.18, 0.3);
    at(end, () => {
      dispatchEvent(new CustomEvent('gr-progress', { detail: { mode: 'pauses', ok: true } }));
      $('pauseBeat').textContent = '♪';
      const length = String(beats).replace('0.25', '¼').replace('0.5', '½').replace('.5', '½');
      $('pauseStatus').textContent = `Кінець паузи! Долей тиші: ${length}`;
      $('pauseAgain').textContent = 'Ще раз';
    });
  }

  $('pauseAgain').addEventListener('click', e => {
    if (e.target.textContent === 'Стоп') {
      stop();
      $('pauseBeat').textContent = '•';
      $('pauseStatus').textContent = 'Зупинено';
    } else round();
  });
  $('pauseBack').addEventListener('click', () => {
    stop();
    screen.classList.add('hidden');
    $('menuScreen').classList.remove('hidden');
    scrollToMode(1);
  });
  addEventListener('pagehide', stop);

  window.PauseGame = {
    active: () => mode === 1,
    start() {
      $('menuScreen').classList.add('hidden');
      screen.classList.remove('hidden');
      round();
    }
  };

  renderPanel();
  let saved = 0;
  try { saved = Number(localStorage.getItem('gr-game-mode')) || 0; } catch (e) {}
  if (!dots[saved]) saved = 0;
  setMode(saved);
  requestAnimationFrame(() => { modes.scrollLeft = offsetOf(saved); });
})();
