import { initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  User,
  createUserWithEmailAndPassword,
  getAuth,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from 'firebase/auth';
import {
  doc,
  enableNetwork,
  getDoc,
  getDocFromCache,
  getFirestore,
  initializeFirestore,
  onSnapshot,
  persistentLocalCache,
  persistentMultipleTabManager,
  serverTimestamp,
  setDoc,
  setLogLevel,
  updateDoc,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { PlayerSaveData } from '../types/game';
import { mergeProgressWithAccount } from './accountLogic';
import {
  FirestoreReconnectMonitor,
  getReconnectBackoffDelayMs,
  isTransientFirestoreNetworkError,
} from './firestoreResilience';
import { getLevelFromXp } from './storage';

// Suppress verbose @firebase/firestore WebChannelConnection transport warnings on 5G drops;
// genuine outages > 10s are logged once by FirestoreReconnectMonitor below.
setLogLevel('silent');

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);

function createFirestoreClient() {
  try {
    return initializeFirestore(
      app,
      {
        localCache: persistentLocalCache({
          tabManager: persistentMultipleTabManager(),
        }),
        experimentalAutoDetectLongPolling: true,
      },
      firebaseConfig.firestoreDatabaseId
    );
  } catch {
    return getFirestore(app, firebaseConfig.firestoreDatabaseId);
  }
}

export const db = createFirestoreClient();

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
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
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

const reconnectMonitor = new FirestoreReconnectMonitor({
  thresholdMs: 10_000,
});

let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
let reconnectAttempt = 0;
let pendingCloudSave: { uid: string; email: string; saveData: PlayerSaveData } | null = null;
let activeLobbyListenCount = 0;

export function getActiveLobbyListenCount(): number {
  return activeLobbyListenCount;
}

export function isFirestoreNetworkOffline(): boolean {
  return reconnectMonitor.isOffline();
}

function clearReconnectTimer() {
  if (reconnectTimer !== null) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }
}

async function flushPendingCloudSave() {
  if (!pendingCloudSave) return;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
  const queued = pendingCloudSave;
  if (auth.currentUser?.uid !== queued.uid) {
    pendingCloudSave = null;
    return;
  }
  pendingCloudSave = null;
  await saveAccountProgressToFirestore(queued.uid, queued.email, queued.saveData).catch(() => {});
}

async function attemptBackgroundReconnect() {
  clearReconnectTimer();
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    scheduleBackgroundReconnect();
    return;
  }

  try {
    await enableNetwork(db);
    reconnectAttempt = 0;
    reconnectMonitor.reportOnline();
    await flushPendingCloudSave();
  } catch (error) {
    if (isTransientFirestoreNetworkError(error)) {
      reconnectAttempt += 1;
      scheduleBackgroundReconnect();
    }
  }
}

function scheduleBackgroundReconnect() {
  if (reconnectTimer !== null) return;
  const delay = getReconnectBackoffDelayMs(reconnectAttempt);
  reconnectTimer = setTimeout(() => {
    reconnectTimer = null;
    void attemptBackgroundReconnect();
  }, delay);
}

function enterSilentOfflineRecovery() {
  reconnectMonitor.reportOffline();
  scheduleBackgroundReconnect();
}

if (typeof window !== 'undefined') {
  window.addEventListener('offline', () => {
    enterSilentOfflineRecovery();
  });

  window.addEventListener('online', () => {
    reconnectAttempt = 0;
    void attemptBackgroundReconnect();
  });

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    enterSilentOfflineRecovery();
  }
}

