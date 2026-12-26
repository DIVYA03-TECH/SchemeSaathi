import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  getAuth,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(app);

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

let googleSignInInProgress = false;

export function isGoogleSignInInProgress(): boolean {
  return googleSignInInProgress;
}

export async function signInWithGooglePopup(): Promise<{
  user: User;
  idToken: string;
}> {
  googleSignInInProgress = true;
  try {
    const result = await signInWithPopup(auth, googleProvider);
    const idToken = await result.user.getIdToken();
    if (!idToken) {
      throw new Error('Could not obtain verification token from Google.');
    }
    return { user: result.user, idToken };
  } finally {
    googleSignInInProgress = false;
  }
}

export async function getCurrentFirebaseIdToken(): Promise<string | null> {
  const current = auth.currentUser;
  if (!current) return null;
  try {
    return await current.getIdToken();
  } catch {
    return null;
  }
}

export async function signOutFirebase(): Promise<void> {
  try {
    if (auth.currentUser) {
      await signOut(auth);
    }
  } catch {
    // Ignore Firebase sign-out errors so local logout always finishes
  }
}

export function subscribeFirebaseAuthState(
  callback: (user: User | null) => void,
): () => void {
  return onAuthStateChanged(auth, callback);
}
