// Частини пісні: лінія порядку та плашки з акордами.
(() => {
  const root = document.querySelector('.song');
  const MARKS = { 'інтро': 'І', 'приспів': 'П', 'куплет': 'К', 'брідж': 'Б', 'програш': 'Пр' };
  const mark = name => {
    const short = MARKS[name.toLowerCase()];
    if (short) return short;
    return name[0].toUpperCase() + (name[1] || '').toLowerCase();
  };
  const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const newPart = (name, folded) => ({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), name, chords: [], folded });

  let parts = null;
  try { parts = JSON.parse(localStorage.getItem('gr-song')); } catch (e) {}
  if (!Array.isArray(parts)) parts = ['Інтро', 'Приспів', 'Куплет', 'Брідж', 'Програш'].map(name => newPart(name, true));
  const save = () => { try { localStorage.setItem('gr-song', JSON.stringify(parts)); } catch (e) {} };

  root.innerHTML = `
    <div class="song-order">
      <div class="song-line" role="group" aria-label="Порядок частин: перетягни точку або скористайся стрілками"></div>
      <button type="button" class="song-add">+ Додати</button>
      <form class="song-form" hidden>
        <input name="part" maxlength="30" placeholder="Назва частини" aria-label="Назва частини" autocomplete="off" required>
        <button type="submit">Створити</button>
      </form>
    </div>
    <div class="song-parts"></div>`;
  const line = root.querySelector('.song-line');
  const list = root.querySelector('.song-parts');
  const add = root.querySelector('.song-add');
  const form = root.querySelector('form');

  function dot(part) {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'song-dot';
    el.dataset.id = part.id;
    el.textContent = mark(part.name);
    el.setAttribute('aria-label', part.name);
    el.title = part.name;
    line.append(el);
  }

  function card(part) {
    const item = document.createElement('div');
    item.className = 'song-part';
    item.dataset.id = part.id;
    item.innerHTML = `<section class="tab-editor" aria-label="${esc(part.name)}"><h2><button type="button" class="tab-head" aria-expanded="${!part.folded}">${esc(part.name)}</button></h2><div class="tab-body" ${part.folded ? 'hidden' : ''}></div></section><button type="button" class="part-remove" aria-label="Прибрати: ${esc(part.name)}">−</button>`;
    list.append(item);
    part.chords = part.chords || [];
    draw(item, part);
  }

  const chordName = id => esc(id.replace('@1', ' ·1').split('@')[0]);
  const chips = (ids, attr) => `<ul class="saved-chords">${ids.map((id, i) => `<li><button type="button" ${attr}="${i}"><b>${chordName(id)}</b></button></li>`).join('')}</ul>`;

  function draw(item, part, picking = false, removing = false) {
    removing = removing && part.chords.length > 0;
    const saved = grChords.list();
    const picker = saved.length ? chips(saved, 'data-put') : '<p class="part-empty">Спершу додай акорди в меню «Акорди».</p>';
    item.querySelector('.tab-body').innerHTML =
      (part.chords.length ? chips(part.chords, 'data-chip') : '<p class="part-empty">Акордів ще немає.</p>')
      + `<div class="chord-tools"><button type="button" class="chord-tool" data-plus aria-label="Додати акорд" aria-expanded="${picking}">+</button><button type="button" class="chord-tool" data-minus aria-label="Прибирати акорди" aria-pressed="${removing}" ${part.chords.length ? '' : 'disabled'}>−</button></div>`
      + (picking ? `<div class="part-picker">${picker}</div>` : '');
    item.querySelector('.tab-body .saved-chords')?.classList.toggle('is-removing', removing);
  }

  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const slide = (el, dx, dy) => {
    if (!calm.matches && (dx || dy)) el.animate([{ translate: `${dx}px ${dy}px` }, { translate: '0px 0px' }], { duration: 280, easing: 'cubic-bezier(.22, 1, .36, 1)' });
  };

  // ставить частину на нову позицію й плавно пересуває точки та плашки
  function move(id, to) {
    const from = parts.findIndex(p => p.id === id);
    if (to < 0 || to >= parts.length || to === from) return;
    const items = [...line.children, ...list.children].filter(el => !el.classList.contains('is-dragging'));
    const before = items.map(el => el.getBoundingClientRect());
    parts.splice(to, 0, ...parts.splice(from, 1));
    parts.forEach(p => {
      line.append(line.querySelector(`[data-id="${p.id}"]`));
      list.append(list.querySelector(`[data-id="${p.id}"]`));
    });
    items.forEach((el, i) => {
      el.getAnimations().forEach(a => a.cancel());
      const after = el.getBoundingClientRect();
      slide(el, before[i].left - after.left, before[i].top - after.top);
    });
    save();
  }

  line.addEventListener('pointerdown', e => {
    const el = e.target.closest('.song-dot');
    if (!el || e.button) return;
    el.classList.add('is-dragging');
    // offsetLeft не залежить від анімації, тому точки не смикаються
    const center = dot => line.getBoundingClientRect().left - line.scrollLeft + dot.offsetLeft + dot.offsetWidth / 2;
    const grab = e.clientX - center(el);
    const drag = ev => {
      const x = ev.clientX - grab;
      move(el.dataset.id, [...line.children].filter(other => other !== el && x > center(other)).length);
      const clamped = Math.max(center(line.firstElementChild), Math.min(center(line.lastElementChild), x));
      el.style.translate = `${clamped - center(el)}px 0`;
    };
    const drop = () => {
      const offset = parseFloat(el.style.translate) || 0;
      el.style.translate = '';
      slide(el, offset, 0);
      el.classList.remove('is-dragging');
      removeEventListener('pointermove', drag);
      removeEventListener('pointerup', drop);
      removeEventListener('pointercancel', drop);
    };
    addEventListener('pointermove', drag);
    addEventListener('pointerup', drop);
    addEventListener('pointercancel', drop);
  });

  line.addEventListener('keydown', e => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const { id } = e.target.dataset;
    move(id, parts.findIndex(p => p.id === id) + step);
    e.target.focus();
  });

  add.addEventListener('click', () => {
    form.hidden = !form.hidden;
    if (!form.hidden) form.elements.part.focus();
  });

  form.addEventListener('submit', e => {
    e.preventDefault();
    const name = form.elements.part.value.trim();
    if (!name) return;
    const part = newPart(name, false);
    parts.push(part);
    save();
    dot(part);
    card(part);
    form.reset();
    form.hidden = true;
  });

  list.addEventListener('click', e => {
    const button = e.target.closest('button');
    if (!button) return;
    const item = button.closest('.song-part');
    const part = parts.find(p => p.id === item.dataset.id);
    if (button.classList.contains('tab-head')) {
      part.folded = !part.folded;
      button.setAttribute('aria-expanded', !part.folded);
      item.querySelector('.tab-body').hidden = part.folded;
      return save();
    }
    if (button.hasAttribute('data-plus')) {
      draw(item, part, button.getAttribute('aria-expanded') !== 'true');
      return item.querySelector('[data-plus]').focus({ preventScroll: true });
    }
    if (button.hasAttribute('data-minus')) {
      draw(item, part, false, button.getAttribute('aria-pressed') !== 'true');
      return item.querySelector('[data-minus]').focus({ preventScroll: true });
    }
    const { put, chip } = button.dataset;
    if (put !== undefined) {
      part.chords.push(grChords.list()[put]);
      save();
      draw(item, part, true);
      return item.querySelector(`[data-put="${put}"]`).focus({ preventScroll: true });
    }
    if (chip !== undefined) {
      if (item.querySelector('[data-minus]').getAttribute('aria-pressed') === 'true') {
        part.chords.splice(chip, 1);
        save();
        return draw(item, part, false, true);
      }
      return grChords.open(part.chords[chip], () => {
        part.chords.splice(chip, 1);
        save();
        draw(item, part);
      });
    }
    if (part.chords.length && !confirm(`Прибрати «${part.name}» разом з акордами?`)) return;
    parts = parts.filter(p => p !== part);
    save();
    line.querySelector(`[data-id="${part.id}"]`).remove();
    item.remove();
  });

  parts.forEach(p => { dot(p); card(p); });
})();