function buildPrivatePayload(
  uid: string,
  email: string,
  saveData: PlayerSaveData,
  isCreate: boolean
) {
  const safeName = (saveData.playerName || 'Player123').trim().slice(0, 20) || 'Player123';
  const base: Record<string, unknown> = {
    ownerId: uid,
    playerName: safeName,
    email: email.trim().toLowerCase().slice(0, 120),
    bcoins: Math.max(0, Math.floor(saveData.bcoins)),
    xp: Math.max(0, Math.floor(saveData.xp)),
    hasPremiumPass: Boolean(saveData.hasPremiumPass),
    isDev: Boolean(saveData.isDev),
    chestsOpened: Math.max(0, Math.floor(saveData.chestsOpened)),
    midgardBossKills: Math.max(0, Math.floor(saveData.midgardBossKills)),
    shotgunElims: Math.max(0, Math.floor(saveData.shotgunElims)),
    midgardClaimed: Boolean(saveData.midgardClaimed),
    equippedSkin: saveData.equippedSkin.slice(0, 64),
    equippedBackBling: saveData.equippedBackBling.slice(0, 64),
    equippedPickaxe: saveData.equippedPickaxe.slice(0, 64),
    equippedGlider: saveData.equippedGlider.slice(0, 64),
    equippedWrap: saveData.equippedWrap.slice(0, 64),
    equippedEmote: saveData.equippedEmote.slice(0, 64),
    equippedSpray: saveData.equippedSpray.slice(0, 64),
    ownedCosmetics: saveData.ownedCosmetics.slice(0, 250),
    claimedFreeTiers: saveData.claimedFreeTiers.slice(0, 110),
    claimedPremiumTiers: saveData.claimedPremiumTiers.slice(0, 110),
    goldBoomDrops: saveData.goldBoomDrops.slice(0, 50),
    completedQuests: saveData.completedQuests.slice(0, 100),
    questProgress: saveData.questProgress ?? {},
    stats: {
      matches: Math.max(0, Math.floor(saveData.stats.matches)),
      wins: Math.max(0, Math.floor(saveData.stats.wins)),
      eliminations: Math.max(0, Math.floor(saveData.stats.eliminations)),
      top10: Math.max(0, Math.floor(saveData.stats.top10)),
    },
    voiceSettings: saveData.voiceSettings,
    settings: saveData.settings,
    friends: saveData.friends.slice(0, 100),
    updatedAt: serverTimestamp(),
  };

  if (isCreate) {
    base.createdAt = serverTimestamp();
  }
  return base;
}

