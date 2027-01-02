// Вид «Фізика»: частота, довжина хвилі, обертони. Стилі — scales.css + physics.css
(() => {
  const view = document.getElementById('physicsView');
  const NOTES = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
  const OCTAVES = [2, 3, 4, 5];
  const SPEED = 343; // м/с, повітря при 20 °C
  const COUNT = 8;
  let pc = 9, octave = 3, shown = 0; // shown — гармоніка на анімації, 0 — складна хвиля (усі разом)
  let ctx, voices = [], timers = [], raf = 0;

  const base = () => 440 * 2 ** ((12 * (octave + 1) + pc - 69) / 12);
  const num = (x, d = 2) => x.toFixed(d).replace('.', ',');
  const length = f => SPEED / f >= 1 ? `${num(SPEED / f)} м` : `${num(SPEED / f * 100, 1)} см`;
  function nearest(f) {
    const m = 69 + 12 * Math.log2(f / 440), n = Math.round(m), cents = Math.round((m - n) * 100);
    return `${NOTES[n % 12]}${Math.floor(n / 12) - 1}${cents ? ` ${cents > 0 ? '+' : '−'}${Math.abs(cents)} ц` : ''}`;
  }

  view.innerHTML = `
    <section>
      <div class="tonics" role="group" aria-label="Нота">${NOTES.map((n, i) => `<button type="button" data-pc="${i}">${n}</button>`).join('')}</div>
      <div class="tonics octaves" role="group" aria-label="Октава">${OCTAVES.map(o => `<button type="button" data-oct="${o}">Октава ${o}</button>`).join('')}</div>
    </section>
    <section>
      <h2 class="title"></h2>
      <dl class="facts">
        <div><dt>Частота f</dt><dd class="f"></dd></div>
        <div><dt>Довжина λ</dt><dd class="l"></dd></div>
        <div><dt>Період T</dt><dd class="t"></dd></div>
      </dl>
      <canvas role="img" aria-label="Анімація звукової хвилі"></canvas>
      <p class="hint">λ = v / f, v = ${SPEED} м/с. Анімацію сильно сповільнено. Угорі — тиск, унизу — частинки повітря.</p>
    </section>
    <section>
      <h2>Обертони</h2>
      <div class="partials"></div>
      <div class="actions"><button type="button" class="go">Разом · складна хвиля</button><button type="button" class="seq">По черзі</button></div>
      <p class="hint">Чисті синуси. «ц» — цент, 1/100 півтону. Низькі ноти краще чути в навушниках.</p>
    </section>`;
  const q = s => view.querySelector(s);
  const canvas = q('canvas'), g = canvas.getContext('2d');

  function mark(list) {
    view.querySelectorAll('[data-n]').forEach(b => b.setAttribute('aria-pressed', list.includes(+b.dataset.n)));
  }

  function stop() {
    timers.forEach(clearTimeout);
    timers = [];
    voices.forEach(v => { try { v.stop(); } catch (e) {} });
    voices = [];
    mark([]);
  }

  function tone(n, level, dur) {
    ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
    const t = ctx.currentTime, osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.frequency.value = base() * n; // sine — без власних обертонів
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(level, t + .03);
    gain.gain.setValueAtTime(level, t + dur - .15);
    gain.gain.linearRampToValueAtTime(0, t + dur);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + dur);
    voices.push(osc);
  }

  function solo(n, dur) {
    shown = n;
    mark([n]);
    tone(n, .2, dur);
    title();
    draw(performance.now());
  }

  const all = Array.from({ length: COUNT }, (_, i) => i + 1);

  function title() {
    const f = base() * (shown || 1);
    q('.title').textContent = shown ? `${shown}-а гармоніка ≈ ${nearest(f)}` : `Нота ${NOTES[pc]}${octave}: складна хвиля`;
    q('.f').textContent = `${num(f, 1)} Гц`;
    q('.l').textContent = length(f);
    q('.t').textContent = `${num(1000 / f)} мс`;
  }

  function render() {
    stop();
    shown = 0;
    title();
    q('.partials').innerHTML = all.map(n => {
      const f = base() * n;
      return `<button type="button" class="partial" data-n="${n}" aria-pressed="false">
        <b>${n}</b><span>${nearest(f)}<small>${n === 1 ? 'основний тон' : `${n - 1}-й обертон`}</small></span>
        <span class="end">${num(f, 1)} Гц<small>${length(f)}</small></span></button>`;
    }).join('');
    view.querySelectorAll('[data-pc]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.pc === pc));
    view.querySelectorAll('[data-oct]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.oct === octave));
    draw(performance.now());
  }

  // [тиск, зміщення частинок] у фазі a; амплітуди 1/n, як у звуці «Разом»
  function sample(a) {
    if (shown) return [Math.sin(a), Math.cos(a)];
    let p = 0, x = 0;
    all.forEach(n => { p += Math.sin(n * a) / n; x += Math.cos(n * a) / (n * n); });
    return [p / 1.8, x / 1.8]; // 1.8 ≈ пік суми
  }

  function draw(now) {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w) return;
    const dpr = devicePixelRatio || 1;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    const css = getComputedStyle(view);
    const ink = css.getPropertyValue('--text-primary'), muted = css.getPropertyValue('--text-muted');

    const lambda = SPEED / (base() * (shown || 1));
    const span = Math.min(5, lambda * (shown ? 16 : 6)); // метрів у кадрі
    const wave = lambda / span * w;        // довжина хвилі в пікселях
    const k = 2 * Math.PI / wave;
    // швидкість однакова для всіх нот: увесь кадр за 5 с
    const phase = calm.matches ? 0 : k * w * now / 5000;

    g.strokeStyle = ink;
    g.lineWidth = 2;
    g.beginPath();
    for (let x = 0; x <= w; x++) g.lineTo(x, 55 - 30 * sample(k * x - phase)[0]);
    g.stroke();

    // λ: відстань між сусідніми гребенями (нерухома лінійка)
    g.strokeStyle = g.fillStyle = muted;
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(1, 12); g.lineTo(wave, 12);
    g.moveTo(1, 7); g.lineTo(1, 17);
    g.moveTo(wave, 7); g.lineTo(wave, 17);
    g.stroke();
    g.font = '11px system-ui, sans-serif';
    g.textAlign = 'right';
    g.fillText(`кадр ${num(span)} м`, w - 2, 12);
    g.textAlign = 'left';
    g.fillText('λ', wave + 5, 16);

    // поздовжня хвиля: частинки згущуються й розріджуються
    g.fillStyle = ink;
    const push = Math.min(.8 / k, 9);
    for (let x = 0; x <= w; x += 7) {
      for (let y = 104; y <= h - 6; y += 10) {
        g.beginPath();
        g.arc(x + push * sample(k * x - phase)[1], y, 1.6, 0, 2 * Math.PI);
        g.fill();
      }
    }
  }

  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  function loop(now) {
    draw(now);
    raf = canvas.clientWidth && !calm.matches ? requestAnimationFrame(loop) : 0;
  }
  // спрацьовує і коли вид стає видимим
  new ResizeObserver(() => { if (!raf) loop(performance.now()); }).observe(canvas);
  new MutationObserver(() => draw(performance.now())).observe(document.documentElement, { attributeFilter: ['data-theme'] });

  view.addEventListener('click', e => {
    const el = e.target.closest('[data-pc], [data-oct], [data-n], .go, .seq');
    if (!el) return;
    if (el.dataset.pc) { pc = +el.dataset.pc; render(); return; }
    if (el.dataset.oct) { octave = +el.dataset.oct; render(); return; }
    stop();
    if (el.dataset.n) {
      solo(+el.dataset.n, 1.5);
      timers.push(setTimeout(() => mark([]), 1500));
    } else if (el.classList.contains('seq')) {
      all.forEach((n, i) => timers.push(setTimeout(() => solo(n, .7), i * 800)));
      timers.push(setTimeout(() => { mark([]); shown = 0; title(); draw(performance.now()); }, COUNT * 800));
    } else {
      shown = 0;
      title();
      draw(performance.now());
      mark(all);
      all.forEach(n => tone(n, .12 / n, 2.5));
      timers.push(setTimeout(() => mark([]), 2500));
    }
  });

  addEventListener('gr-view', stop);
  addEventListener('pagehide', stop);
  render();
})();
