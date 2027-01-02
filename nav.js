// Тема, нижній бар і меню налаштувань. Підключається в <head>.
(() => {
  const root = document.documentElement;
  let themeBtn;

  // Auth Gate: сторінка схована, доки auth-gate.js не підтвердить профіль
  root.dataset.auth = 'pending';
  document.head.insertAdjacentHTML('beforeend', `<link rel="stylesheet" href="auth-gate.css"><style>
    html:not([data-auth="ok"]) body { visibility: hidden !important; opacity: 0 !important; pointer-events: none !important; }
    html:not([data-auth="ok"]) { background: var(--bg-page, #121212); }
    html[data-auth="pending"]::after { content: ""; position: fixed; z-index: 101; top: calc(50% - 18px); left: calc(50% - 18px); width: 30px; height: 30px; border-radius: 50%; border: 3px solid var(--bg-tint, #2a2a2a); border-top-color: var(--text-primary, #fff); animation: gate-spin .8s linear infinite; }
    @keyframes gate-spin { to { rotate: 360deg; } }
  </style>`);
  const gateScript = document.createElement('script');
  gateScript.type = 'module';
  gateScript.src = 'auth-gate.js';
  gateScript.onerror = () => alert('Не вдалося завантажити вхід. Перевір інтернет і онови сторінку.');
  document.head.append(gateScript);
  // гарячі клавіші ігор не працюють, поки сайт заблоковано
  ['keydown', 'keyup'].forEach(type => addEventListener(type, e => {
    if (root.dataset.auth !== 'ok' && !e.target.closest?.('#authGate')) e.stopImmediatePropagation();
  }, true));

  function savedTheme() {
    try { return localStorage.getItem('gr-theme') === 'light' ? 'light' : 'dark'; }
    catch (e) { return root.dataset.theme || 'dark'; }
  }

  function applyTheme(theme) {
    root.dataset.theme = theme;
    const light = theme === 'light';
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = light ? '#f5f6fa' : '#0a0a0f';
    if (!themeBtn) return;
    themeBtn.parentElement.querySelector('b').textContent = light ? 'Світла' : 'Темна';
    themeBtn.setAttribute('aria-label', light ? 'Увімкнути темну тему' : 'Увімкнути світлу тему');
  }
  applyTheme(savedTheme()); // до першого рендера, щоб тема не блимала

  // Астериск: 12 рівних променів
  function asterisk() {
    return Array.from({ length: 12 }, (_, i) => {
      const angle = i * Math.PI / 6;
      return `M12 12L${(12 + Math.cos(angle) * 10).toFixed(1)} ${(12 + Math.sin(angle) * 10).toFixed(1)}`;
    }).join('');
  }

  addEventListener('DOMContentLoaded', () => {
    const page = location.pathname.split('/').pop().replace('.html', '') || 'index';
    const current = name => page === name ? ' aria-current="page"' : '';

    const hasOptions = ['explore', 'chords', 'game', 'create', 'studio'].includes(page);
    const optionsButton = hasOptions ? `
        <button type="button" data-options aria-label="Опції" aria-expanded="false" aria-controls="options">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg>
        </button>` : '';
    const optionsMenu = !hasOptions ? '' : `
      <div class="popover popover--options" id="options" role="group" aria-label="Опції" hidden>${page === 'explore' ? `
        <button type="button" class="option" data-view="graph">Граф</button>
        <button type="button" class="option" data-view="circle">Circle of 5</button>
        <button type="button" class="option" data-view="tonnetz">Tonnetz</button>
        <button type="button" class="option" data-view="negative">Негативна гармонія</button>` : page === 'chords' ? `
        <button type="button" class="option" data-view="schemes">Ноти та акорди</button>
        <button type="button" class="option" data-view="intervals">Інтервали</button>
        <button type="button" class="option" data-view="scales">Гами</button>
        <button type="button" class="option" data-view="rhythm">Тривалості та паузи</button>
        <button type="button" class="option" data-view="tabs">Таби</button>
        <button type="button" class="option" data-view="physics">Фізика</button>` : page === 'create' ? `
        <button type="button" class="option" data-view="main">Майстерня</button>
        <button type="button" class="option" data-view="chords">Акорди</button>
        <button type="button" class="option" data-view="search">Пошук</button>
        <button type="button" class="option" data-view="tunings">Строї</button>` : page === 'studio' ? `
        <button type="button" class="option" data-view="connect">Підключення</button>` : `
        <p>Опції з'являться згодом</p>`}
      </div>`;

    document.body.insertAdjacentHTML('beforeend', `
      <nav class="nav" aria-label="Нижня навігація">
        <span class="nav-pill" aria-hidden="true"></span>
        <a href="profile.html" aria-label="Особистий кабінет"${current('profile')}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 11 12 3l9 8M5 9.5V21h5v-6h4v6h5V9.5"/></svg>
        </a>
        <a href="index.html" aria-label="Головне меню" data-home${current('index')}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="${asterisk()}"/></svg>
        </a>${optionsButton}
        <button type="button" data-settings aria-label="Налаштування" aria-expanded="false" aria-controls="settings">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/></svg>
        </button>
      </nav>
      ${optionsMenu}
      <div class="popover" id="settings" role="group" aria-label="Налаштування" hidden>
        <p>Тема<b></b></p>
        <button type="button" class="theme-toggle">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <mask id="moon" maskUnits="userSpaceOnUse" x="-4" y="-4" width="32" height="32"><rect x="-4" y="-4" width="32" height="32" fill="#fff"/><circle class="bite" cx="26" cy="-2" r="7" fill="#000"/></mask>
            <circle class="core" cx="12" cy="12" r="5" fill="currentColor" mask="url(#moon)"/>
            <path class="rays" stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M12 1v3M12 20v3M1 12h3M20 12h3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M19.8 4.2l-2.1 2.1M6.3 17.7l-2.1 2.1"/>
          </svg>
        </button>
      </div>`);

    const nav = document.querySelector('.nav');
    const settingsBtn = nav.querySelector('[data-settings]');
    const popover = document.getElementById('settings');
    const optionsBtn = nav.querySelector('[data-options]');
    const options = document.getElementById('options');
    const menus = [[settingsBtn, popover], [optionsBtn, options]].filter(([b]) => b);
    themeBtn = popover.querySelector('.theme-toggle');
    applyTheme(savedTheme());

    // Повзунок переїжджає на вибрану опцію; на ігрових сторінках базова — астериск
    const items = [...nav.querySelectorAll('a, button')];
    const pill = nav.querySelector('.nav-pill');
    const base = items[page === 'profile' ? 0 : 1];
    function select(item) {
      items.forEach(el => el.classList.toggle('is-active', el === item));
      pill.style.transform = `translateX(${item.offsetLeft - items[0].offsetLeft}px)`;
    }
    select(base);
    requestAnimationFrame(() => requestAnimationFrame(() => nav.classList.add('is-ready')));

    // відкрите лише одне віконце; без аргументу закриває всі
    function setOpen(button) {
      menus.forEach(([b, menu]) => {
        menu.hidden = b !== button;
        b.setAttribute('aria-expanded', b === button);
      });
      select(button || base);
    }

    // Мобільні: бар ховається, коли гортають пальцем вгору (сторінка їде вниз), і повертається при зворотному русі
    const mobile = matchMedia('(max-width: 700px), (pointer: coarse)');
    const scroller = () => document.scrollingElement || root;
    let lastY = window.scrollY || 0;
    function showNav() {
      nav.classList.remove('is-hidden');
      lastY = window.scrollY || 0;
    }

    if (options) {
      const mark = view => options.querySelectorAll('[data-view]').forEach(b => b.setAttribute('aria-pressed', b.dataset.view === view));
      const key = page === 'chords' ? 'gr-chords-view' : page === 'create' ? 'gr-create-view' : page === 'studio' ? 'gr-studio-view' : 'gr-view';
      let view = page === 'chords' ? 'schemes' : page === 'create' ? 'main' : page === 'studio' ? 'connect' : 'graph';
      try { view = localStorage.getItem(key) || view; } catch (e) {}
      mark(view);
      options.addEventListener('click', e => {
        const next = e.target.dataset.view;
        if (!next) return;
        try { localStorage.setItem(key, next); } catch (err) {}
        mark(next);
        dispatchEvent(new CustomEvent('gr-view', { detail: next }));
        setOpen();
        showNav();
      });
    }

    // Спершу анімація, потім перехід
    nav.querySelectorAll('a').forEach(link => link.addEventListener('click', e => {
      if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      setOpen();
      select(link);
      if (page === 'index' && link.hasAttribute('data-home')) {
        document.querySelector('.menu').scrollTo({ left: 0, behavior: 'smooth' });
      } else if (!link.hasAttribute('aria-current')) {
        setTimeout(() => location.href = link.href, 260);
      }
    }));

    themeBtn.addEventListener('click', () => {
      const next = root.dataset.theme === 'light' ? 'dark' : 'light';
      if (document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
        document.startViewTransition(() => applyTheme(next));
      } else {
        applyTheme(next);
      }
      try { localStorage.setItem('gr-theme', next); } catch (e) {}
    });
    menus.forEach(([b, menu]) => b.addEventListener('click', () => setOpen(menu.hidden ? b : null)));
    document.addEventListener('pointerdown', e => {
      if (!menus.some(pair => pair.some(el => el.contains(e.target))) && menus.some(([, menu]) => !menu.hidden)) setOpen();
    });
    document.addEventListener('keydown', e => {
      const open = menus.find(([, menu]) => !menu.hidden);
      if (e.key === 'Escape' && open) { setOpen(); open[0].focus(); }
    });

    // capture: підтримує і основний скрол документа (iOS Safari), і внутрішній скрол .wrap
    document.addEventListener('scroll', e => {
      const docScroller = scroller();
      const isDoc = e.target === document || e.target === docScroller || e.target === root || e.target === document.body;
      const el = isDoc ? docScroller : e.target;
      if (!isDoc && !(el.matches && el.matches('.wrap'))) return;
      const max = Math.max(0, el.scrollHeight - el.clientHeight);
      const rawY = isDoc ? (window.scrollY ?? el.scrollTop) : el.scrollTop;
      const y = Math.max(0, Math.min(rawY, max));
      if (!mobile.matches || page === 'index') return; // на головній бар завжди видно
      // коли сторінка майже не скролиться або користувач біля верху — бар завжди видно
      if (max <= 40 || y <= 8) {
        nav.classList.remove('is-hidden');
        lastY = y;
        return;
      }
      if (Math.abs(y - lastY) < 8) return;
      const hide = y > lastY;
      lastY = y;
      nav.classList.toggle('is-hidden', hide);
      if (hide) setOpen();
    }, { capture: true, passive: true });

    addEventListener('pageshow', () => {
      setOpen();
      showNav();
      applyTheme(savedTheme());
    });
  });
})();