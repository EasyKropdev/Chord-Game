// Кабінет: вхід, реєстрація за кодом запрошення, екрани учня / вчителя / батьків
import { auth, db } from './firebase-config.js';
import {
  GoogleAuthProvider, signInWithPopup, signInWithEmailAndPassword,
  createUserWithEmailAndPassword, signOut, onAuthStateChanged
} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js';
import {
  doc, collection, getDoc, getDocs, setDoc, addDoc, query, where, orderBy,
  runTransaction, writeBatch, arrayUnion, serverTimestamp
} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js';

const root = document.getElementById('cabinet');
const title = document.getElementById('cabTitle');
const ROLES = { student: 'Учень', teacher: 'Вчитель', parent: 'Батьки' };
const MODES = { hearts: '5 сердечок', pauses: 'Паузи', tonic: 'Тоніка', rhythm: 'Ритм' };

const esc = v => String(v ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const $ = (sel, el = root) => el.querySelector(sel);
const date = ts => ts ? ts.toDate().toLocaleDateString('uk-UA') : '';

// без схожих символів 0/O та 1/I
function randomCode(length) {
  const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  return Array.from(crypto.getRandomValues(new Uint8Array(length)), b => abc[b % abc.length]).join('');
}
const cleanCode = v => v.toUpperCase().replace(/[^A-Z0-9_-]/g, '');

function errorText(e) {
  const map = {
    'auth/invalid-credential': 'Невірний email або пароль.',
    'auth/email-already-in-use': 'Такий email уже зареєстрований.',
    'auth/weak-password': 'Пароль має містити щонайменше 6 символів.',
    'auth/invalid-email': 'Некоректний email.',
    'auth/popup-closed-by-user': 'Вікно входу закрито до завершення.',
    'auth/popup-blocked': 'Браузер заблокував вікно входу.',
    'auth/unauthorized-domain': 'Цей домен не додано до Authorized domains у Firebase.',
    'permission-denied': 'Немає доступу. Перевір код або Firestore Rules.'
  };
  return map[e.code] || e.message;
}

// виконує дію, блокує кнопку і показує помилку під формою
async function run(button, action) {
  const out = $('.cab-msg');
  if (out) out.textContent = '';
  if (button) button.disabled = true;
  try { await action(); }
  catch (e) {
    console.error(e);
    if (out) out.textContent = errorText(e);
  }
  if (button) button.disabled = false;
}

// ---------- Вхід ----------
function showLogin() {
  title.textContent = 'Вхід у кабінет';
  root.innerHTML = `
    <div class="card">
      <button type="button" id="google">Увійти через Google</button>
      <p class="muted center">або за email</p>
      <form id="emailForm">
        <input name="email" type="email" placeholder="Email" autocomplete="email" required>
        <input name="password" type="password" placeholder="Пароль" autocomplete="current-password" minlength="6" required>
        <button class="primary" value="in">Увійти</button>
        <button value="up">Створити акаунт</button>
      </form>
      <p class="cab-msg" role="alert"></p>
    </div>`;
  $('#google').onclick = e => run(e.currentTarget, () => signInWithPopup(auth, new GoogleAuthProvider()));
  $('#emailForm').onsubmit = e => {
    e.preventDefault();
    const { email, password } = e.target.elements;
    const signUp = e.submitter?.value === 'up';
    run(e.submitter, () => (signUp ? createUserWithEmailAndPassword : signInWithEmailAndPassword)(auth, email.value, password.value));
  };
}

// ---------- Перший вхід: код запрошення ----------
function showInvite(user) {
  title.textContent = 'Код запрошення';
  root.innerHTML = `
    <div class="card">
      <form id="inviteForm">
        <input name="fullname" placeholder="Ім'я та прізвище" maxlength="80" value="${esc(user.displayName)}" required>
        <input name="code" placeholder="Код запрошення" autocapitalize="characters" autocomplete="off" required>
        <button class="primary">Підтвердити</button>
      </form>
      <p class="cab-msg" role="alert"></p>
      <button type="button" id="logout">Вийти</button>
    </div>`;
  $('#logout').onclick = () => signOut(auth);
  $('#inviteForm').onsubmit = e => {
    e.preventDefault();
    const { fullname, code } = e.target.elements;
    run(e.submitter, async () => {
      await register(user, fullname.value.trim(), cleanCode(code.value));
      await render(user);
    });
  };
}

async function register(user, name, code) {
  if (!code || !name) throw new Error('Заповни ім\'я та код.');
  await runTransaction(db, async tx => {
    const inviteRef = doc(db, 'invites', code);
    const invite = await tx.get(inviteRef);
    if (!invite.exists() || invite.data().used !== false) throw new Error('Код недійсний або вже використаний.');
    const { role } = invite.data();
    let studentCode = '';
    if (role === 'student') {
      studentCode = randomCode(6);
      if ((await tx.get(doc(db, 'studentCodes', studentCode))).exists()) throw new Error('Спробуй ще раз.');
      tx.set(doc(db, 'studentCodes', studentCode), { uid: user.uid });
    }
    tx.update(inviteRef, { used: true, usedBy: user.uid, usedAt: serverTimestamp() });
    tx.set(doc(db, 'users', user.uid), {
      uid: user.uid, email: user.email, name, role, studentCode,
      linkedStudentIds: [], progress: {}, inviteCode: code, createdAt: serverTimestamp()
    });
  });
}

// ---------- Спільні блоки ----------
function progressHtml(progress = {}) {
  return `<ul class="stats">${Object.entries(MODES).map(([key, label]) => {
    const { attempts = 0, correct = 0, updatedAt } = progress[key] || {};
    const value = key === 'pauses' ? `${attempts}` : `${correct} / ${attempts}`;
    const percent = attempts && key !== 'pauses' ? Math.round(correct / attempts * 100) : 0;
    return `<li><span>${label}</span><b>${value}</b>
      <i style="--p:${percent}%"></i><small class="muted">${date(updatedAt)}</small></li>`;
  }).join('')}</ul>`;
}

async function commentsHtml(studentId) {
  const snap = await getDocs(query(collection(db, 'users', studentId, 'comments'), orderBy('createdAt', 'desc')));
  if (snap.empty) return '<p class="muted">Коментарів поки немає.</p>';
  return snap.docs.map(d => {
    const c = d.data();
    return `<div class="comment">
      ${c.grade ? `<span class="pill">${esc(c.grade)}</span>` : ''}
      <p>${esc(c.text)}</p>
      <small class="muted">${esc(c.teacherName)} · ${date(c.createdAt)}</small>
    </div>`;
  }).join('');
}

const head = me => `
  <div class="card">
    <div class="row-between">
      <div><b>${esc(me.name)}</b><p class="muted">${esc(me.email)}</p></div>
      <span class="pill">${ROLES[me.role]}</span>
    </div>
    <button type="button" id="logout">Вийти</button>
  </div>`;

// ---------- Учень ----------
async function showStudent(me) {
  root.innerHTML = `${head(me)}
    <div class="card tint">
      <p class="muted">Твій код для батьків</p>
      <p class="code">${esc(me.studentCode)}</p>
    </div>
    <div class="card"><h2>Мій прогрес</h2>${progressHtml(me.progress)}</div>
    <div class="card"><h2>Оцінки та коментарі</h2>${await commentsHtml(me.uid)}</div>`;
}

// ---------- Вчитель ----------
async function showTeacher(me) {
  const snap = await getDocs(query(collection(db, 'users'), where('role', '==', 'student')));
  const students = snap.docs.map(d => d.data()).sort((a, b) => a.name.localeCompare(b.name, 'uk'));
  root.innerHTML = `${head(me)}
    <div class="card">
      <h2>Новий код запрошення</h2>
      <form id="newInvite">
        <select name="role">${Object.entries(ROLES).reverse().map(([k, v]) => `<option value="${k}"${k === 'student' ? ' selected' : ''}>${v}</option>`).join('')}</select>
        <button class="primary">Згенерувати</button>
      </form>
      <p class="code" id="inviteOut" aria-live="polite"></p>
      <p class="cab-msg" role="alert"></p>
    </div>
    <div class="card">
      <h2>Учні · ${students.length}</h2>
      <div class="list">${students.map(s => `<button type="button" data-id="${esc(s.uid)}">${esc(s.name)}</button>`).join('') || '<p class="muted">Учнів ще немає.</p>'}</div>
    </div>
    <div id="detail"></div>`;

  $('#newInvite').onsubmit = e => {
    e.preventDefault();
    run(e.submitter, async () => {
      const code = randomCode(10);
      await setDoc(doc(db, 'invites', code), {
        role: e.target.elements.role.value, used: false, createdBy: me.uid, createdAt: serverTimestamp()
      });
      $('#inviteOut').textContent = code;
    });
  };
  root.querySelectorAll('[data-id]').forEach(b => {
    b.onclick = () => run(b, () => showDetail(me, students.find(s => s.uid === b.dataset.id)));
  });
}

async function showDetail(me, student) {
  const box = $('#detail');
  box.innerHTML = `
    <div class="card">
      <h2>${esc(student.name)}</h2>
      <p class="muted">${esc(student.email)} · код ${esc(student.studentCode)}</p>
      ${progressHtml(student.progress)}
      <form id="commentForm">
        <input name="grade" placeholder="Оцінка (необов'язково)" maxlength="20">
        <textarea name="text" placeholder="Коментар" rows="3" maxlength="2000" required></textarea>
        <button class="primary">Надіслати</button>
      </form>
      <p class="cab-msg" role="alert"></p>
      ${await commentsHtml(student.uid)}
    </div>`;
  $('#commentForm', box).onsubmit = e => {
    e.preventDefault();
    const { grade, text } = e.target.elements;
    run(e.submitter, async () => {
      await addDoc(collection(db, 'users', student.uid, 'comments'), {
        text: text.value.trim(), grade: grade.value.trim(),
        teacherId: me.uid, teacherName: me.name, createdAt: serverTimestamp()
      });
      await showDetail(me, student);
    });
  };
  box.scrollIntoView({ behavior: 'smooth' });
}

// ---------- Батьки (лише перегляд) ----------
async function showParent(me) {
  const children = await Promise.all((me.linkedStudentIds || []).map(async id => {
    try {
      const snap = await getDoc(doc(db, 'users', id));
      if (!snap.exists()) return '';
      const child = snap.data();
      return `<div class="card"><h2>${esc(child.name)}</h2>${progressHtml(child.progress)}${await commentsHtml(id)}</div>`;
    } catch (e) { return ''; }
  }));
  root.innerHTML = `${head(me)}
    <div class="card">
      <h2>Прив'язати дитину</h2>
      <form id="linkForm">
        <input name="code" placeholder="Код учня" maxlength="6" autocapitalize="characters" autocomplete="off" required>
        <button class="primary">Прив'язати</button>
      </form>
      <p class="cab-msg" role="alert"></p>
    </div>
    ${children.join('')}`;
  $('#linkForm').onsubmit = e => {
    e.preventDefault();
    const code = cleanCode(e.target.elements.code.value);
    run(e.submitter, async () => {
      const found = code && await getDoc(doc(db, 'studentCodes', code));
      if (!found || !found.exists()) throw new Error('Учня з таким кодом не знайдено.');
      const studentId = found.data().uid;
      if (me.linkedStudentIds.includes(studentId)) throw new Error('Цю дитину вже прив\'язано.');
      const batch = writeBatch(db);
      batch.set(doc(db, 'users', studentId, 'parents', me.uid), { code, createdAt: serverTimestamp() });
      batch.update(doc(db, 'users', me.uid), { linkedStudentIds: arrayUnion(studentId) });
      await batch.commit();
      await render(auth.currentUser);
    });
  };
}

// ---------- Маршрутизація ----------
async function render(user) {
  if (!user) return showLogin();
  try {
    const snap = await getDoc(doc(db, 'users', user.uid));
    if (!snap.exists()) return showInvite(user);
    const me = snap.data();
    title.textContent = { student: 'Кабінет учня', teacher: 'Кабінет вчителя', parent: 'Кабінет батьків' }[me.role];
    await { student: showStudent, teacher: showTeacher, parent: showParent }[me.role](me);
    $('#logout').onclick = () => signOut(auth);
  } catch (e) {
    console.error(e);
    root.innerHTML = `<div class="card"><p class="cab-msg">${esc(errorText(e))}</p><button type="button" id="logout">Вийти</button></div>`;
    $('#logout').onclick = () => signOut(auth);
  }
}

onAuthStateChanged(auth, render);
