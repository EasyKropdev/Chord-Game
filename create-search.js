// Меню «Пошук»: постав пальці на грифі — покаже, який це акорд у вибраному строї.
(() => {
  const panel = document.querySelector('[data-panel="search"]');
  const NAMES = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
  const UA = ['до', 'до♯', 'ре', 'мі♭', 'мі', 'фа', 'фа♯', 'соль', 'ля♭', 'ля', 'сі♭', 'сі'];
  const SEMI = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const FRETS = 12;
  let tuning = null; // { name, notes }
  let frets = [-1, -1, -1, -1, -1, -1]; // -1 — струну не грати

  let current = null; // розпізнаний акорд для «Додати» та «Зберегти»

  const midi = note => {
    const [, letter, sign, octave] = note.match(/^([A-G])([♯♭]?)(\d)$/);
    return 12 * (+octave + 1) + SEMI[letter] + (sign === '♯' ? 1 : sign === '♭' ? -1 : 0);
  };

  // назва за будь-яким набором інтервалів від тоніки; cost — наскільки вона незвична
  function describe(have) {
    const left = new Set(have);
    left.delete(0);
    const take = x => left.delete(x);
    const third = take(4) ? 'M' : take(3) ? 'm' : take(5) ? 'sus4' : take(2) ? 'sus2' : '';
    const fifth = take(7) ? 'P' : (third === 'M' || third === 'm') && take(6) ? '♭5' : third === 'M' && take(8) ? '♯5' : '';
    const seventh = take(10) ? '7' : take(11) ? 'maj' : '';
    const dim = third === 'm' && fifth === '♭5' && seventh !== 'maj';
    const dim7 = dim && !seventh && take(9);
    let number = seventh ? '7' : '';
    if (seventh && take(2)) number = take(9) ? '13' : take(5) ? '11' : '9';
    const six = !seventh && !dim && take(9);
    const add9 = !seventh && take(2);
    const altered = [[1, '♭9'], [2, '9'], [3, '♯9'], [5, '11'], [6, '♯11'], [8, '♭13'], [9, '13'], [11, 'maj7']]
      .filter(([x]) => take(x)).map(([, n]) => n);

    const power = !third && fifth && !seventh && !six && !add9 && !altered.length;
    let suffix;
    if (dim && !seventh) suffix = dim7 ? 'dim7' : 'dim';
    else {
      const aug = fifth === '♯5' && !seventh;
      suffix = (third === 'm' ? 'm' : aug ? 'aug' : '')
        + (seventh === 'maj' ? (third === 'm' ? `(maj${number})` : 'maj' + number) : number)
        + (six ? (add9 ? '6/9' : '6') : '')
        + (third.startsWith('sus') ? third : '')
        + (fifth === '♭5' ? '♭5' : fifth === '♯5' && !aug ? '♯5' : '')
        + (add9 && !six ? (third === 'm' ? '(add9)' : 'add9') : '');
    }
    if (power) suffix = '5';
    if (altered.length) suffix += `(${altered.join(',')})`;

    const no5 = !fifth && have.length > 1;
    const no3 = !third && !power;
    if (no3) suffix += '(no3)';
    if (no5) suffix += '(no5)';

    const cost = (no5 ? 2 : 0) + (no3 ? 7 : 0) + (third.startsWith('sus') ? 2 : 0) + (dim ? 2 : 0)
      + (fifth === '♯5' ? 3 : fifth === '♭5' && !dim ? 5 : 0) + altered.length * 4
      + (seventh ? 1 : 0) + (number > 7 ? 1 : 0) + (six ? 1 : 0) + (add9 ? 2 : 0);

    const kind = power ? 'квінтакорд'
      : dim ? (seventh ? 'напівзменшений' : dim7 ? 'зменшений септакорд' : 'зменшений')
      : fifth === '♯5' ? 'збільшений'
      : third === 'M' ? 'мажор' : third === 'm' ? 'мінор' : third || 'без терції';
    const extra = [
      !dim && (seventh === 'maj' ? `з великою септимою${number > 7 ? ` (${number})` : ''}` : number === '7' ? 'септакорд' : number ? `${number}-акорд` : ''),
      six && (add9 ? '6/9' : 'з секстою'),
      add9 && !six && 'з доданою ноною',
      no5 && 'без квінти'
    ].filter(Boolean);
    return { suffix, cost, title: [kind, ...extra].join(', ') };
  }

  // усі назви для набору звуків, найімовірніша — перша
  function identify(sound) {
    const pcs = [...new Set(sound.map(m => m % 12))];
    const bass = Math.min(...sound) % 12;
    const found = new Map();
    const add = (root, notes, slash) => {
      const { suffix, cost, title } = describe(notes.map(p => (p - root + 12) % 12));
      const chord = NAMES[root] + suffix + (root === bass ? '' : '/' + NAMES[bass]);
      const score = cost + slash;
      if (found.has(chord) && found.get(chord).score <= score) return;
      found.set(chord, { chord, score, title: `${UA[root]} ${title}${root === bass ? '' : `, бас ${UA[bass]}`}` });
    };
    pcs.forEach(root => add(root, pcs, root === bass ? 0 : 3));
    // бас поза акордом: решта нот + окрема басова
    const upper = pcs.filter(p => p !== bass);
    if (upper.length > 2) upper.forEach(root => add(root, upper, 7));
    return [...found.values()].sort((a, b) => a.score - b.score);
  }

  function update() {
    const open = tuning.notes.map(midi);
    const sound = frets.map((f, s) => f < 0 ? null : open[s] + f).filter(m => m !== null);
    const notes = [...new Set([...sound].sort((a, b) => a - b).map(m => NAMES[m % 12]))];
    const [best, ...other] = notes.length > 1 ? identify(sound) : [];

    panel.querySelector('.search-result').innerHTML =
      !sound.length ? '<h2>–</h2><p>Торкнися ладів на грифі</p>'
      : notes.length < 2 ? `<h2>${notes[0]}</h2><p>Одна нота. Додай ще хоча б одну.</p>`
      : `<h2>${best.chord}</h2><p>${best.title}</p><p>Нот у звучанні: ${notes.length} · ${notes.join(' · ')}</p>${variants(best, other)}`;

    current = best ? { chord: best.chord, title: best.title, frets: [...frets], notes } : null;
    const added = current && grChords.list().includes(chordId());
    const add = panel.querySelector('.search-add');
    add.disabled = !current || added;
    add.textContent = added ? '✓ Додано' : 'Додати';
    panel.querySelector('.search-save').disabled = !current;

    function variants(first, rest) {
      const list = rest.filter(c => c.score <= first.score + 9).slice(0, 6);
      return list.length ? `<ul class="search-other" aria-label="Інші назви">${list.map(c => `<li title="${c.title}">${c.chord}</li>`).join('')}</ul>` : '';
    }

    panel.querySelectorAll('[data-s]').forEach(b => {
      const s = +b.dataset.s, f = +b.dataset.f, on = frets[s] === f;
      const note = NAMES[(open[s] + f) % 12];
      if (f) {
        b.textContent = on ? note : '';
        b.setAttribute('aria-pressed', on);
      } else {
        b.textContent = frets[s] < 0 ? '×' : frets[s] === 0 ? note : '○';
        b.setAttribute('aria-pressed', on);
      }
      b.setAttribute('aria-label', `Струна ${6 - s}, ${f ? f + ' лад' : 'відкрита або не грати'}, ${note}`);
    });
  }

  // формат, який читає create-chords.js
  const chordId = () => `${current.chord}@=${current.frets.map(f => f < 0 ? 'x' : f).join('.')}|${tuning.notes.join(' ')}|${current.title}`;

  // картинка аплікатури: струни вертикально, найтовща зліва
  function picture() {
    const held = current.frets.filter(f => f > 0);
    const base = Math.max(0, ...held) <= 4 ? 1 : Math.min(...held);
    const rows = Math.max(4, Math.max(0, ...held) - base + 1);
    const canvas = document.createElement('canvas');
    canvas.width = 800;
    canvas.height = 400 + rows * 120;
    const c = canvas.getContext('2d');
    const x = s => 150 + s * 100, y = f => 300 + (f - base + .5) * 120;
    const end = 300 + rows * 120;
    const text = (value, px, py, size, color = '#141518', weight = 700, font = 'system-ui, sans-serif') => {
      c.fillStyle = color;
      c.font = `${weight} ${size}px ${font}`;
      c.fillText(value, px, py, 740);
    };
    const box = (px, py, w, h, color) => { c.fillStyle = color; c.fillRect(px, py, w, h); };
    const circle = (px, py, r) => { c.beginPath(); c.arc(px, py, r, 0, Math.PI * 2); };

    box(0, 0, canvas.width, canvas.height, '#ffffff');
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    text(current.chord, 400, 85, 96, '#141518', 700, 'Georgia, serif');
    text(current.title, 400, 165, 30, '#5e626d', 500);
    text(`${current.notes.join(' · ')}  |  стрій «${tuning.name}»`, 400, 210, 26, '#8b909c', 500);

    for (let f = 0; f <= rows; f++) box(150, 300 + f * 120 - 1, 500, 2, '#c9ccd6');
    if (base === 1) box(148, 294, 504, 12, '#141518');
    else text(String(base), 90, y(base), 36, '#5e626d');

    current.frets.forEach((f, s) => {
      box(x(s) - 1.5, 300, 3, end - 300, '#8b909c');
      text(tuning.notes[s].replace(/\d/, ''), x(s), end + 50, 34, '#5e626d');
      if (f < 0) text('×', x(s), 262, 52, '#141518', 500);
      else if (!f) {
        circle(x(s), 262, 15);
        c.strokeStyle = '#141518';
        c.lineWidth = 5;
        c.stroke();
      } else {
        circle(x(s), y(f), 38);
        c.fillStyle = '#1a1b1f';
        c.fill();
        text(NAMES[(midi(tuning.notes[s]) + f) % 12], x(s), y(f) + 2, 32, '#ffffff');
      }
    });
    return canvas;
  }

  function download() {
    const url = picture().toDataURL('image/png');
    const name = `akord-${current.chord.replace(/♯/g, 'sharp').replace(/♭/g, 'b').replace(/[^\w-]+/g, '_')}.png`;
    const link = () => {
      const a = document.createElement('a');
      a.href = url;
      a.download = name;
      document.body.append(a);
      a.click();
      a.remove();
    };
    // на телефоні — меню «Поділитися» (там є «Зберегти зображення»), бо PWA на iOS не завантажує напряму
    const bytes = Uint8Array.from(atob(url.split(',')[1]), ch => ch.charCodeAt(0));
    const file = new File([bytes], name, { type: 'image/png' });
    if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
      navigator.share({ files: [file] }).catch(e => { if (e.name !== 'AbortError') link(); });
    } else link();
  }

  function render() {
    if (!tuning) {
      panel.innerHTML = '<div class="chords-empty"><h1>Спочатку обери стрій</h1><p>Назва акорду залежить від того, як налаштована гітара.</p><button type="button" data-go-tunings>Обрати стрій</button></div>';
      return;
    }
    const row = f => `<div class="fret-row"><span>${f || ''}</span>${tuning.notes.map((n, s) => `<button type="button" data-s="${s}" data-f="${f}"></button>`).join('')}</div>`;
    panel.innerHTML = `
      <section class="hero">
        <p class="eyebrow">Майстерня</p>
        <h1>Пошук</h1>
        <p>Постав пальці на грифі. Стрій «${tuning.name}», <span class="on-narrow">струни зліва направо — від найтовщої. Верхній ряд</span><span class="on-wide">найтовща струна внизу. Лівий стовпець</span>: × — не грати, нота — відкрита струна.</p>
      </section>
      <div class="search-result" aria-live="polite"></div>
      <div class="fretboard">
        ${row(0)}
        ${Array.from({ length: FRETS }, (_, i) => row(i + 1)).join('')}
      </div>
      <div class="search-actions">
        <button type="button" class="search-clear">Очистити</button>
        <button type="button" class="search-add">Додати</button>
        <button type="button" class="search-save">Зберегти</button>
      </div>`;
    update();
  }

  panel.addEventListener('click', e => {
    const button = e.target.closest('button');
    if (!button) return;
    if (button.hasAttribute('data-go-tunings')) return document.querySelector('#options [data-view="tunings"]').click();
    if (button.classList.contains('search-save')) return download();
    if (button.classList.contains('search-add')) {
      grChords.add(chordId());
      return update();
    }
    if (button.classList.contains('search-clear')) frets = frets.map(() => -1);
    else {
      const s = +button.dataset.s, f = +button.dataset.f;
      // повторний дотик прибирає палець
      frets[s] = frets[s] === f ? -1 : f;
    }
    update();
  });

  addEventListener('gr-tuning', e => { tuning = e.detail; render(); });
  // акорд могли прибрати в Майстерні — оновлюємо кнопку «Додати»
  addEventListener('gr-view', () => { if (tuning) update(); });
  render();
})();
