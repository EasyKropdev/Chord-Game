// Замок сайту: вхід, реєстрація та активація за кодом запрошення
import { auth, db } from './firebase-config.js';
import {
  GoogleAuthProvider, signInWithPopup, signInWithEmailAndPassword,
  createUserWithEmailAndPassword, signOut, onAuthStateChanged
} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js';
import { doc, getDoc, runTransaction, serverTimestamp } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js';

// без схожих символів 0/O та 1/I
export function randomCode(length) {
  const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  return Array.from(crypto.getRandomValues(new Uint8Array(length)), b => abc[b % abc.length]).join('');
}
export const cleanCode = v => v.toUpperCase().replace(/[^A-Z0-9_-]/g, '');

export function errorText(e) {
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

const page = document.documentElement;
const gate = document.createElement('div');
gate.id = 'authGate';
page.append(gate); // поза body, бо body заблоковано
const $ = sel => gate.querySelector(sel);
let busy = false; // триває реєстрація
let turn = 0;

function screen(title, html) {
  gate.innerHTML = `<div class="gate-card"><h1>${title}</h1>${html}<p class="gate-msg" role="alert"></p></div>`;
  page.dataset.auth = 'guest';
}

async function run(button, action) {
  $('.gate-msg').textContent = '';
  button.disabled = true;
  try { await action(); }
  catch (e) {
    console.error(e);
    const out = $('.gate-msg');
    if (out) out.textContent = errorText(e);
  }
  button.disabled = false;
}

const field = (name, type, label, extra = '') =>
  `<input name="${name}" type="${type}" placeholder="${label}" aria-label="${label}" ${extra} required>`;
const nameField = field('fullname', 'text', "Ім'я та прізвище", 'maxlength="80" autocomplete="name"');
const codeField = field('code', 'text', 'Код запрошення', 'autocapitalize="characters" autocomplete="off"');

function showLogin(signUp = false) {
  screen(signUp ? 'Реєстрація' : 'Вхід у Guitar Room', `
    <button type="button" id="google">Увійти через Google</button>
    <form>
      ${signUp ? nameField : ''}
      ${field('email', 'email', 'Email', 'autocomplete="email"')}
      ${field('password', 'password', 'Пароль', `minlength="6" autocomplete="${signUp ? 'new' : 'current'}-password"`)}
      ${signUp ? codeField : ''}
      <button class="primary">${signUp ? 'Зареєструватися' : 'Увійти'}</button>
    </form>
    <button type="button" id="mode">${signUp ? 'Уже маю акаунт' : 'Реєстрація за кодом запрошення'}</button>`);
  $('#mode').onclick = () => showLogin(!signUp);
  $('#google').onclick = e => run(e.currentTarget, () => signInWithPopup(auth, new GoogleAuthProvider()));
  $('form').onsubmit = e => {
    e.preventDefault();
    const f = e.target.elements;
    run(e.submitter, async () => {
      if (!signUp) return signInWithEmailAndPassword(auth, f.email.value, f.password.value);
      busy = true;
      let user;
      try {
        ({ user } = await createUserWithEmailAndPassword(auth, f.email.value, f.password.value));
        await register(user, f.fullname.value.trim(), cleanCode(f.code.value));
        location.reload();
      } catch (err) {
        if (!user) throw err;
        // акаунт уже є, а код не підійшов: лишаємось на кроці активації
        showInvite(user);
        $('.gate-msg').textContent = errorText(err);
      } finally { busy = false; }
    });
  };
}

function showInvite(user) {
  screen('Код запрошення', `
    <form>${nameField}${codeField}<button class="primary">Підтвердити</button></form>
    <button type="button" id="logout">Вийти</button>`);
  $('[name=fullname]').value = user.displayName || '';
  $('#logout').onclick = () => signOut(auth);
  $('form').onsubmit = e => {
    e.preventDefault();
    const f = e.target.elements;
    run(e.submitter, async () => {
      await register(user, f.fullname.value.trim(), cleanCode(f.code.value));
      location.reload(); // щоб кабінет і прогрес побачили новий профіль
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

async function check(user) {
  const current = ++turn;
  if (!user) return showLogin();
  page.dataset.auth = 'pending';
  try {
    const snap = await getDoc(doc(db, 'users', user.uid));
    if (current !== turn) return;
    if (!snap.exists()) return showInvite(user);
    gate.innerHTML = '';
    page.dataset.auth = 'ok';
  } catch (e) {
    if (current !== turn) return;
    console.error(e);
    screen('Не вдалося перевірити профіль', `
      <button type="button" class="primary" id="retry">Спробувати ще</button>
      <button type="button" id="logout">Вийти</button>`);
    $('.gate-msg').textContent = errorText(e);
    $('#retry').onclick = () => check(user);
    $('#logout').onclick = () => signOut(auth);
  }
}

onAuthStateChanged(auth, user => { if (!busy) check(user); });
