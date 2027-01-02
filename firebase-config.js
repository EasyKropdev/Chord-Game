// Ініціалізація Firebase (Modular SDK через CDN)
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js';
import { getAuth } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js';
import { getFirestore } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js';

const firebaseConfig = {
  apiKey: "AIzaSyAeCu4CrHaVubAENO47YtBbeypLZcGUEdo",
  // Якщо вхід через Google не працює, замінити на "guitarlab-af7f5.firebaseapp.com"
  authDomain: "https://firebaseapp.com",
  projectId: "guitarlab-af7f5",
  storageBucket: "guitarlab-af7f5.firebasestorage.app",
  messagingSenderId: "717274047114",
  appId: "1:717274847114:web:6d01987fbbaf4c3a395a73",
  measurementId: "G-2E3SKD5BFP"
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
