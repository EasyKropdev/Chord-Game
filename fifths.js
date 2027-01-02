// Кварто-квінтове коло + шкала інтервалів. Стан тримає сторінка, тут лише рендер.
const Fifths = (() => {
  const MAJOR = ['C', 'G', 'D', 'A', 'E', 'B', 'G♭', 'D♭', 'A♭', 'E♭', 'B♭', 'F'];
  const MINOR = ['a', 'e', 'b', 'f♯', 'c♯', 'g♯', 'e♭', 'b♭', 'f', 'c', 'g', 'd'];
  const SIGNS = ['0', '1♯', '2♯', '3♯', '4♯', '5♯', '6♯/6♭', '5♭', '4♭', '3♭', '2♭', '1♭'];
  // мітки на позиціях −1, 0, +1, +2 відносно мажорної (паралельної) тоніки
  const DEGREES = { major: ['IV · ii', 'I · vi', 'V · iii', 'vii°'], minor: ['VI · iv', 'III · i', 'VII · v', 'ii°'] };

  // [назва, ступені] — імена акордів дає сторінка через chord(позначення)
  const PROGRESSIONS = {
    major: [
      ['Поп', 'I V vi IV'], ['Поп із мінору', 'vi IV I V'], ['50-ті', 'I vi IV V'], ['Рок-н-рол', 'I IV V'],
      ['Джаз', 'ii7 V7 Imaj7'], ['Тернераунд', 'Imaj7 vi7 ii7 V7'], ['Канон', 'I V vi iii IV I IV V'],
      ['Королівська', 'IVmaj7 V7 iii7 vi7'], ['Висхідна', 'I ii iii IV'], ['Мінорна субдомінанта', 'I IV iv I'],
      ['Рок ♭VII', 'I ♭VII IV I'], ['Епічна', 'I ♭VI ♭VII I'], ['Через V7/vi', 'I V7/vi vi IV'],
      ['Через V7/V', 'I V7/V V7 I'], ['Прохідний зменшений', 'I ♯i°7 ii7 V7']
    ],
    minor: [
      ['Натуральна', 'i iv v i'], ['Гармонічна', 'i iv V7 i'], ['Епічна', 'i VI III VII'], ['Рок', 'i VII VI VII'],
      ['Андалузька', 'i VII VI V'], ['Балада', 'i VI VII i'], ['Джаз', 'iiø7 V7 i7'], ['По колу', 'i iv VII III VI ii° V i'],
      ['Дорійська', 'i IV i IV'], ['Фригійська', 'i ♭II i']
    ]
  };

  // [назва, ступені, характер]
  const CADENCES = {
    major: [
      ['Автентична', 'V7 I', 'впевнена крапка'], ['Повна', 'IV V I', 'класичний фінал'],
      ['Плагальна', 'IV I', 'м’яке «амінь»'], ['Мінорна плагальна', 'iv I', 'ностальгія'],
      ['Половинна', 'I ii V', 'кома: чекає продовження'], ['Перервана', 'V7 vi', 'несподіваний поворот'],
      ['Джазова', 'ii7 V7 Imaj7', 'плавна й тепла'], ['Із затримкою', 'V7sus4 V7 I', 'напруга, потім спокій'],
      ['Міксолідійська', '♭VII I', 'рок-фінал'], ['Героїчна', '♭VI ♭VII I', 'переможний підйом']
    ],
    minor: [
      ['Автентична', 'V7 i', 'драматична крапка'], ['Повна', 'iv V i', 'класичний фінал'],
      ['Плагальна', 'iv i', 'тихе завершення'], ['Пікардійська', 'iv V I', 'світло в кінці: мажорна тоніка'],
      ['Половинна', 'i iv V', 'кома: чекає продовження'], ['Перервана', 'V7 VI', 'несподіваний поворот'],
      ['Джазова', 'iiø7 V7 i7', 'темна й плавна'], ['Еолійська', 'VI VII i', 'епічний підйом'],
      ['Неаполітанська', '♭II V7 i', 'іспанський колорит'], ['Модальна', 'v i', 'стримана, фолкова']
    ]
  };
  const pills = (steps, chord) => `<ol>${steps.split(' ').map(s => `<li><b>${chord(s)}</b><small>${s}</small></li>`).join('')}</ol>`;

  const el = (tag, attrs, parent) => {
    const e = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    parent.append(e);
    return e;
  };
  const point = (deg, r) => {
    const a = (deg - 90) * Math.PI / 180;
    return [+(Math.cos(a) * r).toFixed(2), +(Math.sin(a) * r).toFixed(2)];
  };
  // слот із проміжком і округлими кутами: обводка кожного видна повністю
  const sector = (deg, inner, outer, gap = 4, c = 7) => {
    const i = inner + gap / 2, o = outer - gap / 2;
    const ang = (len, r) => len / r * 180 / Math.PI;
    const o0 = deg - 15 + ang(gap / 2, o), o1 = deg + 15 - ang(gap / 2, o);
    const i0 = deg - 15 + ang(gap / 2, i), i1 = deg + 15 - ang(gap / 2, i);
    return `M${point(o0 + ang(c, o), o)}A${o} ${o} 0 0 1 ${point(o1 - ang(c, o), o)}Q${point(o1, o)} ${point(o1, o - c)}` +
      `L${point(i1, i + c)}Q${point(i1, i)} ${point(i1 - ang(c, i), i)}A${i} ${i} 0 0 0 ${point(i0 + ang(c, i), i)}` +
      `Q${point(i0, i)} ${point(i0, i + c)}L${point(o0, o - c)}Q${point(o0, o)} ${point(o0 + ang(c, o), o)}Z`;
  };
  const text = (deg, r, cls, content, parent) => {
    const [x, y] = point(deg, r);
    const t = el('text', { x, y, class: cls }, parent);
    t.textContent = content;
    return t;
  };
  const press = (node, fn) => {
    node.addEventListener('click', fn);
    node.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fn(); }
    });
  };

  // onPick(mode, pitchClass)
  function mount(root, onPick) {
    root.innerHTML = `
      <svg viewBox="-204 -204 408 408" role="group" aria-label="Кварто-квінтове коло"></svg>
      <div class="scale-card">
        <div class="scale-head">
          <h2 aria-live="polite"></h2>
          <div class="lad-switch" role="group" aria-label="Лад">
            <button type="button" data-mode="major">Major</button>
            <button type="button" data-mode="minor">Minor</button>
          </div>
        </div>
        <ol class="scale" aria-label="Інтервали гами: 2 — тон, 1 — півтон"></ol>
      </div>
      <div class="prog-card">
        <h2><button type="button" class="fold" aria-expanded="true">Послідовності акордів</button></h2>
        <ul class="progs"></ul>
      </div>
      <div class="prog-card cad-card">
        <h2>Каденції</h2>
        <ul class="progs cads"></ul>
      </div>`;
    const fold = root.querySelector('.fold');
    const setFold = folded => {
      fold.setAttribute('aria-expanded', !folded);
      fold.closest('.prog-card').classList.toggle('is-folded', folded);
    };
    try { setFold(localStorage.getItem('gr-progs-folded') === '1'); } catch (e) {}
    fold.onclick = () => {
      const folded = fold.getAttribute('aria-expanded') === 'true';
      setFold(folded);
      try { localStorage.setItem('gr-progs-folded', folded ? '1' : '0'); } catch (e) {}
    };
    const svg = root.querySelector('svg');
    el('circle', { r: 175, class: 'track' }, svg);
    const wheel = el('g', {}, svg);
    let state;

    const items = MAJOR.flatMap((_, i) => {
      const deg = i * 30;
      el('path', { d: sector(deg, 46, 76), class: 'acc' }, wheel);
      text(deg, 61, 'acc-label', SIGNS[i], wheel);
      // окреме кільце слотів під римські цифри
      el('path', { d: sector(deg, 76, 100), class: 'acc' }, wheel);
      return ['major', 'minor'].map(mode => {
        const major = mode === 'major';
        const pc = (i * 7 + (major ? 0 : 9)) % 12;
        const g = el('g', { role: 'button', tabindex: 0 }, wheel);
        el('path', { d: sector(deg, major ? 136 : 100, major ? 174 : 136) }, g);
        const label = text(deg, major ? 155 : 118, '', '', g);
        press(g, () => onPick(mode, pc));
        return { i, mode, g, label, name: (major ? MAJOR : MINOR)[i] };
      });
    });

    // зовнішні — ступені обраного ладу, внутрішні — паралельного
    const degrees = [190, 88].map(r => ({ r, nodes: [0, 1, 2, 3].map(() => text(0, r, r > 100 ? 'degree' : 'degree inner', '', svg)) }));

    const hub = el('g', { class: 'hub', role: 'button', tabindex: 0 }, svg);
    el('circle', { r: 44 }, hub);
    for (let i = 0; i < 12; i++) {
      const [x1, y1] = point(i * 30, 32), [x2, y2] = point(i * 30, 41);
      el('line', { x1, y1, x2, y2 }, hub);
    }
    const tone = text(0, 0, 'tone', '', hub);
    tone.setAttribute('y', -6);
    const lad = text(0, 0, 'lad', '', hub);
    lad.setAttribute('y', 14);
    const toggle = () => onPick(state.mode === 'major' ? 'minor' : 'major', state.key);
    press(hub, toggle);
    root.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => {
      if (b.dataset.mode !== state.mode) toggle();
    });

    // next: { mode, key, name, notes: 8 нот, semis: 7 півтонів від тоніки, chord(позначення) }
    return function update(next) {
      state = next;
      const { mode, key, name, notes, semis, chord } = next;
      const major = mode === 'major';
      const active = ((major ? key : (key + 3) % 12) * 7) % 12;
      items.forEach(n => {
        const off = (n.i - active + 12) % 12;
        const near = off === 0 || off === 1 || off === 11;
        const tonic = off === 0 && n.mode === mode;
        const dim = off === 2 && n.mode === 'minor';
        const role = tonic ? 'tonic' : dim ? 'dim-chord' : near ? (n.mode === 'major' ? 'maj' : 'min') : '';
        n.g.setAttribute('class', `btn ${n.mode} ${role}`);
        n.g.setAttribute('aria-pressed', tonic);
        n.g.setAttribute('aria-label', `${n.name} ${n.mode === 'major' ? 'мажор' : 'мінор'}`);
        n.label.textContent = n.name + (dim ? '°' : '');
      });
      degrees.forEach(({ r, nodes }, ring) => nodes.forEach((d, i) => {
        const a = (active + i + 11) % 12 * 30;
        const [x, y] = point(a, r);
        d.setAttribute('x', x);
        d.setAttribute('y', y);
        // лежить уздовж дуги слота; знизу перевертаємо, щоб читалося
        d.setAttribute('transform', `rotate(${a > 90 && a < 270 ? a + 180 : a} ${x} ${y})`);
        d.textContent = DEGREES[ring ? (major ? 'minor' : 'major') : mode][i];
      }));

      tone.textContent = name;
      lad.textContent = major ? 'Major' : 'Minor';
      hub.setAttribute('aria-label', `Перемкнути на ${name} ${major ? 'мінор' : 'мажор'}`);
      root.querySelector('h2').textContent = `${name} ${major ? 'Major' : 'Minor'}`;
      root.querySelectorAll('[data-mode]').forEach(b => b.setAttribute('aria-pressed', b.dataset.mode === mode));

      root.querySelector('.progs').innerHTML = PROGRESSIONS[mode].map(([title, steps]) =>
        `<li><h3>${title}</h3>${pills(steps, chord)}</li>`
      ).join('');
      root.querySelector('.cads').innerHTML = CADENCES[mode].map(([title, steps, feel]) =>
        `<li><h3>${title} · ${feel}</h3>${pills(steps, chord)}</li>`
      ).join('');

      const full = [...semis, 12];
      // --at: позиція в півтонах, --step: відстань до наступної ноти
      root.querySelector('.scale').innerHTML = notes.map((note, i) => {
        const step = i < 7 ? full[i + 1] - full[i] : 0;
        return `<li style="--at:${full[i] ?? 12};--step:${step}"><b>${note}</b><small>${i + 1}</small>${step ? `<i>${step}</i>` : ''}</li>`;
      }).join('');
    };
  }

  return { mount };
})();
