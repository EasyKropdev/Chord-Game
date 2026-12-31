// Вид «Тривалості та паузи» на chords.html
(() => {
  const staff = body => `<svg viewBox="0 0 72 72" aria-hidden="true">
    <path class="line" d="${[20, 30, 40, 50, 60].map(y => `M4 ${y}H68`).join('')}"/>${body}</svg>`;

  const head = open => `<ellipse class="${open ? 'open' : ''}" cx="34" cy="50" rx="6.5" ry="4.8" transform="rotate(-20 34 50)"/>`;
  const stem = '<path class="stroke" d="M40 49V18"/>';
  const flag = y => `<path class="stroke flag" d="M40 ${y}c1 9 13 9 9 22"/>`;
  const dot = (x, y) => `<circle cx="${x}" cy="${y}" r="3.2"/>`;

  // [назва, частка, долі в 4/4, нота, пауза, підказка до паузи]
  const ROWS = [
    ['Ціла', '1', '4 долі', '<ellipse class="open" cx="36" cy="50" rx="8" ry="5.2"/>',
      '<rect x="28" y="30" width="16" height="5.5"/>', 'прямокутник висить під лінією'],
    ['Половинна', '1/2', '2 долі', head(true) + stem,
      '<rect x="28" y="34.5" width="16" height="5.5"/>', 'прямокутник лежить на лінії'],
    ['Четвертна', '1/4', '1 доля', head() + stem,
      '<path d="M33 23l10 12c-6 6-5 9 1 16c-8-3-12 1-7 9c-9-5-10-14 0-13l-7-10c6-6 7-9 3-14z"/>', 'зигзаг'],
    ['Восьма', '1/8', '½ долі', head() + stem + flag(18),
      dot(31, 34) + '<path class="stroke" d="M32 37c4 3 10 1 14-5L37 60"/>', 'один гачок'],
    ['Шістнадцята', '1/16', '¼ долі', head() + stem + flag(18) + flag(28),
      dot(33, 33) + dot(29, 43) + '<path class="stroke" d="M34 36c4 3 10 1 15-5M30 46c4 3 10 1 15-5M49 31L39 62"/>', 'два гачки']
  ];

  const list = items => `<ul>${items.map(([svg, title, text]) => `<li>${staff(svg)}<div><b>${title}</b><span>${text}</span></div></li>`).join('')}</ul>`;

  document.getElementById('rhythmView').innerHTML = `
    <section>
      <h2>Ноти</h2>
      ${list(ROWS.map(([name, part, beats, note]) => [note, name, `${part} · ${beats}`]))}
    </section>
    <section>
      <h2>Паузи</h2>
      ${list(ROWS.map(([name, , beats, , rest, look]) => [rest, name, `${beats} тиші · ${look}`]))}
    </section>
    <section>
      <h2>Крапка і ребро</h2>
      ${list([
        [head() + stem + dot(49, 46), 'Крапка', 'додає половину тривалості: четвертна з крапкою = 1½ долі'],
        ['<ellipse cx="20" cy="50" rx="6.5" ry="4.8"/><ellipse cx="50" cy="50" rx="6.5" ry="4.8"/><path class="stroke" d="M26 49V20M56 49V20"/><path d="M25 18h32v6H25z"/>', 'Ребро', 'з’єднує сусідні восьмі замість прапорців; у шістнадцятих ребер два']
      ])}
    </section>`;
})();
