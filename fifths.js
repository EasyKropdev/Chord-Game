// Кварто-квінтове коло + шкала інтервалів. Стан тримає сторінка, тут лише рендер.
const Fifths = (() => {
  const MAJOR = ['C', 'G', 'D', 'A', 'E', 'B', 'G♭', 'D♭', 'A♭', 'E♭', 'B♭', 'F'];
  const MINOR = ['a', 'e', 'b', 'f♯', 'c♯', 'g♯', 'e♭', 'b♭', 'f', 'c', 'g', 'd'];
  const SIGNS = ['0', '1♯', '2♯', '3♯', '4♯', '5♯', '6♯/6♭', '5♭', '4♭', '3♭', '2♭', '1♭'];
  // мітки на позиціях −1, 0, +1, +2 відносно мажорної (паралельної) тоніки
  const DEGREES = { major: ['IV · ii', 'I · vi', 'V · iii', 'vii°'], minor: ['VI · iv', 'III · i', 'VII · v', 'ii°'] };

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
  const sector = (deg, inner, outer) =>
    `M${point(deg - 15, outer)}A${outer} ${outer} 0 0 1 ${point(deg + 15, outer)}L${point(deg + 15, inner)}A${inner} ${inner} 0 0 0 ${point(deg - 15, inner)}Z`;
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
      <svg viewBox="-206 -206 412 412" role="group" aria-label="Кварто-квінтове коло"></svg>
      <div class="scale-card">
        <div class="scale-head">
          <h2 aria-live="polite"></h2>
          <div class="lad-switch" role="group" aria-label="Лад">
            <button type="button" data-mode="major">Major</button>
            <button type="button" data-mode="minor">Minor</button>
          </div>
        </div>
        <ol class="scale" aria-label="Інтервали гами: 2 — тон, 1 — півтон"></ol>
      </div>`;
    const svg = root.querySelector('svg');
    el('circle', { r: 171, class: 'track' }, svg);
    const wheel = el('g', {}, svg);
    let state;

    const items = MAJOR.flatMap((_, i) => {
      const deg = i * 30;
      el('path', { d: sector(deg, 48, 88), class: 'acc' }, wheel);
      text(deg, 62, 'acc-label', SIGNS[i], wheel);
      return ['major', 'minor'].map(mode => {
        const major = mode === 'major';
        const pc = (i * 7 + (major ? 0 : 9)) % 12;
        const g = el('g', { role: 'button', tabindex: 0 }, wheel);
        el('path', { d: sector(deg, major ? 130 : 88, major ? 170 : 130) }, g);
        const label = text(deg, major ? 150 : 109, '', '', g);
        press(g, () => onPick(mode, pc));
        return { i, mode, g, label, name: (major ? MAJOR : MINOR)[i] };
      });
    });

    // зовнішні — ступені обраного ладу, внутрішні — паралельного
    const degrees = [190, 78].map(r => ({ r, nodes: [0, 1, 2, 3].map(() => text(0, r, r > 100 ? 'degree' : 'degree inner', '', svg)) }));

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

    // next: { mode, key, name, notes: 8 нот, semis: 7 півтонів від тоніки }
    return function update(next) {
      state = next;
      const { mode, key, name, notes, semis } = next;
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
        const [x, y] = point((active + i - 1) * 30, r);
        d.setAttribute('x', x);
        d.setAttribute('y', y);
        d.textContent = DEGREES[ring ? (major ? 'minor' : 'major') : mode][i];
      }));

      tone.textContent = name;
      lad.textContent = major ? 'Major' : 'Minor';
      hub.setAttribute('aria-label', `Перемкнути на ${name} ${major ? 'мінор' : 'мажор'}`);
      root.querySelector('h2').textContent = `${name} ${major ? 'Major' : 'Minor'}`;
      root.querySelectorAll('[data-mode]').forEach(b => b.setAttribute('aria-pressed', b.dataset.mode === mode));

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
