import { initializeApp, type FirebaseApp } from 'firebase/app';
import {
  getAuth,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  type Auth,
  type User as FirebaseUser,
} from 'firebase/auth';
import { doc, getDoc, getDocFromServer, getFirestore, type Firestore } from 'firebase/firestore';

const env = import.meta.env;
const apiKey = env.VITE_FIREBASE_API_KEY;
const projectId = env.VITE_FIREBASE_PROJECT_ID;

export const isFirebaseConfigured = Boolean(apiKey && projectId);

let appInstance: FirebaseApp | null = null;
let authInstance: Auth | null = null;
let dbInstance: Firestore | null = null;

if (isFirebaseConfigured) {
  appInstance = initializeApp({
    apiKey,
    authDomain: env.VITE_FIREBASE_AUTH_DOMAIN || `${projectId}.firebaseapp.com`,
    projectId,
    storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET,
    messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID,
    appId: env.VITE_FIREBASE_APP_ID,
  });
  authInstance = getAuth(appInstance);
  dbInstance = env.VITE_FIREBASE_DATABASE_ID
    ? getFirestore(appInstance, env.VITE_FIREBASE_DATABASE_ID)
    : getFirestore(appInstance);
}

export const firebaseApp = appInstance;
export const firebaseAuth = authInstance;
export const firebaseDb = dbInstance;

export const isFcmConfigured = Boolean(isFirebaseConfigured && env.VITE_FIREBASE_VAPID_KEY);

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: authInstance?.currentUser?.uid,
      email: authInstance?.currentUser?.email,
      emailVerified: authInstance?.currentUser?.emailVerified,
      isAnonymous: authInstance?.currentUser?.isAnonymous,
      tenantId: authInstance?.currentUser?.tenantId,
      providerInfo:
        authInstance?.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

let connectionCheckPromise: Promise<boolean> | null = null;

export function testFirestoreConnection(): Promise<boolean> {
  if (!dbInstance) return Promise.resolve(false);
  if (connectionCheckPromise) return connectionCheckPromise;
  connectionCheckPromise = (async () => {
    try {
      await getDocFromServer(doc(dbInstance, 'test', 'connection'));
      return true;
    } catch (error) {
      if (error instanceof Error && error.message.includes('the client is offline')) {
        console.error('Please check your Firebase configuration.');
        return false;
      }
      // Permission denied on test/connection still confirms network reachability to Firestore
      return true;
    }
  })();
  return connectionCheckPromise;
}

if (isFirebaseConfigured) {
  void testFirestoreConnection();
}

export async function verifyFirebaseAdminRole(
  fbUser: FirebaseUser
): Promise<'owner' | 'admin' | 'user'> {
  if (!dbInstance || !fbUser.emailVerified) return 'user';
  try {
    const adminSnap = await getDoc(doc(dbInstance, 'admins', fbUser.uid));
    if (adminSnap.exists()) {
      const data = adminSnap.data();
      return data?.isOwner === true ? 'owner' : 'admin';
    }
    return 'user';
  } catch (error) {
    // Ordinary users without admin marker documents get permission-denied; treat safely as 'user'
    const msg = error instanceof Error ? error.message.toLowerCase() : '';
    if (msg.includes('permission') || msg.includes('insufficient')) {
      return 'user';
    }
    handleFirestoreError(error, OperationType.GET, `admins/${fbUser.uid}`);
  }
}

export function subscribeFirebaseAuth(callback: (user: FirebaseUser | null) => void) {
  if (!authInstance) return () => undefined;
  return onAuthStateChanged(authInstance, callback);
}

export async function firebaseEmailSignUp(email: string, password: string) {
  if (!authInstance) throw new Error('Firebase is not configured yet.');
  return createUserWithEmailAndPassword(authInstance, email, password);
}

export async function firebaseEmailSignIn(email: string, password: string) {
  if (!authInstance) throw new Error('Firebase is not configured yet.');
  return signInWithEmailAndPassword(authInstance, email, password);
}

export async function firebaseResetPassword(email: string) {
  if (!authInstance) throw new Error('Firebase is not configured yet.');
  return sendPasswordResetEmail(authInstance, email);
}

export async function firebaseSignOutUser() {
  if (!authInstance) return;
  return signOut(authInstance);
}
