import type { FirebaseOptions } from 'firebase/app';

export type Data = Record<string, any>;
export type Row<T> = T & { id: string };
export const SERVER_TIME = '@@server-time';
export interface User { uid: string; email: string }
export interface Tx {
  get(path: string): Promise<Data | null>;
  set(path: string, data: Data): void;
  update(path: string, data: Data): void;
  del(path: string): void;
}
type Fail = (e: Error) => void;
export interface Backend {
  get(path: string): Promise<Data | null>;
  watchDoc(path: string, cb: (d: Data | null) => void, fail?: Fail): () => void;
  watchCol(col: string, where: [string, string] | null, cb: (rows: Row<Data>[]) => void, fail?: Fail): () => void;
  transact<T>(fn: (tx: Tx) => Promise<T>): Promise<T>;
  onUser(cb: (u: User | null) => void): () => void;
  signIn(): Promise<void>;
  signOut(): Promise<void>;
}

export let db: Backend;

/** Ibinabalik ang false kapag wala pang Firebase config. */
export async function connect(config: FirebaseOptions): Promise<boolean> {
  if (import.meta.env.MODE === 'try') {
    const [{ memoryBackend }, rules] = await Promise.all([import('../dev/memory'), import('../../firestore.rules?raw')]);
    db = memoryBackend(rules.default, { persist: true });
    return true;
  }
  if (!config.apiKey) return false;
  db = (await import('./firebase')).firebaseBackend(config);
  return true;
}
export const useBackend = (b: Backend) => { db = b; };
