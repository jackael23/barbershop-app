import { initializeApp, type FirebaseOptions } from 'firebase/app';
import { GoogleAuthProvider, getAuth, onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import { collection, doc, getDoc, getFirestore, onSnapshot, query, runTransaction, serverTimestamp, where as whereEq } from 'firebase/firestore';
import { SERVER_TIME, type Backend, type Data } from './backend';

const out = (d: Data) => Object.fromEntries(Object.entries(d).map(([k, v]) => [k, v === SERVER_TIME ? serverTimestamp() : v]));

export function firebaseBackend(config: FirebaseOptions): Backend {
  const app = initializeApp(config);
  const fs = getFirestore(app);
  const auth = getAuth(app);
  const fail = (e: Error) => console.error(e);
  return {
    get: async (p) => (await getDoc(doc(fs, p))).data() ?? null,
    watchDoc: (p, cb, err = fail) => onSnapshot(doc(fs, p), (s) => cb(s.data() ?? null), err),
    watchCol: (c, w, cb, err = fail) => onSnapshot(
      w ? query(collection(fs, c), whereEq(w[0], '==', w[1])) : collection(fs, c),
      (s) => cb(s.docs.map((d) => ({ ...d.data(), id: d.id }))), err),
    transact: (fn) => runTransaction(fs, (t) => fn({
      get: async (p) => (await t.get(doc(fs, p))).data() ?? null,
      set: (p, d) => { t.set(doc(fs, p), out(d)); },
      update: (p, d) => { t.update(doc(fs, p), out(d)); },
      del: (p) => { t.delete(doc(fs, p)); },
    })),
    onUser: (cb) => onAuthStateChanged(auth, (u) => cb(u ? { uid: u.uid, email: u.email ?? '' } : null)),
    signIn: async () => { await signInWithPopup(auth, new GoogleAuthProvider()); },
    signOut: () => signOut(auth),
  };
}
