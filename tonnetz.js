// Tonnetz: вправо — квінта, вгору-вправо — велика терція, вниз-вправо — мала терція.
const Tonnetz = (() => {
  const NAMES = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
  const FIFTHS = [0, 7, 2, -3, 4, -1, 6, 1, -4, 3, -2, 5]; // позиція назви в квінтовому ряду
  const S = 64, ROW = S * Math.sqrt(3) / 2;

  // cells: [q, r] відносно тоніки; півтони = 7q + 4r
  const CHORDS = [
    ['maj', '', [[0, 0], [0, 1], [1, 0]]],
    ['m', 'm', [[0, 0], [1, -1], [1, 0]]],
    ['dim', 'dim', [[0, 0], [1, -1], [2, -2]]],
    ['aug', 'aug', [[0, 0], [0, 1], [0, 2]]],
    ['sus2', 'sus2', [[0, 0], [2, 0], [1, 0]]],
    ['sus4', 'sus4', [[0, 0], [-1, 0], [1, 0]]],
    ['7', '7', [[0, 0], [0, 1], [1, 0], [2, -1]]],
    ['maj7', 'maj7', [[0, 0], [0, 1], [1, 0], [1, 1]]],
    ['m7', 'm7', [[0, 0], [1, -1], [1, 0], [2, -1]]],
    ['m7♭5', 'm7♭5', [[0, 0], [1, -1], [2, -2], [2, -1]]],
    ['dim7', 'dim7', [[0, 0], [1, -1], [2, -2], [3, -3]]]
  ];

  const mod = n => ((n % 12) + 12) % 12;
  const spell = f => {
    const acc = Math.floor((f + 1) / 7);
    return 'FCGDAEB'[((f + 1) % 7 + 7) % 7] + (acc > 0 ? '♯' : '♭').repeat(Math.abs(acc));
  };
  const near = (a, b) => {
    const q = a[0] - b[0], r = a[1] - b[1];
    return Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r)) === 1;
  };
  const xy = ([q, r]) => [(q + r / 2) * S, -r * ROW];

  function mount(root, info, play) {
    root.innerHTML = '<div class="tz-bar" role="group" aria-label="Тип акорду"></div><svg class="tz-grid"></svg>';
    const bar = root.firstChild, svg = root.lastChild;
    let type = 0, anchor = [0, 0], px = 0, py = 0, start = null;
    let size = '', nodes = [], layer, hl;

    function el(tag, attrs, parent = svg) {
      const e = document.createElementNS('http://www.w3.org/2000/svg', tag);
      for (const k in attrs) e.setAttribute(k, attrs[k]);
      parent.append(e);
      return e;
    }
    const line = (a, b, cls, parent) => {
      const [x1, y1] = xy(a), [x2, y2] = xy(b);
      el('line', { x1, y1, x2, y2, class: cls }, parent);
    };

    // сітка будується лише при зміні розміру, далі міняються класи — тому переходи плавні
    function build(w, h) {
      svg.replaceChildren();
      const grid = [], R = Math.ceil(h / ROW);
      for (let r = -R; r <= R; r++)
        for (let q = Math.floor(-w / S - r / 2); q <= Math.ceil(w / S - r / 2); q++) grid.push([q, r]);
      const edges = el('g', {});
      grid.forEach(([q, r]) => [[1, 0], [0, 1], [1, -1]].forEach(([dq, dr]) => line([q, r], [q + dq, r + dr], 'tz-edge', edges)));
      layer = el('g', {});
      hl = null;
      nodes = grid.map(cell => {
        const [x, y] = xy(cell);
        const g = el('g', { class: 'tz-node', transform: `translate(${x} ${y})`, 'data-q': cell[0], 'data-r': cell[1] });
        el('circle', { r: 19 }, g);
        return { cell, g, text: el('text', { dy: '.35em' }, g) };
      });
    }
    const view = () => {
      const w = svg.clientWidth, h = svg.clientHeight;
      svg.setAttribute('viewBox', `${px - w / 2} ${py - h / 2} ${w} ${h}`);
    };

    function draw() {
      const w = svg.clientWidth, h = svg.clientHeight;
      if (!w) return;
      const [, suffix, shape] = CHORDS[type];
      const rootPc = mod(7 * anchor[0] + 4 * anchor[1]);
      const cells = shape.map(([q, r]) => [anchor[0] + q, anchor[1] + r]);
      const notes = shape.map(([q, r]) => ({ semi: mod(7 * q + 4 * r), name: spell(FIFTHS[rootPc] + q + 4 * r) }));
      const pcs = notes.map(n => mod(rootPc + n.semi));

      if (size !== `${w}x${h}`) { size = `${w}x${h}`; build(w, h); }
      view();

      // стара підсвітка згасає, нова проявляється
      const old = hl;
      if (old) {
        old.classList.add('out');
        setTimeout(() => old.remove(), 450);
      }
      hl = el('g', { class: 'tz-hl' }, layer);

      cells.forEach((a, i) => cells.forEach((b, j) => cells.forEach((c, k) => {
        if (i < j && j < k && near(a, b) && near(b, c) && near(a, c))
          el('polygon', { points: [a, b, c].map(xy).join(' '), class: 'tz-face' }, hl);
      })));
      cells.forEach((a, i) => cells.forEach((b, j) => { if (i < j && near(a, b)) line(a, b, 'tz-edge on', hl); }));

      nodes.forEach(({ cell, g, text }) => {
        const pc = mod(7 * cell[0] + 4 * cell[1]);
        const i = cells.findIndex(c => c[0] === cell[0] && c[1] === cell[1]);
        const cls = i >= 0 ? (i === 0 ? ' on root' : ' on') : pcs.includes(pc) ? ' same' : '';
        g.setAttribute('class', 'tz-node' + cls);
        text.textContent = i >= 0 ? notes[i].name : NAMES[pc];
      });

      info.innerHTML = `<b>${notes[0].name}${suffix}</b> · ${[...notes].sort((a, b) => a.semi - b.semi).map(n => n.name).join(' – ')}<br>Торкнися ноти, щоб змінити тоніку.`;
    }

    const sound = () => {
      const pc = mod(7 * anchor[0] + 4 * anchor[1]);
      play(CHORDS[type][2].map(([q, r]) => mod(7 * q + 4 * r)).sort((a, b) => a - b).map(v => 220 * 2 ** ((pc - 9 + v) / 12)));
    };

    CHORDS.forEach(([title], i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = title;
      b.setAttribute('aria-pressed', i === type);
      b.onclick = () => {
        type = i;
        [...bar.children].forEach((c, j) => c.setAttribute('aria-pressed', j === i));
        draw();
        sound();
      };
      bar.append(b);
    });

    // тягни сітку, щоб рухатись; короткий дотик вибирає тоніку
    svg.onpointerdown = e => {
      start = { x: e.clientX, y: e.clientY, px, py, node: e.target.closest('.tz-node'), moved: false };
      svg.setPointerCapture(e.pointerId);
    };
    svg.onpointermove = e => {
      if (!start) return;
      const dx = e.clientX - start.x, dy = e.clientY - start.y;
      start.moved = start.moved || Math.hypot(dx, dy) > 8;
      if (!start.moved) return;
      px = Math.max(-svg.clientWidth / 2, Math.min(svg.clientWidth / 2, start.px - dx));
      py = Math.max(-svg.clientHeight / 2, Math.min(svg.clientHeight / 2, start.py - dy));
      view();
    };
    svg.onpointerup = () => {
      if (start && !start.moved && start.node) {
        anchor = [+start.node.dataset.q, +start.node.dataset.r];
        draw();
        sound();
      }
      start = null;
    };
    svg.onpointercancel = () => start = null;
    addEventListener('resize', draw);

    return draw;
  }

  return { mount };
})();
