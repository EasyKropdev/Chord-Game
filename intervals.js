// Вид «Інтервали»: форми на грифі. Стилі — scales.css, звук — play() з chords.html
(() => {
  const view = document.getElementById('intervalsView');
  const LETTERS = 'CDEFGAB';
  const PC = [0, 2, 4, 5, 7, 9, 11];
  const OPEN = [40, 45, 50, 55, 59, 64]; // від 6-ї струни до 1-ї
  const ROOTS = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
  const SIGN = { '-2': '♭♭', '-1': '♭', 0: '', 1: '♯', 2: '×' };
  // [коротко, назва, півтони, крок по літерах]
  const INTERVALS = [
    ['м2', 'Мала секунда', 1, 1], ['в2', 'Велика секунда', 2, 1],
    ['м3', 'Мала терція', 3, 2], ['в3', 'Велика терція', 4, 2],
    ['ч4', 'Чиста кварта', 5, 3], ['т', 'Тритон', 6, 4],
    ['ч5', 'Чиста квінта', 7, 4], ['м6', 'Мала секста', 8, 5],
    ['в6', 'Велика секста', 9, 5], ['м7', 'Мала септима', 10, 6],
    ['в7', 'Велика септима', 11, 6], ['ч8', 'Октава', 12, 7]
  ];
  let iv = 3, pc = 0, str = 0, dots = [];

  view.innerHTML = `
    <section>
      <div class="list" role="group" aria-label="Інтервал">${INTERVALS.map((x, i) => `<button type="button" data-iv="${i}" aria-label="${x[1]}">${x[0]}</button>`).join('')}</div>
      <h2>Нижня нота</h2>
      <div class="tonics" role="group" aria-label="Нижня нота">${ROOTS.map((r, i) => `<button type="button" data-pc="${i}">${r}</button>`).join('')}</div>
    </section>
    <section>
      <h2>Струна нижньої ноти</h2>
      <div class="tonics" role="group" aria-label="Струна">${OPEN.map((_, i) => `<button type="button" data-str="${i}">${6 - i}</button>`).join('')}</div>
    </section>
    <section>
      <h2 class="title"></h2>
      <div class="board"></div>
      <p class="hint" aria-live="polite"></p>
      <div class="actions"><button type="button" class="go">▶&#xFE0E; Послухати</button></div>
    </section>`;
  const q = s => view.querySelector(s);
  const freq = d => 440 * 2 ** ((OPEN[d.s] + d.f - 69) / 12);
  const frets = n => `${n} ${n === 1 ? 'лад' : n < 5 ? 'лади' : 'ладів'}`;

  function where(d) {
    const strings = d.s - str, diff = d.f - dots[0].f;
    const a = strings === 0 ? 'Та сама струна' : strings === 1 ? 'Сусідня тонша струна' : 'Через одну струну (тонше)';
    const b = diff === 0 ? 'той самий лад' : `на ${frets(Math.abs(diff))} ${diff > 0 ? 'вище' : 'нижче'}`;
    return `${a}, ${b}`;
  }

  function render() {
    const [short, name, semi, step] = INTERVALS[iv];
    const li = (LETTERS.indexOf(ROOTS[pc][0]) + step) % 7;
    const target = LETTERS[li] + SIGN[((pc + semi - PC[li] + 18) % 12) - 6];

    // лад від 4-го, щоб форми «назад» не виходили за поріжок
    let f = (pc - OPEN[str] % 12 + 12) % 12;
    if (f < 4) f += 12;
    dots = [{ s: str, f, label: ROOTS[pc], root: true }];
    for (let s = str; s < Math.min(6, str + 3); s++) {
      const t = f + semi - (OPEN[s] - OPEN[str]);
      if (t >= 0 && (s === str || Math.abs(t - f) <= 4)) dots.push({ s, f: t, label: short });
    }

    const used = dots.map(d => d.f);
    const lo = Math.max(1, Math.min(...used));
    const count = Math.max(5, Math.max(...used) - lo + 1);
    const w = 288 / count;
    const fx = n => n ? 44 + (n - lo + .5) * w : 30;
    const sy = s => 24 + (5 - s) * 26;

    let svg = '<svg class="neck" viewBox="0 0 340 184" aria-label="Інтервал на грифі">';
    for (let k = 0; k <= count; k++) svg += `<path class="${k === 0 && lo === 1 ? 'nut' : 'fret'}" d="M${44 + k * w} 24V154"/>`;
    for (let k = 0; k < count; k++) svg += `<text class="label" x="${44 + (k + .5) * w}" y="178">${lo + k}</text>`;
    for (let s = 0; s < 6; s++) svg += `<path class="string" data-s="${s}" stroke-width="${2.6 - s * .35}" d="M44 ${sy(s)}H332"/><text class="label" x="10" y="${sy(s) + 4}">${'EADGBe'[s]}</text>`;
    dots.forEach((d, i) => {
      svg += `<g class="dot${d.root ? ' tonic' : ''}" data-i="${i}"><circle cx="${fx(d.f)}" cy="${sy(d.s)}" r="11"/><text x="${fx(d.f)}" y="${sy(d.s) + 4}">${d.label}</text></g>`;
    });
    q('.board').innerHTML = svg + '</svg>';

    q('.title').textContent = `${name}: ${ROOTS[pc]} – ${target}`;
    q('.hint').textContent = `Півтонів: ${semi}. Торкнись точки, щоб побачити форму.`;
    [['iv', iv], ['pc', pc], ['str', str]].forEach(([key, value]) =>
      view.querySelectorAll(`[data-${key}]`).forEach(b => b.setAttribute('aria-pressed', +b.dataset[key] === value)));
  }

  view.addEventListener('click', e => {
    const el = e.target.closest('[data-iv], [data-pc], [data-str], [data-i], .go');
    if (!el) return;
    const { dataset } = el;
    if (dataset.iv) { iv = +dataset.iv; render(); }
    else if (dataset.pc) { pc = +dataset.pc; render(); }
    else if (dataset.str) { str = +dataset.str; render(); }
    else if (dataset.i) {
      const d = dots[+dataset.i];
      view.querySelectorAll('.dot').forEach(x => x.classList.toggle('on', x === el));
      q('.hint').textContent = d.root ? `Нижня нота: струна ${6 - d.s}, лад ${d.f}` : `${where(d)} (струна ${6 - d.s}, лад ${d.f})`;
      play(freq(d), 0, .7);
    } else {
      // по черзі, потім разом
      const [low, high] = dots;
      play(freq(low), 0, .55);
      play(freq(high), .6, .55);
      play(freq(low), 1.3);
      play(freq(high), 1.3);
    }
  });

  render();
})();
