// Гра «Тоніка» на game.html: мікрофон слухає одну ноту.
// Акорди, серця, звуки й завдання — зі скрипта сторінки
(() => {
  const $ = id => document.getElementById(id);
  const HEARTS = 5, SECONDS = 5;
  const TICK = 50;        // мс між замірами
  const STABLE = 6;       // стільки замірів поспіль = нота зіграна (~0,3 с)
  const LOUD = .008;      // тихіше вважаємо тишею
  const SEMI = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const NAMES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
  const screen = $('tonicScreen');

  let queue = [], total = 0, index = 0, right = 0, lost = 0, chord = null;
  let stream = null, source = null, analyser = null, buf = null;
  let listener = null, pause = null, session = 0;
  let deadline = 0, armed = false, floor = 1, heard = -1, count = 0;

  const rootOf = name => (SEMI[name[0]] + (name[1] === '#' ? 1 : name[1] === 'b' ? 11 : 0)) % 12;

  // Висота тону алгоритмом YIN
  function detect(data, rate) {
    const size = 2048, min = Math.floor(rate / 1000), max = Math.ceil(rate / 70);
    const d = new Float32Array(max + 1);
    let sum = 0;
    for (let tau = 1; tau <= max; tau++) {
      let diff = 0;
      for (let i = 0; i < size; i++) { const x = data[i] - data[i + tau]; diff += x * x; }
      sum += diff;
      d[tau] = sum ? diff * tau / sum : 1;
    }
    for (let tau = Math.max(2, min); tau < max; tau++) {
      if (d[tau] >= .15) continue;
      while (tau + 1 < max && d[tau + 1] < d[tau]) tau++;
      const a = d[tau - 1], b = d[tau], c = d[tau + 1], k = a - 2 * b + c;
      return rate / (tau + (k ? (a - c) / (2 * k) : 0));
    }
    return null;
  }

  function renderHearts(broken = -1) {
    $('tonicHearts').replaceChildren(...Array.from({ length: HEARTS }, (_, i) => {
      const slot = document.createElement('div');
      slot.className = 'heart-slot' + (i === broken ? ' heart-crack-anim' : '');
      slot.innerHTML = createHeartSVG(i < lost);
      return slot;
    }));
  }

  function release() {
    clearInterval(listener);
    clearTimeout(pause);
    listener = pause = null;
    if (source) source.disconnect();
    if (stream) stream.getTracks().forEach(t => t.stop());
    stream = source = analyser = null;
  }

  function finish(title) {
    release();
    $('tonicPlay').classList.add('hidden');
    $('tonicEnd').classList.remove('hidden');
    $('tonicTitle').textContent = title;
    $('tonicScore').textContent = `Правильно: ${right} з ${total}`;
    $('tonicTask').textContent = lost >= HEARTS ? `Твоє завдання: ${pickRandomTask()}` : '';
    $('tonicStop').textContent = 'Назад';
    if (lost < HEARTS) soundFanfare();
  }

  function next() {
    if (lost >= HEARTS) return finish('Сердечка закінчилися');
    if (index >= total) return finish('Усі акорди зіграні!');
    chord = queue[index++];
    $('tonicProgress').textContent = `Акорд ${index} з ${total}`;
    $('tonicName').textContent = chord.name;
    $('tonicDiagram').innerHTML = createChordSVG(chord);
    $('tonicStatus').textContent = 'Зіграй тоніку (одну ноту)';
    $('tonicTimer').textContent = SECONDS;
    // нота, що ще дзвенить з минулого раунду, не рахується
    armed = false; floor = 1; heard = -1; count = 0;
    deadline = performance.now() + SECONDS * 1000;
    listener = setInterval(listen, TICK);
  }

  function answer(ok, message) {
    clearInterval(listener);
    listener = null;
    dispatchEvent(new CustomEvent('gr-progress', { detail: { mode: 'tonic', ok } }));
    if (ok) { right++; soundHurrah(); }
    else { lost++; soundCrack(); renderHearts(lost - 1); }
    $('tonicStatus').textContent = message;
    pause = setTimeout(next, 1500);
  }

  function listen() {
    const left = deadline - performance.now();
    $('tonicTimer').textContent = Math.max(0, Math.ceil(left / 1000));

    analyser.getFloatTimeDomainData(buf);
    const rms = Math.sqrt(buf.reduce((s, x) => s + x * x, 0) / buf.length);
    // приймаємо звук після тиші або нового удару по струні
    if (rms < LOUD || rms > Math.max(floor * 2, LOUD)) armed = true;
    floor = Math.min(floor, rms);

    const freq = armed && rms >= LOUD ? detect(buf, analyser.context.sampleRate) : null;
    const midi = freq ? 69 + 12 * Math.log2(freq / 440) : null;
    if (midi !== null && Math.abs(midi - Math.round(midi)) <= .45) {
      const pc = ((Math.round(midi) % 12) + 12) % 12;
      count = pc === heard ? count + 1 : 1;
      heard = pc;
      if (count >= STABLE) {
        const tonic = rootOf(chord.name);
        return answer(pc === tonic, pc === tonic
          ? `Правильно: ${NAMES[pc]}`
          : `Зіграно ${NAMES[pc]}, а тоніка ${NAMES[tonic]}`);
      }
    } else count = 0;

    if (left <= 0) answer(false, `Час вийшов. Тоніка: ${NAMES[rootOf(chord.name)]}`);
  }

  function fail(message) {
    release();
    $('tonicStatus').textContent = message;
    $('tonicStop').textContent = 'Назад';
  }

  async function start() {
    release();
    const mine = ++session;
    queue = CHORDS.filter(c => selectedChordIds.has(c.id));
    if (!queue.length) {
      $('settingsError').classList.remove('hidden');
      return;
    }
    for (let i = queue.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [queue[i], queue[j]] = [queue[j], queue[i]];
    }
    total = queue.length;
    index = right = lost = 0;

    $('menuScreen').classList.add('hidden');
    screen.classList.remove('hidden');
    $('tonicPlay').classList.remove('hidden');
    $('tonicEnd').classList.add('hidden');
    $('tonicStop').textContent = 'Стоп';
    $('tonicName').textContent = '';
    $('tonicDiagram').innerHTML = '';
    $('tonicProgress').textContent = '';
    $('tonicTimer').textContent = SECONDS;
    $('tonicStatus').textContent = 'Дозволь доступ до мікрофона';
    renderHearts();

    if (!navigator.mediaDevices?.getUserMedia) return fail('Мікрофон недоступний. Відкрий сайт через HTTPS.');
    const ctx = getAudioCtx(); // до await, поки діє натискання кнопки
    try {
      const got = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false }
      });
      if (mine !== session) return got.getTracks().forEach(t => t.stop());
      stream = got;
    } catch (e) {
      if (mine === session) fail('Немає доступу до мікрофона. Дозволь його в налаштуваннях браузера.');
      return;
    }
    await ctx.resume();
    if (mine !== session) return;
    analyser = ctx.createAnalyser();
    analyser.fftSize = 4096;
    buf = new Float32Array(analyser.fftSize);
    source = ctx.createMediaStreamSource(stream);
    source.connect(analyser);
    next();
  }

  function leave() {
    session++;
    release();
    screen.classList.add('hidden');
    $('menuScreen').classList.remove('hidden');
  }

  $('tonicStop').addEventListener('click', leave);
  $('tonicAgain').addEventListener('click', start);
  addEventListener('pagehide', leave);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && !screen.classList.contains('hidden')) leave();
  });

  window.TonicGame = {
    active: () => document.querySelectorAll('.mode-dots button')[2].getAttribute('aria-current') === 'true',
    start
  };
})();
