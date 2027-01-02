// Синхронізація прогресу учня. Ігри надсилають подію gr-progress { mode, ok }
import { auth, db } from './firebase-config.js';
import { onAuthStateChanged } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js';
import { doc, getDoc, updateDoc, increment, serverTimestamp } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js';

let ref = null;
let ready = false;
const queue = [];

function flush() {
  if (!ready) return;
  queue.splice(0).forEach(({ mode, ok }) => {
    if (!ref) return;
    updateDoc(ref, {
      [`progress.${mode}.attempts`]: increment(1),
      [`progress.${mode}.correct`]: increment(ok ? 1 : 0),
      [`progress.${mode}.updatedAt`]: serverTimestamp()
    }).catch(e => console.error('progress', e));
  });
}

addEventListener('gr-progress', e => {
  queue.push(e.detail);
  flush();
});

onAuthStateChanged(auth, async user => {
  ready = false;
  ref = null;
  if (user) {
    try {
      const snap = await getDoc(doc(db, 'users', user.uid));
      if (snap.data()?.role === 'student') ref = snap.ref;
    } catch (e) { console.error('progress', e); }
  }
  ready = true;
  flush();
});
