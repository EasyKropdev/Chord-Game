// Гра «Ритм» на game.html: показує рисунок, грає його, слухає повтор через мікрофон.
// Серця, звуки й завдання — зі скрипта сторінки
(() => {
  const $ = id => document.getElementById(id);
  const HEARTS = 5;
  const LOUD = .01; // тихіше вважаємо тишею
  const NAMES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
  const METERS = { '2/4': { beats: 2, beat: 4, group: 4 }, '3/4': { beats: 3, beat: 4, group: 4 }, '4/4': { beats: 4, beat: 4, group: 4 }, '6/8': { beats: 6, beat: 2, group: 6 } };
  const COUNTS = [4, 6, 8, 12];
  // клітинки по 16-х: x — удар, - — тягнеться, . — пауза. Рівні від простого до складного
  const CELLS = {
    4: [['x---'], ['x-x-', '....'], ['x-xx', 'xxx-', '..x-'], ['xxxx', 'x--x', 'xx-x', '.xx-']],
    6: [['x-----'], ['x-x-x-', 'x---x-'], ['x-..x-', '..x-x-'], ['xxx-x-', 'x--xx-', 'x-xxxx']]
  };
  // ноти першої позиції для кожного рівня (MIDI)
  const POOLS = [[64], [64], [64, 67], [59, 60, 64, 67]];
  const WHERE = { 59: '2-а відкрита', 60: '2-а, 1 лад', 64: '1-а відкрита', 67: '1-а, 3 лад' };
  const screen = $('beatScreen'), panel = $('beatPanel');

  let meter = '4/4', bpm = 70, total = 6;
  let index = 0, lost = 0, pattern = null, session = 0, round = null;
  let stream = null, source = null, analyser = null, buf = null, bus = null;
  let listener = null, frame = 0, next = null;

  const pick = list => list[Math.floor(Math.random() * list.length)];
  const s16 = () => 60 / bpm / METERS[meter].beat;

  function renderPanel() {
    const row = (label, values, current, key) => `<div class="beat-row" role="group" aria-label="${label}">${values.map(v => `<button type="button" data-${key}="${v}" aria-pressed="${v === current}">${v}</button>`).join('')}</div>`;
    panel.innerHTML = `
      ${row('Музичний розмір', Object.keys(METERS), meter, 'meter')}
      <span class="muted">Кількість рисунків</span>
      ${row('Кількість рисунків', COUNTS, total, 'total')}
      <div class="tempo">
        <button type="button" data-bpm="-5" aria-label="Повільніше">−</button>
        <output>${bpm} bpm</output>
        <button type="button" data-bpm="5" aria-label="Швидше">+</button>
      </div>`;
  }
  panel.addEventListener('click', e => {
    const btn = e.target.closest('button');
    if (!btn) return;
    const { meter: m, total: t, bpm: step } = btn.dataset;
    if (m) meter = m;
    if (t) total = Number(t);
    if (step) bpm = Math.min(140, Math.max(40, bpm + Number(step)));
    renderPanel();
  });

  // ---------- Рисунок ----------
  function generate(i) {
    const { beats, beat, group } = METERS[meter];
    const groups = beats * beat / group;
    const level = Math.min(3, Math.floor(i * 4 / total));
    const cells = CELLS[group];
    let parts, events, hits;
    do {
      parts = Array.from({ length: groups }, () => pick(cells.slice(0, level + 1).flat()));
      if (level) parts[Math.floor(Math.random() * groups)] = pick(cells[level]);
      events = [];
      parts.forEach((cell, g) => {
        for (let p = 0; p < cell.length;) {
          const rest = cell[p] === '.';
          let len = 1;
          while (p + len < cell.length && cell[p + len] === (rest ? '.' : '-')) len++;
          events.push({ at: g * group + p, len, rest, group: g });
          p += len;
        }
      });
      hits = events.filter(e => !e.rest);
    } while (hits.length < 2);
    const pool = POOLS[level];
    hits.forEach((h, n) => { h.midi = n && Math.random() < .5 ? hits[n - 1].midi : pick(pool); });
    return { events, hits, length: groups * group };
  }

  function draw() {
    const { events, length } = pattern;
    const unit = 320 / length;
    const x = e => 14 + e.at * unit;
    const path = (d, cls = 'stroke') => `<path class="${cls}" d="${d}"/>`;
    let svg = `<svg viewBox="0 0 340 100" aria-label="Ритмічний рисунок ${meter}">` + path('M4 58H336', 'line');
    events.forEach(e => {
      const X = x(e), dotted = e.len === 3 || e.len === 6;
      if (e.rest) {
        if (e.len >= 4) svg += path(`M${X - 3} 41l10 12c-6 6-5 9 1 16c-8-3-12 1-7 9c-9-5-10-14 0-13l-7-10c6-6 7-9 3-14z`, 'fill');
        else {
          svg += `<circle cx="${X - 2}" cy="52" r="3"/>` + path(`M${X - 1} 54q6 4 10-5l-6 24`);
          if (e.len === 1) svg += `<circle cx="${X - 4}" cy="61" r="3"/>` + path(`M${X - 3} 63q6 4 10-5`);
        }
      } else {
        svg += `<g class="note" data-at="${e.at}"><ellipse cx="${X}" cy="58" rx="6" ry="4.5"/>${path(`M${X + 5} 57V24`)}<text x="${X}" y="80">${NAMES[e.midi % 12]}</text><circle class="mark" cx="${X}" cy="93" r="3.5"/></g>`;
      }
      if (dotted) svg += `<circle cx="${X + 11}" cy="54" r="2.2"/>`;
    });
    // ребра й прапорці: з'єднуємо сусідні короткі ноти в межах долі
    let run = [];
    const flush = () => {
      if (run.length === 1) {
        const e = run[0], X = x(e) + 5;
        svg += path(`M${X} 24q10 7 6 18`);
        if (e.len === 1) svg += path(`M${X} 32q10 7 6 18`);
      } else if (run.length) {
        svg += path(`M${x(run[0]) + 5} 25H${x(run[run.length - 1]) + 5}`, 'beam');
        run.forEach((e, i) => {
          if (e.len !== 1) return;
          const X = x(e) + 5, nxt = run[i + 1], prev = run[i - 1];
          if (nxt && nxt.len === 1) svg += path(`M${X} 32H${x(nxt) + 5}`, 'beam');
          else if (!prev || prev.len !== 1) svg += path(`M${X} 32h${nxt ? 8 : -8}`, 'beam');
        });
      }
      run = [];
    };
    events.forEach(e => {
      if (run.length && (e.rest || e.group !== run[0].group)) flush();
      if (!e.rest && e.len < 4) run.push(e);
      else flush();
    });
    flush();
    $('beatScore').innerHTML = svg + '</svg>';
    $('beatNotes').textContent = [...new Set(pattern.hits.map(h => h.midi))].map(m => `${NAMES[m % 12]}: ${WHERE[m]}`).join(' · ');
  }

  // ---------- Звук ----------
  function tone(ctx, time, freq, length, volume, type = 'sine') {
    const osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(.0001, time);
    gain.gain.linearRampToValueAtTime(volume, time + .005);
    gain.gain.exponentialRampToValueAtTime(.0001, time + length);
    osc.connect(gain).connect(bus);
    osc.start(time);
    osc.stop(time + length + .02);
  }

  // ---------- Мікрофон ----------
  // Висота тону алгоритмом YIN (від 120 Гц)
  function detect(data, rate) {
    const size = 1500, min = Math.floor(rate / 1000), max = Math.ceil(rate / 120);
    const from = data.length - size - max;
    const d = new Float32Array(max + 1);
    let sum = 0;
    for (let tau = 1; tau <= max; tau++) {
      let diff = 0;
      for (let i = from; i < from + size; i++) { const v = data[i] - data[i + tau]; diff += v * v; }
      sum += diff;
      d[tau] = sum ? diff * tau / sum : 1;
    }
    for (let tau = Math.max(2, min); tau < max; tau++) {
      if (d[tau] >= .2) continue;
      while (tau + 1 < max && d[tau + 1] < d[tau]) tau++;
      const a = d[tau - 1], b = d[tau], c = d[tau + 1], k = a - 2 * b + c;
      return rate / (tau + (k ? (a - c) / (2 * k) : 0));
    }
    return null;
  }

  // удар — різкий стрибок високих частот (атака медіатора чи пальця)
  function listen() {
    if (!round) return;
    const ctx = analyser.context, now = ctx.currentTime;
    analyser.getFloatTimeDomainData(buf);
    let energy = 0, high = 0;
    for (let i = buf.length - 512; i < buf.length; i++) {
      energy += buf[i] * buf[i];
      high += (buf[i] - buf[i - 1]) ** 2;
    }
    const rms = Math.sqrt(energy / 512);
    high = Math.sqrt(high / 512);
    const past = round.past;
    const average = past.length ? past.reduce((a, b) => a + b, 0) / past.length : 0;
    const inWindow = now > round.answer - .06 && now < round.end + .3;

    if (inWindow && rms > LOUD && high > average * 1.8 && now - round.lastHit > .08) {
      round.lastHit = now;
      round.played.push({ time: now - .01, midi: null });
    }
    past.push(high);
    if (past.length > 6) past.shift();

    // висоту читаємо трохи після атаки
    const hit = round.played[round.played.length - 1];
    if (hit && !hit.read && now - hit.time > .06) {
      hit.read = true;
      const freq = detect(buf, ctx.sampleRate);
      if (freq) {
        hit.midi = 69 + 12 * Math.log2(freq / 440);
        const near = Math.round(hit.midi), cents = Math.round((hit.midi - near) * 100);
        $('beatHeard').textContent = `Чую: ${NAMES[near % 12]} ${cents > 0 ? '+' : ''}${cents} ц`;
      }
    }
  }

  // ---------- Перевірка ----------
  function judge() {
    const tol = Math.min(.16, Math.max(.09, s16() * .6));
    const expected = pattern.hits.map(h => round.answer + h.at * s16());
    let best = null;
    // підбираємо затримку пристрою (динамік + мікрофон)
    for (let shift = -.05; shift <= .3; shift += .01) {
      const used = new Set();
      let error = 0;
      const match = expected.map(t => {
        let found = null, gap = tol;
        round.played.forEach((p, i) => {
          const d = Math.abs(p.time - shift - t);
          if (!used.has(i) && d <= gap) { found = i; gap = d; }
        });
        if (found !== null) { used.add(found); error += gap; }
        return found;
      });
      if (!best || used.size > best.count || (used.size === best.count && error < best.error)) best = { match, count: used.size, error };
    }
    let read = 0, good = 0;
    const marks = pattern.hits.map((h, n) => {
      const p = round.played[best.match[n]];
      if (!p) return 'miss';
      if (p.midi === null) return 'ok';
      read++;
      const ok = Math.round(p.midi) % 12 === h.midi % 12; // октава не важлива
      if (ok) good++;
      return ok ? 'ok' : 'pitch';
    });
    const size = expected.length, allow = size >= 8 ? 1 : 0;
    const missed = size - best.count, extra = round.played.length - best.count;
    let problem = '';
    if (!best.count) problem = 'Не чую гри';
    else if (missed > allow) problem = `Пропущено або не в ритмі: ${missed}`;
    else if (extra > allow) problem = `Зайві удари: ${extra}`;
    else if (read < best.count / 3) problem = 'Не розчув ноти — грай чіткіше';
    else if (good < read * .7) problem = 'Ритм є, але ноти не ті';
    return { marks, problem };
  }

  // ---------- Хід гри ----------
  function renderHearts(broken = -1) {
    $('beatHearts').replaceChildren(...Array.from({ length: HEARTS }, (_, i) => {
      const slot = document.createElement('div');
      slot.className = 'heart-slot' + (i === broken ? ' heart-crack-anim' : '');
      slot.innerHTML = createHeartSVG(i < lost);
      return slot;
    }));
  }

  function halt() {
    clearInterval(listener);
    clearTimeout(next);
    cancelAnimationFrame(frame);
    listener = next = null;
    round = null;
    if (bus) bus.disconnect();
    bus = null;
  }

  function release() {
    halt();
    if (source) source.disconnect();
    if (stream) stream.getTracks().forEach(t => t.stop());
    stream = source = analyser = null;
  }

  function tick() {
    if (!round) return;
    const ctx = analyser.context, now = ctx.currentTime;
    const { beats, beat } = METERS[meter];
    const { demo, answer, end } = round;
    const phase = now < demo ? 'count' : now < answer ? 'demo' : now < end ? 'answer' : 'check';
    const from = phase === 'count' ? demo - beats * beat * s16() : phase === 'demo' ? demo : answer;
    const pos = (now - from) / s16();

    $('beatBig').textContent = phase === 'check' || pos < 0 ? '…' : Math.min(beats, Math.floor(pos / beat) + 1);
    const text = { count: 'Приготуйся', demo: 'Слухай', answer: 'Твоя черга — грай!', check: 'Перевіряю…' }[phase];
    if ($('beatStatus').textContent !== text) $('beatStatus').textContent = text;
    screen.classList.toggle('is-answer', phase === 'answer');
    screen.querySelectorAll('.note').forEach((note, i) => {
      const h = pattern.hits[i];
      note.classList.toggle('on', (phase === 'demo' || phase === 'answer') && pos >= h.at && pos < h.at + h.len);
    });

    if (now > end + .35) return finishRound();
    frame = requestAnimationFrame(tick);
  }

  function play() {
    halt();
    const ctx = getAudioCtx();
    const { beats, beat } = METERS[meter];
    const bar = pattern.length * s16();
    bus = ctx.createGain();
    bus.connect(ctx.destination);

    const start = ctx.currentTime + .2;
    const demo = start + bar, answer = demo + bar;
    for (let i = 0; i < beats; i++) {
      const t = i * beat * s16(), accent = i === 0 || (meter === '6/8' && i === 3);
      tone(ctx, start + t, accent ? 1400 : 1000, .05, accent ? .25 : .15);
      tone(ctx, demo + t, accent ? 1400 : 1000, .04, .06);
      // під час відповіді метронома немає: мікрофон прийняв би клацання за удар
    }
    pattern.hits.forEach(h => {
      const length = Math.max(.07, Math.min(.7, h.len * s16() - .03));
      tone(ctx, demo + h.at * s16(), 440 * 2 ** ((h.midi - 69) / 12), length, .35, 'triangle');
    });

    round = { demo, answer, end: answer + bar, played: [], past: [], lastHit: 0 };
    screen.querySelectorAll('.note').forEach(n => n.classList.remove('ok', 'miss', 'pitch'));
    $('beatHeard').textContent = '';
    listener = setInterval(listen, 10);
    frame = requestAnimationFrame(tick);
  }

  function show() {
    $('beatProgress').textContent = `Рисунок ${index + 1} з ${total} · ${meter} · ${bpm} bpm`;
    draw();
    play();
  }

  function finishRound() {
    const { marks, problem } = judge();
    halt();
    screen.classList.remove('is-answer');
    screen.querySelectorAll('.note').forEach((note, i) => {
      note.classList.remove('on');
      note.classList.add(marks[i]);
    });
    dispatchEvent(new CustomEvent('gr-progress', { detail: { mode: 'rhythm', ok: !problem } }));
    if (problem) {
      lost++;
      soundCrack();
      renderHearts(lost - 1);
      $('beatStatus').textContent = `${problem}. Ще спроба`;
      if (lost >= HEARTS) next = setTimeout(() => finish('Сердечка закінчилися'), 1500);
      else next = setTimeout(play, 2500);
    } else {
      index++;
      soundHurrah();
      $('beatStatus').textContent = 'Правильно!';
      if (index >= total) next = setTimeout(() => finish('Усі рисунки зіграні!'), 1500);
      else next = setTimeout(() => { pattern = generate(index); show(); }, 2200);
    }
  }

  function finish(title) {
    release();
    $('beatPlay').classList.add('hidden');
    $('beatEnd').classList.remove('hidden');
    $('beatTitle').textContent = title;
    $('beatResult').textContent = `Зіграно рисунків: ${index} з ${total}`;
    $('beatTask').textContent = lost >= HEARTS ? `Твоє завдання: ${pickRandomTask()}` : '';
    $('beatStop').textContent = 'Назад';
    if (lost < HEARTS) soundFanfare();
  }

  function fail(message) {
    release();
    $('beatStatus').textContent = message;
    $('beatStop').textContent = 'Назад';
  }

  async function start() {
    release();
    const mine = ++session;
    index = lost = 0;
    $('menuScreen').classList.add('hidden');
    screen.classList.remove('hidden', 'is-answer');
    $('beatPlay').classList.remove('hidden');
    $('beatEnd').classList.add('hidden');
    $('beatStop').textContent = 'Стоп';
    ['beatProgress', 'beatScore', 'beatNotes', 'beatBig', 'beatHeard'].forEach(id => { $(id).textContent = ''; });
    $('beatStatus').textContent = 'Дозволь доступ до мікрофона';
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
    pattern = generate(0);
    show();
  }

  function leave() {
    session++;
    release();
    screen.classList.add('hidden');
    $('menuScreen').classList.remove('hidden');
  }

  $('beatStop').addEventListener('click', leave);
  $('beatAgain').addEventListener('click', start);
  addEventListener('pagehide', leave);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && !screen.classList.contains('hidden')) leave();
  });

  window.BeatGame = {
    active: () => document.querySelectorAll('.mode-dots button')[3].getAttribute('aria-current') === 'true',
    start
  };
  renderPanel();
})();
