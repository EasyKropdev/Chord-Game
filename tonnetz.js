// Tonnetz: вправо — квінта, вгору-вправо — велика терція, вниз-вправо — мала терція.
const Tonnetz = (() => {
  const NAMES = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
  const FIFTHS = [0, 7, 2, -3, 4, -1, 6, 1, -4, 3, -2, 5]; // позиція назви в квінтовому ряду
  const S = 64, ROW = S * Math.sqrt(3) / 2;
  const MIN_Z = 0.6, MAX_Z = 2.2;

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
    root.innerHTML = '<div class="tz-bar" role="group" aria-label="Тип акорду"></div><svg class="tz-grid"></svg><div class="tz-zoom" role="group" aria-label="Масштаб"><button type="button" aria-label="Збільшити">+</button><button type="button" aria-label="Зменшити">−</button></div>';
    const bar = root.firstChild, svg = root.children[1], [zoomIn, zoomOut] = root.lastChild.children;
    const pointers = new Map();
    let z = 1, pinch = null;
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
      svg.setAttribute('viewBox', `${px - w / z / 2} ${py - h / z / 2} ${w / z} ${h / z}`);
    };
    const pan = (x, y) => {
      const w = svg.clientWidth, h = svg.clientHeight;
      px = Math.max(-w / 2, Math.min(w / 2, x));
      py = Math.max(-h / 2, Math.min(h / 2, y));
      view();
    };
    // точка під курсором (або між пальцями) лишається на місці
    const zoomAt = (next, cx, cy) => {
      const box = svg.getBoundingClientRect();
      const dx = cx === undefined ? 0 : cx - box.left - box.width / 2;
      const dy = cy === undefined ? 0 : cy - box.top - box.height / 2;
      const x = px + dx / z, y = py + dy / z;
      z = Math.max(MIN_Z, Math.min(MAX_Z, next));
      pan(x - dx / z, y - dy / z);
    };
    // плавний зум: z щокадру наближається до цілі
    let target = 1, raf = 0, last = 0, focus = [];
    const stop = () => { cancelAnimationFrame(raf); raf = 0; };
    const tick = now => {
      const k = 1 - Math.exp(-Math.max(0, now - last) / 70);
      last = now;
      let next = z * (target / z) ** k;
      if (Math.abs(target / next - 1) < 0.002) next = target;
      zoomAt(next, ...focus);
      raf = next === target ? 0 : requestAnimationFrame(tick);
    };
    const zoomBy = (factor, cx, cy) => {
      target = Math.max(MIN_Z, Math.min(MAX_Z, (raf ? target : z) * factor));
      focus = [cx, cy];
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) { stop(); zoomAt(target, cx, cy); }
      else if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); }
    };

    function draw() {
      const w = svg.clientWidth, h = svg.clientHeight;
      if (!w) return;
      const [, suffix, shape] = CHORDS[type];
      const rootPc = mod(7 * anchor[0] + 4 * anchor[1]);
      const cells = shape.map(([q, r]) => [anchor[0] + q, anchor[1] + r]);
      const notes = shape.map(([q, r]) => ({ semi: mod(7 * q + 4 * r), name: spell(FIFTHS[rootPc] + q + 4 * r) }));
      const pcs = notes.map(n => mod(rootPc + n.semi));

      if (size !== `${w}x${h}`) { size = `${w}x${h}`; build(w * (1 + 1 / MIN_Z) / 2, h * (1 + 1 / MIN_Z) / 2); }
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
    // два пальці — масштаб
    const gesture = () => {
      const [a, b] = [...pointers.values()];
      return { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    };
    svg.onpointerdown = e => {
      stop();
      svg.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.size === 1) start = { x: e.clientX, y: e.clientY, px, py, node: e.target.closest('.tz-node'), moved: false };
      else { start = null; if (pointers.size === 2) pinch = gesture(); }
    };
    svg.onpointermove = e => {
      if (!pointers.has(e.pointerId)) return;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pinch) {
        const g = gesture();
        pan(px - (g.x - pinch.x) / z, py - (g.y - pinch.y) / z);
        zoomAt(z * g.d / pinch.d, g.x, g.y);
        pinch = g;
        return;
      }
      if (!start) return;
      const dx = e.clientX - start.x, dy = e.clientY - start.y;
      start.moved = start.moved || Math.hypot(dx, dy) > 8;
      if (start.moved) pan(start.px - dx / z, start.py - dy / z);
    };
    const release = e => {
      pointers.delete(e.pointerId);
      pinch = pointers.size > 1 ? gesture() : null;
      // палець, що лишився після щипка, далі тягне сітку
      const [rest] = pointers.values();
      start = pointers.size === 1 ? { ...rest, px, py, node: null, moved: true } : null;
    };
    svg.onpointerup = e => {
      if (start && !start.moved && start.node) {
        anchor = [+start.node.dataset.q, +start.node.dataset.r];
        draw();
        sound();
      }
      release(e);
    };
    svg.onpointercancel = release;
    // коліщатко миші та щипок на тачпаді
    svg.addEventListener('wheel', e => {
      e.preventDefault();
      const step = e.deltaY * (e.deltaMode === 1 ? 16 : 1) * (e.ctrlKey ? 0.01 : 0.0015);
      zoomBy(Math.exp(-step), e.clientX, e.clientY);
    }, { passive: false });
    zoomIn.onclick = () => zoomBy(1.25);
    zoomOut.onclick = () => zoomBy(1 / 1.25);
    // клавіші + та − на клавіатурі (Ctrl/⌘ лишаються браузеру)
    addEventListener('keydown', e => {
      if (!svg.clientWidth || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === '+' || e.key === '=') zoomBy(1.25);
      else if (e.key === '-' || e.key === '_') zoomBy(1 / 1.25);
    });
    addEventListener('resize', draw);

    return draw;
  }

  return { mount };
})();
