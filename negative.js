// Негативна гармонія на квінтовому колі. Тональність і звук дає сторінка.
const Negative = (() => {
  const LETTERS = 'CDEFGAB';
  const SEMI = [0, 2, 4, 5, 7, 9, 11];
  const RING = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
  const TONICS = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B'];
  const R = 125, NODE = 20;
  const SHAPES = { '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11], 'm7♭5': [0, 3, 6, 10], dim: [0, 3, 6] };
  // тип дзеркального акорду та зсув його тоніки відносно (2·тоніка − корінь)
  const MIRROR = { '': ['m', 0], m: ['', 0], 7: ['m7♭5', -3], 'm7♭5': ['7', -3], m7: ['m7', -3], maj7: ['maj7', -4], dim: ['dim', 1] };
  const STEPS = { I: [0, ''], Imaj7: [0, 'maj7'], ii7: [1, 'm7'], IV: [3, ''], V: [4, ''], V7: [4, '7'], vi: [5, 'm'], ii: [1, 'm'], iii: [2, 'm'], 'vii°': [6, 'dim'],
    i: [0, 'm'], 'ii°': [1, 'dim'], III: [2, '', 3], iv: [3, 'm'], v: [4, 'm'], VI: [5, '', 8], VII: [6, '', 10] };
  // мінор — однойменний натуральний: та сама тоніка, тож і вісь та сама
  const DIATONIC = { major: ['I', 'ii', 'iii', 'IV', 'V', 'vi', 'vii°'], minor: ['i', 'ii°', 'III', 'iv', 'v', 'VI', 'VII'] };
  const BASE = ['I V vi IV', 'ii7 V7 Imaj7', 'I vi IV V'];
  // ~ означає дзеркальний акорд
  const GROUPS = [
    ['Оригінальні', BASE],
    ['Повністю негативні', BASE.map(p => p.split(' ').map(s => '~' + s).join(' '))],
    ['Міксовані', ['I V vi ~V', 'I vi IV ~V', 'ii7 ~V7 Imaj7']]
  ];

  const mod = (n, m = 12) => ((n % m) + m) % m;
  const spell = ({ l, pc }) => {
    const diff = mod(pc - SEMI[l] + 6) - 6;
    return LETTERS[l] + (diff > 0 ? '♯' : '♭').repeat(Math.abs(diff));
  };
  const freq = semi => 220 * 2 ** ((semi - 9) / 12);
  const angle = (pc, key) => -15 + 30 * mod((pc - key) * 7);

  function make(notes, type, root) {
    notes.sort((a, b) => mod(a.pc - root) - mod(b.pc - root));
    return { notes, type, root, name: spell(notes[0]) + type, freqs: SHAPES[type].map(v => freq(root + v)) };
  }

  // віддзеркалення акорду відносно осі тональності
  function flip(c, key) {
    const tonic = LETTERS.indexOf(TONICS[key][0]);
    const notes = c.notes.map(n => ({ l: mod(2 * tonic + 4 - n.l, 7), pc: mod(2 * key + 7 - n.pc) }));
    const [type, shift] = MIRROR[c.type];
    return make(notes, type, mod(2 * key - c.root + shift));
  }

  function chord(token, key) {
    const negative = token[0] === '~';
    const step = token.replace('~', '');
    const [degree, type, semi = SEMI[degree]] = STEPS[step];
    const tonic = LETTERS.indexOf(TONICS[key][0]);
    const root = mod(key + semi);
    const plain = make(SHAPES[type].map((v, i) => ({ l: (tonic + degree + 2 * i) % 7, pc: mod(root + v) })), type, root);
    return { ...(negative ? flip(plain, key) : plain), negative, step };
  }

  function el(tag, attrs, parent) {
    const e = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    parent.append(e);
    return e;
  }

  function mount(root, play) {
    root.innerHTML = `
      <div class="ng-card ng-wheel">
        <h2>Негативна гармонія <small></small></h2>
        <svg viewBox="-160 -165 320 330" role="group" aria-label="Квінтове коло з віссю симетрії"></svg>
        <p class="ng-info" aria-live="polite"></p>
        <p class="ng-legend"><span class="orig">оригінал</span><span class="neg">негатив</span><span class="pair">дзеркальна пара</span></p>
      </div>
      <div class="ng-diat" role="group" aria-label="Діатонічні акорди"></div>
      <div class="ng-lists"></div>`;
    const svg = root.querySelector('svg');
    const info = root.querySelector('.ng-info');
    const lists = root.querySelector('.ng-lists');
    const diat = root.querySelector('.ng-diat');
    el('circle', { r: R, class: 'ng-track' }, svg);
    el('line', { x1: 0, y1: -162, x2: 0, y2: 162, class: 'ng-axis' }, svg);
    const mirrors = el('g', {}, svg);
    const turns = [];
    let key = null, timers = [];
    let folded = [];
    try { folded = JSON.parse(localStorage.getItem('gr-negative-folded')) || []; } catch (e) {}

    const stop = () => { timers.forEach(clearTimeout); timers = []; };
    let lad = 'major';
    try { if (localStorage.getItem('gr-negative-lad') === 'minor') lad = 'minor'; } catch (e) {}

    function renderDiat() {
      const toggle = document.createElement('div');
      toggle.className = 'ng-lad';
      [['major', 'Мажор'], ['minor', 'Мінор']].forEach(([value, title]) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = title;
        b.setAttribute('aria-pressed', value === lad);
        b.onclick = () => {
          stop();
          lad = value;
          try { localStorage.setItem('gr-negative-lad', lad); } catch (e) {}
          renderDiat();
          show([]);
        };
        toggle.append(b);
      });
      diat.replaceChildren(toggle);
      DIATONIC[lad].forEach(step => chipFor(chord(step, key), diat));
    }

    function show(notes, title, chip, result) {
      const on = notes.map(n => n.pc);
      const pairs = on.map(pc => mod(2 * key + 7 - pc));
      nodes.forEach((g, pc) => {
        g.classList.toggle('on', on.includes(pc));
        g.classList.toggle('pair', pairs.includes(pc));
        g.setAttribute('aria-pressed', on.includes(pc));
      });
      mirrors.replaceChildren();
      on.forEach(pc => {
        const a = angle(pc, key) * Math.PI / 180;
        const x = Math.max(0, Math.abs(Math.sin(a) * R) - NODE), y = -Math.cos(a) * R;
        el('line', { x1: -x, y1: y, x2: x, y2: y, class: 'ng-mirror' }, mirrors);
      });
      root.querySelectorAll('.ng-chip').forEach(b => b.setAttribute('aria-pressed', b === chip));
      info.innerHTML = title
        ? `<strong>${title} → ${result}</strong>${notes.map((n, i) => `${spell(n)} ↔ ${RING[pairs[i]]}`).join(' · ')}`
        : 'Торкнися ноти, акорду або послідовності.';
    }

    const select = (c, chip) => { show(c.notes, c.name, chip, flip(c, key).name); play(c.freqs); };

    function chipFor(c, parent) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `ng-chip ${c.negative ? 'neg' : 'orig'}`;
      b.textContent = c.name;
      b.setAttribute('aria-label', `${c.name}, ${c.negative ? 'негативний' : 'оригінальний'}`);
      b.setAttribute('aria-pressed', false);
      b.onclick = () => { stop(); select(c, b); };
      parent.append(b);
      return b;
    }

    const nodes = RING.map((name, pc) => {
      const g = el('g', { class: 'ng-node', role: 'button', tabindex: 0, 'aria-label': name }, svg);
      el('circle', { r: NODE }, g);
      el('text', { dy: '.35em' }, g).textContent = name;
      const pick = () => {
        stop();
        const pair = mod(2 * key + 7 - pc);
        show([{ l: LETTERS.indexOf(name[0]), pc }], name, null, RING[pair]);
        play([freq(pc), freq(pair)]);
      };
      g.addEventListener('click', pick);
      g.addEventListener('keydown', e => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); }
      });
      return g;
    });

    function render() {
      root.querySelector('h2 small').textContent = `${TONICS[key]} Major`;
      // найкоротший поворот до нового положення
      nodes.forEach((g, pc) => {
        const target = angle(pc, key), prev = turns[pc] ?? target;
        const next = turns[pc] = prev + mod(target - prev + 180, 360) - 180;
        g.style.transform = `rotate(${next}deg) translate(0px, ${-R}px) rotate(${-next}deg)`;
      });
      renderDiat();
      lists.replaceChildren(...GROUPS.map(([title, progressions]) => {
        const card = document.createElement('section');
        card.className = 'ng-card';
        card.innerHTML = `<h3><button type="button" class="ng-fold">${title}</button></h3>`;
        const fold = card.querySelector('.ng-fold');
        const setFold = closed => {
          fold.setAttribute('aria-expanded', !closed);
          card.classList.toggle('is-folded', closed);
        };
        setFold(folded.includes(title));
        fold.onclick = () => {
          const closed = !card.classList.contains('is-folded');
          setFold(closed);
          folded = closed ? [...folded, title] : folded.filter(t => t !== title);
          try { localStorage.setItem('gr-negative-folded', JSON.stringify(folded)); } catch (e) {}
        };
        progressions.forEach(progression => {
          const chords = progression.split(' ').map(t => chord(t, key));
          const row = document.createElement('div');
          row.className = 'ng-row';
          row.innerHTML = `<button type="button" class="ng-play">▶ ${chords.map(c => (c.negative ? '−' : '') + c.step).join(' – ')}</button><div class="ng-chips"></div>`;
          const chips = chords.map(c => chipFor(c, row.lastChild));
          row.firstChild.onclick = () => {
            stop();
            chords.forEach((c, i) => timers.push(setTimeout(() => select(c, chips[i]), i * 900)));
          };
          card.append(row);
        });
        return card;
      }));
    }

    addEventListener('gr-view', stop);

    return next => {
      if (next === key) return;
      stop();
      key = next;
      render();
      show([]);
    };
  }

  return { mount };
})();
