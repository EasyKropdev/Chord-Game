// Меню «Акорди»: аплікатури під вибраний стрій.
(() => {
  const panel = document.querySelector('[data-panel="chords"]');
  const LETTERS = 'CDEFGAB';
  const SEMI = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const UA = { C: 'до', D: 'ре', E: 'мі', F: 'фа', G: 'соль', A: 'ля', B: 'сі' };
  const TYPES = [
    { label: 'Мажорні', name: 'мажор', suffix: '', steps: [0, 4, 7] },
    { label: 'Мінорні', name: 'мінор', suffix: 'm', steps: [0, 3, 7] },
    { label: 'Септакорди', name: 'септакорд', suffix: '7', steps: [0, 4, 7, 10] }
  ];
  // звичні аплікатури стандартного строю: [лади, пальці]
  const STANDARD = {
    C: ['x32010', '032010'], D: ['xx0232', '000132'], E: ['022100', '023100'], F: ['133211', '134211'],
    G: ['320003', '210003'], A: ['x02220', '001230'], B: ['x24442', '012341'],
    Cm: ['x35543', '013421'], Dm: ['xx0231', '000231'], Em: ['022000', '023000'], Fm: ['133111', '134111'],
    Gm: ['355333', '134111'], Am: ['x02210', '002310'], Bm: ['x24432', '013421'],
    C7: ['x32310', '032410'], D7: ['xx0212', '000213'], E7: ['020100', '020100'], F7: ['131211', '131211'],
    G7: ['320001', '320001'], A7: ['x02020', '001020'], B7: ['x21202', '021304']
  };

  let tuning = null; // { name, notes }
  let type = TYPES[0];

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

  function shape(id, open, root) {
    if (tuning.name !== 'Стандартний') return find(open, root, type.steps);
    const [frets, fingers] = STANDARD[id];
    return { frets: [...frets].map(f => f === 'x' ? -1 : +f), fingers: [...fingers].map(Number) };
  }

  function diagram(id, { frets, fingers }) {
    const held = frets.filter(f => f > 0);
    const base = Math.max(0, ...held) <= 4 ? 1 : Math.min(...held);
    const x = s => 30 + s * 18, y = f => 30 + (f - base + .5) * 26;
    let svg = `<svg viewBox="0 0 132 152" fill="currentColor" stroke="currentColor" role="img" aria-label="Схема акорду ${id}: ${frets.map(f => f < 0 ? 'x' : f).join(' ')}">`;
    svg += base === 1 ? '<rect x="29" y="27" width="92" height="4" stroke="none"/>'
      : `<text x="18" y="47" font-size="10" text-anchor="end" stroke="none">${base}</text><path d="M30 30H120"/>`;
    for (let f = 1; f <= 4; f++) svg += `<path d="M30 ${30 + f * 26}H120" opacity=".2"/>`;
    const barred = fingers.map((f, s) => f === 1 ? s : -1).filter(s => s >= 0);
    if (barred.length > 1) {
      svg += `<rect x="${x(barred[0]) - 8}" y="${y(frets[barred[0]]) - 8}" width="${x(barred.at(-1)) - x(barred[0]) + 16}" height="16" rx="8" stroke="none" opacity=".35"/>`;
    }
    frets.forEach((f, s) => {
      svg += `<path d="M${x(s)} 30V134" opacity=".35"/>`;
      svg += `<text x="${x(s)}" y="148" font-size="9" text-anchor="middle" stroke="none" opacity=".6">${tuning.notes[s].replace(/\d/, '')}</text>`;
      if (f < 0) svg += `<path d="M${x(s) - 4} 13l8 8m0-8l-8 8" stroke-width="1.6"/>`;
      else if (f === 0) svg += `<circle cx="${x(s)}" cy="17" r="4" fill="none" stroke-width="1.6"/>`;
      else svg += `<circle cx="${x(s)}" cy="${y(f)}" r="8" stroke="none"/><text x="${x(s)}" y="${y(f) + 3.5}" font-size="10" font-weight="700" text-anchor="middle" stroke="none" style="fill:var(--bg-surface)">${fingers[s]}</text>`;
    });
    return svg + '</svg>';
  }

  function card(letter) {
    const root = SEMI[letter];
    const id = letter + type.suffix;
    // назви нот: тоніка, +2, +4 (і +6) літери
    const notes = type.steps.map((step, i) => {
      const l = LETTERS[(LETTERS.indexOf(letter) + i * 2) % 7];
      const diff = (root + step - SEMI[l] + 18) % 12 - 6;
      return l + (diff === 1 ? '♯' : diff === -1 ? '♭' : '');
    });
    const found = shape(id, tuning.notes.map(midi), root);
    return `<li class="chord-card"><h2>${id}</h2><p>${UA[letter]} ${type.name}</p>${found ? diagram(id, found) : '<p>Немає зручної позиції</p>'}<p class="chord-notes">${notes.join(' · ')}</p></li>`;
  }

  function render() {
    if (!tuning) {
      panel.innerHTML = '<div class="chords-empty"><h1>Спочатку обери стрій</h1><p>Акорди залежать від того, як налаштована гітара.</p><button type="button" data-go-tunings>Обрати стрій</button></div>';
      return;
    }
    panel.innerHTML = `
      <section class="hero">
        <p class="eyebrow">Майстерня</p>
        <h1>Акорди</h1>
        <p>Зараз показано ${type.label.toLowerCase()} від нот C–B для строю «${tuning.name}» (${tuning.notes.join(' ').replace(/\d/g, '')}).</p>
        <p>Струни зліва направо — від найтовщої. Цифри в кружках — пальці, ○ — відкрита, × — не грати, число збоку — номер ладу.</p>
      </section>
      <div class="chord-types" role="group" aria-label="Тип акордів">${TYPES.map((t, i) => `<button type="button" data-type="${i}" aria-pressed="${t === type}">${t.label}</button>`).join('')}</div>
      <ul class="chord-grid">${[...LETTERS].map(card).join('')}</ul>`;
  }

  panel.addEventListener('click', e => {
    const button = e.target.closest('button');
    if (!button) return;
    if (button.hasAttribute('data-go-tunings')) {
      document.querySelector('#options [data-view="tunings"]').click();
      return;
    }
    type = TYPES[button.dataset.type];
    render();
    panel.querySelector(`[data-type="${button.dataset.type}"]`).focus({ preventScroll: true });
  });

  addEventListener('gr-tuning', e => { tuning = e.detail; render(); });
  render();
})();
