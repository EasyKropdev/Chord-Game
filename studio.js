// Бібліотека «Підключення»: сценарії, шнури та гнізда. Картинки — власні SVG.
(() => {
  const SETUPS = [
    {
      id: 'interface', title: 'Аудіокарта',
      chain: ['Гітара', 'TS 6,35', 'Аудіокарта (Hi-Z)', 'USB', 'Комп’ютер'],
      need: ['Інструментальний кабель TS 6,35 мм', 'Аудіоінтерфейс із входом Inst / Hi-Z', 'USB-кабель під вашу модель',
        'Навушники або студійні монітори (для моніторів — 2 кабелі TRS чи XLR)', 'Драйвер інтерфейсу та програма з емуляцією підсилювача'],
      steps: ['Виверніть gain і гучність на мінімум.', 'Під’єднайте гітару та увімкніть режим Inst / Hi-Z.',
        'Піднімайте gain, доки найсильніший удар не доходить приблизно до −12…−6 dBFS.', 'У Windows виберіть у програмі драйвер ASIO, щоб зменшити затримку.']
    },
    {
      id: 'combo', title: 'Комбік',
      chain: ['Гітара', 'TS 6,35', 'Input комбіка'],
      need: ['Інструментальний кабель TS 6,35 мм', 'Комбопідсилювач і його кабель живлення',
        'Якщо є педалі: короткі патч-кабелі та блок живлення для них'],
      steps: ['Перед підключенням виверніть гучність на нуль.', 'Вставте кабель у гітару та в Input, тоді вмикайте живлення.',
        'Плавно додайте гучність.', 'Вимикайте у зворотному порядку: гучність на нуль, живлення, кабель.']
    },
    {
      id: 'multicore', title: 'Мульткор',
      chain: ['Гітара', 'TS 6,35', 'DI-бокс', 'XLR', 'Мульткор', 'Пульт'],
      need: ['Інструментальний кабель TS 6,35 мм', 'DI-бокс: перетворює сигнал гітари на симетричний',
        'Кабель XLR «мама — тато» від DI до коробки мульткора', 'Вільний канал мульткора та пульта'],
      steps: ['Гітару без DI-боксу прямо в мульткор не вмикають.', 'Вихід Thru / Link на DI можна пустити в комбік.',
        'Фантомне живлення 48 В потрібне лише активному DI. Вмикайте його при закритому каналі.',
        'Якщо гуде, спробуйте кнопку Ground Lift.', 'Замість DI можна поставити перед комбіком мікрофон і підключити його кабелем XLR.']
    }
  ];

  const svg = (box, body) => `<svg viewBox="${box}" aria-hidden="true">${body}</svg>`;
  const cord = '<path class="cord" d="M2 24h16"/>';
  // rings — кількість ізоляційних смужок: 1 = TS, 2 = TRS
  const jackPlug = (rings, h = 12) => svg('0 0 140 48',
    `${cord}<rect class="body" x="16" y="13" width="46" height="22" rx="5"/><rect class="metal" x="62" y="${24 - h / 2}" width="50" height="${h}"/>` +
    `<path class="metal" d="M112 ${24 - h / 2 + 2}h8l8 ${h / 2 - 2}l-8 ${h / 2 - 2}h-8z"/>` +
    [104, 90].slice(0, rings).map(x => `<rect class="ring" x="${x}" y="${24 - h / 2}" width="5" height="${h}"/>`).join(''));
  const xlrPlug = svg('0 0 140 48', `${cord}<rect class="body" x="16" y="12" width="48" height="24" rx="6"/><rect class="metal" x="64" y="9" width="44" height="30" rx="4"/><path class="cut" d="M80 18h28M80 24h28M80 30h28"/>`);
  const rcaPlug = svg('0 0 140 48', `${cord}<rect class="red" x="16" y="14" width="44" height="20" rx="6"/><rect class="metal" x="60" y="12" width="24" height="24" rx="2"/><rect class="metal" x="84" y="20" width="30" height="8" rx="4"/>`);
  const speakonPlug = svg('0 0 140 48', `${cord}<rect class="body" x="16" y="10" width="54" height="28" rx="4"/><rect class="blue" x="70" y="8" width="10" height="32" rx="2"/><rect class="body" x="80" y="12" width="34" height="24" rx="3"/>`);
  const usbPlug = svg('0 0 140 48', `${cord}<rect class="body" x="16" y="12" width="48" height="24" rx="6"/><rect class="metal" x="64" y="17" width="28" height="14" rx="2"/>`);

  const face = body => svg('0 0 64 64', `<circle class="panel" cx="32" cy="32" r="29"/>${body}`);
  const hole = r => face(`<circle class="metal" cx="32" cy="32" r="${r + 7}"/><circle class="hole" cx="32" cy="32" r="${r}"/>`);
  const pins = cls => [[22, 28], [42, 28], [32, 43]].map(([x, y]) => `<circle class="${cls}" cx="${x}" cy="${y}" r="4"/>`).join('');
  const SOCKETS = {
    jack: ['Гніздо 6,35 мм', hole(11)],
    mini: ['Гніздо 3,5 мм', hole(6)],
    xlrF: ['XLR «мама» (вхід)', face(pins('hole'))],
    xlrM: ['XLR «тато» (вихід)', face(`<circle class="hole" cx="32" cy="32" r="21"/>${pins('metal')}`)],
    combo: ['Комбо XLR + 6,35', face(`<circle class="hole" cx="32" cy="34" r="9"/>${[[17, 30], [47, 30], [32, 15]].map(([x, y]) => `<circle class="hole" cx="${x}" cy="${y}" r="4"/>`).join('')}`)],
    rca: ['Гніздо RCA', face('<circle class="red" cx="32" cy="32" r="17"/><circle class="metal" cx="32" cy="32" r="10"/><circle class="hole" cx="32" cy="32" r="5"/>')],
    speakon: ['Гніздо Speakon', face('<circle class="blue" cx="32" cy="32" r="21"/><circle class="hole" cx="32" cy="32" r="15"/><circle class="metal" cx="32" cy="32" r="6"/>')],
    usbB: ['USB-B', face('<path class="hole" d="M20 26l6-7h12l6 7v18H20z"/><rect class="metal" x="27" y="28" width="10" height="8"/>')],
    usbC: ['USB-C', face('<rect class="hole" x="16" y="25" width="32" height="14" rx="7"/><rect class="metal" x="23" y="30" width="18" height="4" rx="2"/>')]
  };

  // [назва, картинка, гнізда, призначення, застереження]
  const CABLES = [
    ['Інструментальний TS 6,35 мм', jackPlug(1), ['jack', 'combo'], 'Гітара → комбік, педаль, аудіокарта, DI. Моно, несиметричний.', 'Тримайте якомога коротшим: довгий кабель глушить верхи й ловить шум.'],
    ['Патч-кабель TS', jackPlug(1), ['jack'], 'Короткий TS-кабель між педалями.', ''],
    ['TRS 6,35 мм', jackPlug(2), ['jack', 'combo'], 'Симетричний сигнал на монітори або стерео для навушників. Дві смужки на штекері.', 'Замість гітарного не потрібен.'],
    ['XLR', xlrPlug, ['xlrF', 'xlrM', 'combo'], 'Мікрофони, DI-бокс, мульткор, монітори. Симетричний, із фіксатором.', ''],
    ['Акустичний (спікерний)', speakonPlug, ['speakon', 'jack'], 'Від «голови» підсилювача до кабінету. Штекер Speakon або 6,35 мм.', 'Не замінюйте інструментальним: можна пошкодити підсилювач.'],
    ['Mini-jack 3,5 мм', jackPlug(2, 8), ['mini'], 'Навушники, телефон у вхід Aux комбіка.', ''],
    ['RCA («тюльпан»)', rcaPlug, ['rca'], 'Побутова техніка, лінійні входи й виходи.', ''],
    ['USB', usbPlug, ['usbB', 'usbC'], 'Аудіокарта або процесор ефектів → комп’ютер.', 'Тип роз’єму залежить від моделі.']
  ];

  const list = (tag, items) => `<${tag}>${items.map(i => `<li>${i}</li>`).join('')}</${tag}>`;
  const tabs = document.querySelector('.st-tabs');
  const setup = document.getElementById('setup');

  function pick(id) {
    const s = SETUPS.find(x => x.id === id) || SETUPS[0];
    tabs.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.id === s.id));
    setup.innerHTML = `<ol class="st-chain" aria-label="Шлях сигналу">${s.chain.map(c => `<li>${c}</li>`).join('')}</ol>
      <h3>Мінімум, що треба</h3>${list('ul', s.need)}<h3>Порядок і поради</h3>${list('ol', s.steps)}`;
    try { localStorage.setItem('gr-studio-setup', s.id); } catch (e) {}
  }

  SETUPS.forEach(s => {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.id = s.id;
    b.textContent = s.title;
    b.onclick = () => pick(s.id);
    tabs.append(b);
  });

  document.getElementById('library').innerHTML = CABLES.map(([title, plug, sockets, use, warn]) => `
    <article class="st-card">
      <div class="st-plug">${plug}</div>
      <h3>${title}</h3>
      <p>${use}</p>${warn ? `<p class="st-warn">${warn}</p>` : ''}
      <ul class="st-sockets">${sockets.map(k => `<li>${SOCKETS[k][1]}<span>${SOCKETS[k][0]}</span></li>`).join('')}</ul>
    </article>`).join('');

  let saved;
  try { saved = localStorage.getItem('gr-studio-setup'); } catch (e) {}
  pick(saved);
})();
