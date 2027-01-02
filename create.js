// Строї гітари та тюнер через мікрофон.
(() => {
  const TUNINGS = [
    ['Стандартний', 'E2 A2 D3 G3 B3 E4'],
    ['Drop D', 'D2 A2 D3 G3 B3 E4'],
    ['На пів тону нижче', 'E♭2 A♭2 D♭3 G♭3 B♭3 E♭4'],
    ['На тон нижче (D)', 'D2 G2 C3 F3 A3 D4'],
    ['Drop C', 'C2 G2 C3 F3 A3 D4'],
    ['Open G', 'D2 G2 D3 G3 B3 D4'],
    ['Open D', 'D2 A2 D3 F♯3 A3 D4'],
    ['DADGAD', 'D2 A2 D3 G3 A3 D4']
  ];
  const STEPS = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const freq = note => {
    const [, letter, sign, octave] = note.match(/^([A-G])([♯♭]?)(\d)$/);
    const midi = 12 * (+octave + 1) + STEPS[letter] + (sign === '♯' ? 1 : sign === '♭' ? -1 : 0);
    return 440 * 2 ** ((midi - 69) / 12);
  };

  // YIN: період — перший глибокий мінімум різниці сигналу зі зсунутою копією
  function detect(buf, rate) {
    let power = 0;
    for (const v of buf) power += v * v;
    if (Math.sqrt(power / buf.length) < 0.0015) return 0; // тонкі струни тихі
    const max = Math.floor(rate / 55), size = buf.length - max;
    const d = new Float32Array(max);
    let sum = 0;
    d[0] = 1;
    for (let t = 1; t < max; t++) {
      let diff = 0;
      for (let i = 0; i < size; i++) diff += (buf[i] - buf[i + t]) ** 2;
      sum += diff;
      d[t] = sum ? diff * t / sum : 1;
    }
    const min = Math.floor(rate / 500);
    let floor = 1;
    for (let t = min; t < max - 1; t++) floor = Math.min(floor, d[t]);
    if (floor > 0.25) return 0; // шум, а не нота
    const limit = Math.max(0.14, floor + 0.08);
    for (let t = min; t < max - 1; t++) {
      if (d[t] > limit) continue;
      while (t < max - 2 && d[t + 1] < d[t]) t++;
      const a = d[t - 1], b = d[t], c = d[t + 1];
      return rate / (t + ((a - c) / (2 * (a - 2 * b + c)) || 0));
    }
    return 0;
  }

  const list = document.querySelector('.tunings');
  let session = null; // активний тюнер

  function stop() {
    if (!session) return;
    const s = session;
    session = null;
    clearInterval(s.timer);
    s.stream?.getTracks().forEach(t => t.stop());
    s.ctx.close();
    s.panel.remove();
    s.button.textContent = 'Налаштувати';
  }

  async function start(button, strings) {
    const panel = document.createElement('div');
    panel.className = 'tuner';
    panel.innerHTML = '<output>–</output><div class="meter" aria-hidden="true"><span class="needle"></span></div><p role="status">Дозволь доступ до мікрофона</p><div class="strings" role="group" aria-label="Струни"></div>';
    const [out, meter, hint, row] = panel.children;
    const needle = meter.firstChild;
    const targets = strings.map(freq);
    let locked = -1, history = [], silent = 0;

    const keys = strings.map((note, i) => {
      const key = document.createElement('button');
      key.type = 'button';
      key.textContent = note;
      key.setAttribute('aria-pressed', false);
      key.onclick = () => {
        locked = locked === i ? -1 : i;
        history = [];
        keys.forEach((k, j) => k.setAttribute('aria-pressed', j === locked));
      };
      row.append(key);
      return key;
    });

    // AudioContext створюється одразу з натискання, інакше iOS його не запустить
    const s = session = { button, panel, ctx: new (window.AudioContext || window.webkitAudioContext)() };
    button.textContent = 'Зупинити';
    button.after(panel);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
      if (session !== s) return stream.getTracks().forEach(t => t.stop());
      s.stream = stream;
    } catch (e) {
      if (session === s) hint.textContent = 'Немає доступу до мікрофона. Дозволь його в браузері (потрібен https або localhost).';
      return;
    }

    s.ctx.resume();
    const analyser = s.ctx.createAnalyser();
    analyser.fftSize = 4096;
    // зрізаємо шипіння, щоб тихі 1–2 струни не губились у ньому
    const lowpass = s.ctx.createBiquadFilter();
    lowpass.type = 'lowpass';
    lowpass.frequency.value = 1000;
    s.ctx.createMediaStreamSource(s.stream).connect(lowpass).connect(analyser);
    const buf = new Float32Array(analyser.fftSize);
    hint.textContent = 'Зіграй одну струну';

    s.timer = setInterval(() => {
      analyser.getFloatTimeDomainData(buf);
      const f = detect(buf, s.ctx.sampleRate);
      if (!f) {
        if (++silent > 15) {
          history = [];
          out.textContent = '–';
          hint.textContent = 'Зіграй одну струну';
          needle.style.left = '50%';
          delete panel.dataset.state;
          keys.forEach(k => k.classList.remove('is-near'));
        }
        return;
      }
      silent = 0;
      history = [...history.slice(-4), f];
      const hz = [...history].sort((a, b) => a - b)[history.length >> 1];
      const off = t => 1200 * Math.log2(hz / t);
      const i = locked >= 0 ? locked : targets.reduce((best, t, j) => Math.abs(off(t)) < Math.abs(off(targets[best])) ? j : best, 0);
      let cents = off(targets[i]);
      // обертон замість основного тону (зсув рівно на октаву)
      if (Math.abs(Math.abs(cents) - 1200) < 80) cents -= Math.sign(cents) * 1200;
      const ok = Math.abs(cents) <= 5;
      out.textContent = strings[i];
      needle.style.left = `${50 + Math.max(-50, Math.min(50, cents))}%`;
      panel.dataset.state = ok ? 'ok' : 'off';
      hint.textContent = ok ? 'Строїть' : `${cents < 0 ? 'Підтягни' : 'Послаб'} · ${cents > 0 ? '+' : '−'}${Math.round(Math.abs(cents))} центів`;
      keys.forEach((k, j) => k.classList.toggle('is-near', j === i));
    }, 80);
  }

  TUNINGS.forEach(([name, notes], index) => {
    const item = document.createElement('li');
    item.className = 'tuning';
    item.innerHTML = `<button type="button" class="tuning-head" aria-expanded="false"><b>${name}<i class="check" aria-hidden="true"></i></b><span>${notes.replace(/\d/g, '')}</span></button><div class="drop"><div><div class="drop-body"><button type="button" class="tune-btn">Налаштувати</button></div></div></div>`;
    const head = item.firstChild, button = item.querySelector('.tune-btn');
    head.onclick = () => {
      select(index);
      const open = !item.classList.contains('is-open');
      stop();
      [...list.children].forEach(li => {
        li.classList.toggle('is-open', li === item && open);
        li.firstChild.setAttribute('aria-expanded', li === item && open);
      });
    };
    button.onclick = () => session?.button === button ? stop() : start(button, notes.split(' '));
    list.append(item);
  });

  // вибраний стрій: галочка в списку та назва в головному меню
  function select(index) {
    const [name, notes] = TUNINGS[index];
    document.getElementById('tuningName').textContent = name;
    dispatchEvent(new CustomEvent('gr-tuning', { detail: { name, notes: notes.split(' ') } }));
    [...list.children].forEach((li, i) => {
      li.classList.toggle('is-selected', i === index);
      li.firstChild.setAttribute('aria-current', i === index);
    });
    try { localStorage.setItem('gr-tuning-chosen', name); } catch (e) {}
  }
  // без явного вибору стрій не підставляється
  let saved = -1;
  try { saved = TUNINGS.findIndex(([name]) => name === localStorage.getItem('gr-tuning-chosen')); } catch (e) {}
  if (saved >= 0) select(saved);
  else document.getElementById('tuningName').textContent = 'Не вибрано';

  // режими перемикаються з меню нижнього бара (nav.js)
  function show(view) {
    if (view !== 'tunings') stop();
    const panel = ['tunings', 'chords', 'search'].includes(view) ? view : 'main';
    document.querySelectorAll('[data-panel]').forEach(p => p.hidden = p.dataset.panel !== panel);
    scrollTo(0, 0);
  }
  addEventListener('gr-view', e => show(e.detail));
  try { show(localStorage.getItem('gr-create-view')); } catch (e) {}

  // мікрофон не лишається увімкненим, коли сторінку згорнули чи залишили
  addEventListener('pagehide', stop);
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
})();
