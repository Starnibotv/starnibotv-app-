import {
  deleteDoc,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import {
  firebaseAuth,
  firebaseDb,
  handleFirestoreError,
  isFirebaseConfigured,
  OperationType,
} from './firebase';
import type { MatchAdmin, StreamAccessResponse } from '../types';

export interface FirestoreSyncStatus {
  configured: boolean;
  authenticated: boolean;
  label: string;
}

export function getFirestoreSyncStatus(): FirestoreSyncStatus {
  if (!isFirebaseConfigured || !firebaseDb) {
    return {
      configured: false,
      authenticated: false,
      label: 'Server Storage Active · Configure VITE_FIREBASE_* keys to mirror to Firestore',
    };
  }
  const signedIn = Boolean(firebaseAuth?.currentUser);
  return {
    configured: true,
    authenticated: signedIn,
    label: signedIn
      ? 'Connected to Firebase Firestore (Live Sync)'
      : 'Firebase Configured · Sign in with Firebase Auth to write to Firestore',
  };
}

/**
 * Mirrors public match metadata to /matches/{matchId} (NEVER includes streamUrl)
 * and protected stream info to /streams/{matchId} obeying firestore.rules.
 */
export async function syncStreamToFirestore(match: MatchAdmin): Promise<boolean> {
  if (!isFirebaseConfigured || !firebaseDb || !firebaseAuth?.currentUser) {
    return false;
  }

  const matchPath = `matches/${match.id}`;
  const streamPath = `streams/${match.id}`;

  const matchPayload: Record<string, unknown> = {
    matchName: (match.matchName || `${match.homeTeam} vs ${match.awayTeam}`).slice(0, 140),
    homeTeam: match.homeTeam.slice(0, 80),
    awayTeam: match.awayTeam.slice(0, 80),
    leagueId: match.leagueId.slice(0, 128),
    leagueName: match.leagueName.slice(0, 100),
    kickoffAt: match.kickoffAt,
    venue: (match.venue || '').slice(0, 120),
    status: match.status,
    accessTier: match.accessTier,
    hasStream: Boolean(match.streamUrl),
    streamType: match.streamUrl ? match.streamType || 'hls' : 'hls',
    featured: Boolean(match.featured),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(firebaseDb, 'matches', match.id), matchPayload, { merge: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, matchPath);
  }

  if (match.streamUrl && match.streamType) {
    const streamPayload = {
      matchId: match.id.slice(0, 128),
      matchName: (match.matchName || `${match.homeTeam} vs ${match.awayTeam}`).slice(0, 140),
      homeTeam: match.homeTeam.slice(0, 80),
      awayTeam: match.awayTeam.slice(0, 80),
      leagueId: match.leagueId.slice(0, 128),
      type: match.streamType,
      url: match.streamUrl.slice(0, 600),
      accessTier: match.accessTier,
      status: match.status,
      authorizedSourceNote: (match.authorizedSourceNote || '').slice(0, 200),
      updatedAt: serverTimestamp(),
    };
    try {
      await setDoc(doc(firebaseDb, 'streams', match.id), streamPayload);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, streamPath);
    }
  } else {
    try {
      await deleteDoc(doc(firebaseDb, 'streams', match.id));
    } catch (error) {
      // Deleting a doc that might not exist is safe to ignore on rules permitting admin delete
      const msg = error instanceof Error ? error.message : String(error);
      if (!msg.includes('not-found')) {
        handleFirestoreError(error, OperationType.DELETE, streamPath);
      }
    }
  }

  return true;
}

export async function removeStreamFromFirestore(
  matchId: string,
  mode: 'delete' | 'clear' = 'delete'
): Promise<boolean> {
  if (!isFirebaseConfigured || !firebaseDb || !firebaseAuth?.currentUser) {
    return false;
  }

  try {
    await deleteDoc(doc(firebaseDb, 'streams', matchId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `streams/${matchId}`);
  }

  if (mode === 'delete') {
    try {
      await deleteDoc(doc(firebaseDb, 'matches', matchId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `matches/${matchId}`);
    }
  } else {
    try {
      await setDoc(
        doc(firebaseDb, 'matches', matchId),
        { hasStream: false, updatedAt: serverTimestamp() },
        { merge: true }
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `matches/${matchId}`);
    }
  }

  return true;
}

export async function fetchStreamFromFirestore(
  matchId: string
): Promise<StreamAccessResponse | null> {
  if (!isFirebaseConfigured || !firebaseDb) return null;
  const streamPath = `streams/${matchId}`;
  try {
    const snap = await getDoc(doc(firebaseDb, 'streams', matchId));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      matchId,
      streamType: (data.type as StreamAccessResponse['streamType']) || 'hls',
      streamUrl: String(data.url || ''),
      authorizedSourceNote: String(data.authorizedSourceNote || ''),
      accessTier: (data.accessTier as StreamAccessResponse['accessTier']) || 'free',
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, streamPath);
  }
}