export async function loadAccountProgressFromFirestore(
  uid: string
): Promise<Partial<PlayerSaveData> | null> {
  const path = `users/${uid}/private/account`;
  const privateRef = doc(db, 'users', uid, 'private', 'account');

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    enterSilentOfflineRecovery();
    try {
      const cached = await getDocFromCache(privateRef);
      return cached.exists() ? (cached.data() as Partial<PlayerSaveData>) : null;
    } catch {
      return null;
    }
  }

  try {
    const snap = await getDoc(privateRef);
    if (!snap.metadata.fromCache) {
      reconnectMonitor.reportOnline();
    }
    if (!snap.exists()) return null;
    return snap.data() as Partial<PlayerSaveData>;
  } catch (error) {
    if (isTransientFirestoreNetworkError(error)) {
      enterSilentOfflineRecovery();
      try {
        const cached = await getDocFromCache(privateRef);
        return cached.exists() ? (cached.data() as Partial<PlayerSaveData>) : null;
      } catch {
        return null;
      }
    }
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveAccountProgressToFirestore(
  uid: string,
  email: string,
  saveData: PlayerSaveData
): Promise<void> {
  const privatePath = `users/${uid}/private/account`;
  const publicPath = `users/${uid}/public/profile`;
  const privateRef = doc(db, 'users', uid, 'private', 'account');
  const publicRef = doc(db, 'users', uid, 'public', 'profile');
  const lvl = Math.max(0, Math.min(100, Math.floor(getLevelFromXp(saveData.xp).level)));
  const safeName = (saveData.playerName || 'Player123').trim().slice(0, 20) || 'Player123';

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    pendingCloudSave = { uid, email, saveData };
    enterSilentOfflineRecovery();
    return;
  }

  try {
    const existingSnap = await getDoc(privateRef);
    if (existingSnap.exists()) {
      await updateDoc(privateRef, buildPrivatePayload(uid, email, saveData, false));
    } else {
      await setDoc(privateRef, buildPrivatePayload(uid, email, saveData, true));
    }
    reconnectMonitor.reportOnline();
  } catch (error) {
    if (isTransientFirestoreNetworkError(error)) {
      pendingCloudSave = { uid, email, saveData };
      enterSilentOfflineRecovery();
      return;
    }
    handleFirestoreError(error, OperationType.WRITE, privatePath);
  }

  try {
    await setDoc(publicRef, {
      ownerId: uid,
      playerName: safeName,
      level: lvl,
      equippedSkin: saveData.equippedSkin.slice(0, 64),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    if (isTransientFirestoreNetworkError(error)) {
      pendingCloudSave = { uid, email, saveData };
      enterSilentOfflineRecovery();
      return;
    }
    handleFirestoreError(error, OperationType.WRITE, publicPath);
  }
}

export function subscribeLobbyAccountListen(
  uid: string,
  onRemoteUpdate: (cloudData: Partial<PlayerSaveData>) => void
): () => void {
  const privateRef = doc(db, 'users', uid, 'private', 'account');
  let disposed = false;
  activeLobbyListenCount += 1;

  const unsubscribeSnapshot = onSnapshot(
    privateRef,
    { includeMetadataChanges: true },
    (snapshot) => {
      if (disposed) return;
      if (snapshot.metadata.fromCache) {
        if (typeof navigator !== 'undefined' && navigator.onLine === false) {
          enterSilentOfflineRecovery();
        }
      } else {
        reconnectMonitor.reportOnline();
      }
      if (snapshot.exists() && !snapshot.metadata.hasPendingWrites) {
        onRemoteUpdate(snapshot.data() as Partial<PlayerSaveData>);
      }
    },
    (error) => {
      if (disposed) return;
      if (isTransientFirestoreNetworkError(error)) {
        enterSilentOfflineRecovery();
        return;
      }
      if (auth.currentUser?.uid === uid) {
        try {
          handleFirestoreError(error, OperationType.GET, `users/${uid}/private/account`);
        } catch {
          // Keep lobby alive without crashing on snapshot error callbacks
        }
      }
    }
  );

  return () => {
    if (disposed) return;
    disposed = true;
    activeLobbyListenCount = Math.max(0, activeLobbyListenCount - 1);
    unsubscribeSnapshot();
  };
}

export type AccountSaveResult =
  | { kind: 'cloud_saved'; mergedSave: PlayerSaveData; user: User }
  | { kind: 'local_fallback_provider_disabled'; mergedSave: PlayerSaveData }
  | { kind: 'error'; message: string };

export async function registerOrSaveEmailAccount(
  name: string,
  email: string,
  password: string,
  currentSave: PlayerSaveData
): Promise<AccountSaveResult> {
  const cleanEmail = email.trim().toLowerCase();
  const cleanName = name.trim().slice(0, 15);

  try {
    let user: User;
    if (auth.currentUser && auth.currentUser.email?.toLowerCase() === cleanEmail) {
      user = auth.currentUser;
    } else {
      try {
        const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
        user = cred.user;
      } catch (err: unknown) {
        const code = (err as { code?: string })?.code ?? '';
        if (code === 'auth/email-already-in-use') {
          const signInCred = await signInWithEmailAndPassword(auth, cleanEmail, password);
          user = signInCred.user;
        } else {
          throw err;
        }
      }
    }

    if (cleanName && user.displayName !== cleanName) {
      await updateProfile(user, { displayName: cleanName }).catch(() => {});
    }

    const cloudData = await loadAccountProgressFromFirestore(user.uid);
    const mergedSave = mergeProgressWithAccount(currentSave, cloudData, {
      playerName: cleanName,
      email: cleanEmail,
      syncMode: 'cloud',
      uid: user.uid,
      savedAt: Date.now(),
    });

    await saveAccountProgressToFirestore(user.uid, cleanEmail, mergedSave);
    return { kind: 'cloud_saved', mergedSave, user };
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code ?? '';
    if (
      code === 'auth/operation-not-allowed' ||
      code === 'auth/admin-restricted-operation'
    ) {
      // Email/Password provider is not yet enabled in Firebase Console:
      // preserve 100% of current progress locally with non-secret account metadata.
      const mergedSave = mergeProgressWithAccount(currentSave, null, {
        playerName: cleanName,
        email: cleanEmail,
        syncMode: 'local',
        savedAt: Date.now(),
      });
      return { kind: 'local_fallback_provider_disabled', mergedSave };
    }
    if (code === 'auth/wrong-password' || code === 'auth/invalid-credential') {
      return {
        kind: 'error',
        message: 'Este email já está cadastrado e a senha informada não confere.',
      };
    }
    if (code === 'auth/weak-password') {
      return {
        kind: 'error',
        message: 'A senha precisa ter pelo menos 6 caracteres.',
      };
    }
    if (code === 'auth/invalid-email') {
      return {
        kind: 'error',
        message: 'Email inválido. Verifique e tente novamente.',
      };
    }
    return {
      kind: 'error',
      message: err instanceof Error ? err.message : 'Erro ao salvar a conta.',
    };
  }
}

export async function linkOrSignInWithGoogle(
  currentSave: PlayerSaveData
): Promise<AccountSaveResult> {
  try {
    const provider = new GoogleAuthProvider();
    const cred = await signInWithPopup(auth, provider);
    const user = cred.user;
    const email = (user.email ?? '').toLowerCase();
    const displayName = (user.displayName ?? currentSave.playerName).slice(0, 15);
    const cloudData = await loadAccountProgressFromFirestore(user.uid);
    const mergedSave = mergeProgressWithAccount(currentSave, cloudData, {
      playerName: displayName,
      email,
      syncMode: 'cloud',
      uid: user.uid,
      savedAt: Date.now(),
    });
    await saveAccountProgressToFirestore(user.uid, email, mergedSave);
    return { kind: 'cloud_saved', mergedSave, user };
  } catch (err: unknown) {
    return {
      kind: 'error',
      message: err instanceof Error ? err.message : 'Não foi possível entrar com o Google.',
    };
  }
}

export async function signOutFirebaseAccount(): Promise<void> {
  await signOut(auth);
}

export function subscribeAuthState(cb: (user: User | null) => void): () => void {
  return onAuthStateChanged(auth, cb);
}
