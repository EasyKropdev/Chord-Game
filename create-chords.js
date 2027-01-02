// Меню «Акорди»: аплікатури під вибраний стрій.
(() => {
  const panel = document.querySelector('[data-panel="chords"]');
  const LETTERS = 'CDEFGAB';
  const SEMI = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const UA = { C: 'до', D: 'ре', E: 'мі', F: 'фа', G: 'соль', A: 'ля', B: 'сі' };
  const ROOTS = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
  // deg — на скільки літер кожна нота віддалена від тоніки
  const TYPES = [
    { label: 'Мажорні', name: 'мажор', suffix: '', steps: [0, 4, 7], deg: [0, 2, 4] },
    { label: 'Мінорні', name: 'мінор', suffix: 'm', steps: [0, 3, 7], deg: [0, 2, 4] },
    { label: '7', name: 'септакорд', suffix: '7', steps: [0, 4, 7, 10], deg: [0, 2, 4, 6] },
    { label: 'm7', name: 'мінорний септакорд', suffix: 'm7', steps: [0, 3, 7, 10], deg: [0, 2, 4, 6] },
    { label: 'maj7', name: 'великий септакорд', suffix: 'maj7', steps: [0, 4, 7, 11], deg: [0, 2, 4, 6] },
    { label: 'sus2', name: 'sus2', suffix: 'sus2', steps: [0, 2, 7], deg: [0, 1, 4] },
    { label: 'sus4', name: 'sus4', suffix: 'sus4', steps: [0, 5, 7], deg: [0, 3, 4] },
    { label: '5', name: 'квінтакорд', suffix: '5', steps: [0, 7], deg: [0, 4] }
  ];
  // звичні аплікатури стандартного строю: [лади, пальці]
  const STANDARD = {
    C: ['x32010', '032010'], D: ['xx0232', '000132'], E: ['022100', '023100'], F: ['133211', '134211'],
    G: ['320003', '210003'], A: ['x02220', '001230'], B: ['x24442', '012341'],
    Cm: ['x35543', '013421'], Dm: ['xx0231', '000231'], Em: ['022000', '023000'], Fm: ['133111', '134111'],
    Gm: ['355333', '134111'], Am: ['x02210', '002310'], Bm: ['x24432', '013421'],
    C7: ['x32310', '032410'], D7: ['xx0212', '000213'], E7: ['020100', '020100'], F7: ['131211', '131211'],
    G7: ['320001', '320001'], A7: ['x02020', '001020'], B7: ['x21202', '021304'],
    Am7: ['x02010', '002010'], Dm7: ['xx0211', '000211'], Em7: ['020000', '010000'],
    Cmaj7: ['x32000', '032000'], Dmaj7: ['xx0222', '000111'], Fmaj7: ['xx3210', '003210'],
    Gmaj7: ['320002', '320001'], Amaj7: ['x02120', '002130'],
    Asus2: ['x02200', '001200'], Dsus2: ['xx0230', '000130'],
    Asus4: ['x02230', '001230'], Dsus4: ['xx0233', '000134'], Esus4: ['022200', '012300']
  };

  let tuning = null; // { name, notes }
  let filter = '0'; // індекс у TYPES або 'one'
  let picked = [];
  try { picked = JSON.parse(localStorage.getItem('gr-chords')) || []; } catch (e) {}

  const midi = note => {
    const [, letter, sign, octave] = note.match(/^([A-G])([♯♭]?)(\d)$/);
    return 12 * (+octave + 1) + SEMI[letter] + (sign === '♯' ? 1 : sign === '♭' ? -1 : 0);
  };

  // пальці для набору ладів (-1 — струну не грати); null, якщо рукою не взяти
  function fingering(frets) {
    const held = frets.map((f, s) => [f, s]).filter(([f]) => f > 0);
    const fingers = frets.map(() => 0);
    let rest = held, next = 1;
    if (held.length > 4) {
      const low = Math.min(...held.map(([f]) => f));
      const atLow = held.filter(([f]) => f === low).map(([, s]) => s);
      if (atLow.length < 2 || frets.slice(atLow[0], atLow.at(-1) + 1).some(f => f < low)) return null;
      atLow.forEach(s => fingers[s] = 1);
      rest = held.filter(([f]) => f !== low);
      if (rest.length > 3) return null;
      next = 2;
    }
    [...rest].sort((a, b) => a[0] - b[0] || a[1] - b[1]).forEach(([, s]) => fingers[s] = next++);
    return fingers;
  }

  // перебір позицій у межах чотирьох ладів; бас — завжди тоніка
  function find(open, root, steps) {
    const tones = steps.map(s => (root + s) % 12);
    let best = null;
    for (let base = 1; base <= 9; base++) {
      const choices = open.map(m => [-1, 0, base, base + 1, base + 2, base + 3]
        .filter(f => f < 0 || tones.includes((m + f) % 12)));
      const walk = (frets, bass) => {
        const s = frets.length;
        if (s === 6) {
          if (bass < 0 || !tones.every(t => frets.some((f, i) => f >= 0 && (open[i] + f) % 12 === t))) return;
          const fingers = fingering(frets);
          if (!fingers) return;
          const held = frets.filter(f => f > 0);
          const low = held.length ? Math.min(...held) : 0;
          const span = held.length ? Math.max(...held) - low : 0;
          const barre = fingers.filter(f => f === 1).length > 1;
          const score = low * 3 + span + Math.max(...fingers) + (barre ? 2 : 0)
            + frets.filter(f => f < 0).length * 3 - frets.filter(f => f === 0).length;
          if (!best || score < best.score) best = { frets, fingers, score };
          return;
        }
        for (const f of choices[s]) {
          // глушимо лише нижні струни, не більше двох
          if (f < 0 && (bass >= 0 || s >= 2)) continue;
          if (f >= 0 && bass < 0 && (open[s] + f) % 12 !== root) continue;
          walk([...frets, f], f >= 0 && bass < 0 ? s : bass);
        }
      };
      walk([], -1);
    }
    return best;
  }

  // один палець: решта струн відкриті, затиснуті — сусідні на одному ладу
  function oneFinger(open, root, steps) {
    const tones = steps.map(s => (root + s) % 12);
    let best = null;
    for (let start = 0; start < 4; start++) for (let f = 0; f <= 7; f++)
      for (let i = start; i < 6; i++) for (let j = i; j < 6; j++) {
        if (!f && (i !== start || j !== start)) continue;
        const frets = open.map((m, s) => s < start ? -1 : s >= i && s <= j ? f : 0);
        const sound = frets.map((x, s) => x < 0 ? -1 : (open[s] + x) % 12).filter(p => p >= 0);
        if (!sound.every(p => tones.includes(p)) || !tones.every(t => sound.includes(t))) continue;
        const score = (sound[0] === root ? 0 : 6) + start * 3 + f + (f ? j - i : -2);
        if (!best || score < best.score) best = { frets, fingers: frets.map(x => x > 0 ? 1 : 0), score };
      }
    return best;
  }

  // id: назва акорду, «@1» — варіант на один палець
  function info(id) {
    const [chord, one] = id.split('@');
    // власна аплікатура з «Пошуку»: «назва@=лади|стрій|опис»
    if (one?.startsWith('=')) {
      const [list, open, title] = one.slice(1).split('|');
      const frets = list.split('.').map(f => f === 'x' ? -1 : +f);
      const strings = open.split(' ');
      const sound = frets.map((f, s) => f < 0 ? null : midi(strings[s]) + f).filter(m => m !== null).sort((a, b) => a - b);
      const notes = [...new Set(sound.map(m => ROOTS[m % 12]))];
      return { chord, title, notes, shape: { frets, strings, fingers: fingering(frets) || frets.map(() => 0) } };
    }
    const [, rootName, suffix] = chord.match(/^([A-G][♯♭]?)(.*)$/);
    const type = TYPES.find(t => t.suffix === suffix);
    const root = ROOTS.indexOf(rootName);
    const letter = rootName[0];
    const notes = type.steps.map((step, i) => {
      const l = LETTERS[(LETTERS.indexOf(letter) + type.deg[i]) % 7];
      const diff = (root + step - SEMI[l] + 18) % 12 - 6;
      return l + ({ '-2': '♭♭', '-1': '♭', 1: '♯', 2: '♯♯' }[diff] || '');
    });
    const title = `${UA[letter]}${rootName.slice(1)} ${type.name}${one ? ' · 1 палець' : ''}`;
    let shape = null;
    if (tuning) {
      const open = tuning.notes.map(midi);
      if (one) shape = oneFinger(open, root, type.steps);
      else if (tuning.name === 'Стандартний' && STANDARD[chord]) {
        const [frets, fingers] = STANDARD[chord];
        shape = { frets: [...frets].map(f => f === 'x' ? -1 : +f), fingers: [...fingers].map(Number) };
      } else shape = find(open, root, type.steps);
    }
    return { chord, title, notes, shape };
  }

  function diagram(id, { frets, fingers, strings = tuning.notes }) {
    const held = frets.filter(f => f > 0);
    const base = Math.max(0, ...held) <= 4 ? 1 : Math.min(...held);
    const rows = Math.max(4, Math.max(0, ...held) - base + 1);
    const end = 30 + rows * 26;
    const x = s => 30 + s * 18, y = f => 30 + (f - base + .5) * 26;
    let svg = `<svg viewBox="9 0 132 ${end + 18}" fill="currentColor" stroke="currentColor" role="img" aria-label="Схема акорду ${id}: ${frets.map(f => f < 0 ? 'x' : f).join(' ')}">`;
    svg += base === 1 ? '<rect x="29" y="27" width="92" height="4" stroke="none"/>'
      : `<text x="20" y="47" font-size="10" text-anchor="end" stroke="none">${base}</text><path d="M30 30H120"/>`;
    for (let f = 1; f <= rows; f++) svg += `<path d="M30 ${30 + f * 26}H120" opacity=".2"/>`;
    const barred = fingers.map((f, s) => f === 1 ? s : -1).filter(s => s >= 0);
    if (barred.length > 1) {
      svg += `<rect x="${x(barred[0]) - 8}" y="${y(frets[barred[0]]) - 8}" width="${x(barred.at(-1)) - x(barred[0]) + 16}" height="16" rx="8" stroke="none" opacity=".35"/>`;
    }
    frets.forEach((f, s) => {
      svg += `<path d="M${x(s)} 30V${end}" opacity=".35"/>`;
      svg += `<text x="${x(s)}" y="${end + 14}" font-size="9" text-anchor="middle" stroke="none" opacity=".6">${strings[s].replace(/\d/, '')}</text>`;
      if (f < 0) svg += `<path d="M${x(s) - 4} 13l8 8m0-8l-8 8" stroke-width="1.6"/>`;
      else if (f === 0) svg += `<circle cx="${x(s)}" cy="17" r="4" fill="none" stroke-width="1.6"/>`;
      else svg += `<circle cx="${x(s)}" cy="${y(f)}" r="8" stroke="none"/><text x="${x(s)}" y="${y(f) + 3.5}" font-size="10" font-weight="700" text-anchor="middle" stroke="none" style="fill:var(--bg-surface)">${fingers[s] || ''}</text>`;
    });
    return svg + '</svg>';
  }

  const pickLabel = on => on ? '✓ Додано' : '+ Додати';

  function card(id) {
    const { chord, title, notes, shape } = info(id);
    const on = picked.includes(id);
    return `<li class="chord-card"><h2>${chord}</h2><p>${title}</p>${shape ? diagram(chord, shape) : '<p>Немає зручної позиції</p>'}<p class="chord-notes">${notes.join(' · ')}</p><button type="button" class="chord-pick" data-pick="${id}" aria-pressed="${on}">${pickLabel(on)}</button></li>`;
  }

  // ids поточної добірки
  function library() {
    if (filter !== 'one') return ROOTS.map(r => r + TYPES[filter].suffix); // усі 12 нот, з дієзами й бемолями
    const open = tuning.notes.map(midi);
    return TYPES.flatMap(t => ROOTS.filter((r, i) => oneFinger(open, i, t.steps)).map(r => r + t.suffix + '@1'));
  }

  function render() {
    if (!tuning) {
      panel.innerHTML = '<div class="chords-empty"><h1>Спочатку обери стрій</h1><p>Акорди залежать від того, як налаштована гітара.</p><button type="button" data-go-tunings>Обрати стрій</button></div>';
      return;
    }
    const ids = library();
    const what = filter === 'one' ? 'акорди, які можна взяти одним пальцем,' : `акорди «${TYPES[filter].label.toLowerCase()}» від усіх 12 нот, з дієзами й бемолями,`;
    const filters = [['one', '1 палець'], ...TYPES.map((t, i) => [String(i), t.label])];
    panel.innerHTML = `
      <section class="hero">
        <p class="eyebrow">Майстерня</p>
        <h1>Акорди</h1>
        <p>Зараз показано ${what} для строю «${tuning.name}» (${tuning.notes.join(' ').replace(/\d/g, '')}). Натисни «Додати», щоб акорд з'явився в Майстерні.</p>
        <p>Струни зліва направо — від найтовщої. Цифри в кружках — пальці, ○ — відкрита, × — не грати, число збоку — номер ладу.</p>
      </section>
      <div class="chord-types" role="group" aria-label="Тип акордів">${filters.map(([key, label]) => `<button type="button" data-filter="${key}" aria-pressed="${key === filter}">${label}</button>`).join('')}</div>
      <ul class="chord-grid">${ids.map(card).join('')}</ul>`;
  }

  const saved = document.querySelector('.chords');
  const dialog = document.createElement('dialog');
  dialog.className = 'chord-dialog';
  document.body.append(dialog);
  let removeOpened = null; // що робить кнопка «Прибрати» у вікні акорду

  let removing = false; // режим «−»: натискання на акорд прибирає його

  function renderSaved() {
    removing = removing && picked.length > 0;
    saved.innerHTML = `<div class="chords-head"><h2>Акорди</h2><button type="button" class="chord-tool" data-plus aria-label="Додати акорд з бібліотеки">+</button><button type="button" class="chord-tool" data-minus aria-label="Прибирати акорди" aria-pressed="${removing}" ${picked.length ? '' : 'disabled'}>−</button></div>` + (picked.length
      ? `<ul class="saved-chords${removing ? ' is-removing' : ''}">${picked.map(id => `<li><button type="button" data-open="${id}"><b>${info(id).chord}</b><span>${info(id).title}</span></button></li>`).join('')}</ul>`
      : '<p>Додай акорди кнопкою «+».</p>');
  }

  function setPicked(id, on) {
    picked = picked.filter(p => p !== id);
    if (on) picked.push(id);
    try { localStorage.setItem('gr-chords', JSON.stringify(picked)); } catch (e) {}
    renderSaved();
    const button = panel.querySelector(`[data-pick="${id}"]`);
    if (button) {
      button.setAttribute('aria-pressed', on);
      button.textContent = pickLabel(on);
    }
  }

  function how({ frets, fingers, strings = tuning.notes }) {
    const name = s => `${6 - s} (${strings[s].replace(/\d/, '')})`;
    const lines = frets.map((f, s) => f > 0 ? `<li>Струна ${name(s)}: ${f} лад${fingers[s] ? `, палець ${fingers[s]}` : ''}</li>` : '').join('');
    const list = test => frets.map((f, s) => test(f) ? name(s) : '').filter(Boolean).join(', ');
    const open = list(f => f === 0), mute = list(f => f < 0);
    return `<ul class="chord-how">${lines}${open ? `<li>Відкриті струни: ${open}</li>` : ''}${mute ? `<li>Не грати: ${mute}</li>` : ''}</ul>`;
  }

  function openChord(id, remove = () => setPicked(id, false)) {
    removeOpened = remove;
    const { chord, title, notes, shape } = info(id);
    const body = shape ? diagram(chord, shape) + how(shape)
      : !tuning ? '<p>Спочатку обери стрій.</p><button type="button" data-go-tunings>Обрати стрій</button>'
      : '<p>У цьому строї немає зручної позиції.</p>';
    dialog.setAttribute('aria-label', 'Акорд ' + chord);
    dialog.innerHTML = `<div><h2>${chord}</h2><p>${title} · ${notes.join(' · ')}</p>${body}<div class="chord-actions"><button type="button" data-remove>Прибрати</button><button type="button" data-close>Закрити</button></div></div>`;
    dialog.showModal();
  }

  const goTunings = () => document.querySelector('#options [data-view="tunings"]').click();

  saved.addEventListener('click', e => {
    const button = e.target.closest('button');
    if (!button) return;
    if (button.hasAttribute('data-plus')) return document.querySelector('#options [data-view="chords"]').click();
    if (button.hasAttribute('data-minus')) {
      removing = !removing;
      renderSaved();
      return saved.querySelector('[data-minus]').focus({ preventScroll: true });
    }
    const { open } = button.dataset;
    if (removing) setPicked(open, false);
    else openChord(open);
  });

  dialog.addEventListener('click', e => {
    if (e.target === dialog) return dialog.close();
    const button = e.target.closest('button');
    if (!button) return;
    dialog.close();
    if (button.hasAttribute('data-remove')) removeOpened();
    if (button.hasAttribute('data-go-tunings')) goTunings();
  });

  panel.addEventListener('click', e => {
    const button = e.target.closest('button');
    if (!button) return;
    if (button.hasAttribute('data-go-tunings')) return goTunings();
    const { pick } = button.dataset;
    if (pick) return setPicked(pick, !picked.includes(pick));
    filter = button.dataset.filter;
    render();
    panel.querySelector(`[data-filter="${filter}"]`).focus({ preventScroll: true });
  });

  // для плашок з частинами пісні
  window.grChords = { list: () => [...picked], open: openChord, add: id => setPicked(id, true) };

  addEventListener('gr-tuning', e => { tuning = e.detail; render(); renderSaved(); });
  render();
  renderSaved();
})();
