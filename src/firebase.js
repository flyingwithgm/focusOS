import { initializeApp } from "firebase/app";
import { getAnalytics, isSupported as isAnalyticsSupported, logEvent } from "firebase/analytics";
import {
  GoogleAuthProvider,
  browserLocalPersistence,
  getAuth,
  getRedirectResult,
  linkWithPopup,
  linkWithRedirect,
  onAuthStateChanged,
  setPersistence,
  signInAnonymously,
  signInWithPopup,
  signInWithRedirect,
  signOut,
} from "firebase/auth";
import {
  doc,
  getDoc,
  getFirestore,
  serverTimestamp,
  setDoc,
} from "firebase/firestore";

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID,
};

const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey
  && firebaseConfig.authDomain
  && firebaseConfig.projectId
  && firebaseConfig.appId,
);

let authInstance = null;
let dbInstance = null;
let googleProviderInstance = null;
let analyticsInstance = null;

if (isFirebaseConfigured) {
  const appInstance = initializeApp(firebaseConfig);
  authInstance = getAuth(appInstance);
  dbInstance = getFirestore(appInstance);
  googleProviderInstance = new GoogleAuthProvider();
  googleProviderInstance.setCustomParameters({ prompt: "select_account" });
  if (typeof window !== "undefined" && firebaseConfig.measurementId) {
    isAnalyticsSupported().then((supported) => {
      if (supported) {
        analyticsInstance = getAnalytics(appInstance);
      }
    }).catch(() => {
      // Ignore analytics support failures.
    });
  }
  setPersistence(authInstance, browserLocalPersistence).catch(() => {
    // Keep auth usable even if persistence cannot be applied.
  });
}

function getUserStateRef(uid) {
  if (!dbInstance || !uid) return null;
  return doc(dbInstance, "focusosUsers", uid);
}

async function loadUserCloudState(uid) {
  const ref = getUserStateRef(uid);
  if (!ref) return null;
  const snapshot = await getDoc(ref);
  if (!snapshot.exists()) return null;
  return snapshot.data() || null;
}

async function saveUserCloudState(uid, payload) {
  const ref = getUserStateRef(uid);
  if (!ref) return;
  await setDoc(ref, {
    ...payload,
    updatedAtServer: serverTimestamp(),
  }, { merge: true });
}

async function signInWithGooglePopup() {
  if (!authInstance || !googleProviderInstance) throw new Error("Firebase is not configured.");
  console.log("[FIREBASE] Starting Google sign-in popup...");
  const result = await signInWithPopup(authInstance, googleProviderInstance);
  console.log("[FIREBASE] Google popup result:", { uid: result.user.uid, displayName: result.user.displayName, email: result.user.email, isAnonymous: result.user.isAnonymous });
  return result;
}

async function signInWithGoogleRedirect() {
  if (!authInstance || !googleProviderInstance) throw new Error("Firebase is not configured.");
  return signInWithRedirect(authInstance, googleProviderInstance);
}

async function upgradeAnonymousWithGoogle(user) {
  if (!authInstance || !googleProviderInstance || !user) throw new Error("Firebase is not configured.");
  return linkWithPopup(user, googleProviderInstance);
}

async function upgradeAnonymousWithGoogleRedirect(user) {
  if (!authInstance || !googleProviderInstance || !user) throw new Error("Firebase is not configured.");
  return linkWithRedirect(user, googleProviderInstance);
}

async function resolveRedirectAuthResult() {
  if (!authInstance) return null;
  return getRedirectResult(authInstance);
}

async function signInGuestUser() {
  if (!authInstance) throw new Error("Firebase is not configured.");
  console.log("[FIREBASE] Signing in as guest (anonymous)...");
  const result = await signInAnonymously(authInstance);
  console.log("[FIREBASE] Guest sign-in result:", { uid: result.user.uid, isAnonymous: result.user.isAnonymous });
  return result;
}

async function signOutUser() {
  if (!authInstance) return;
  await signOut(authInstance);
}

function trackEvent(eventName, params = {}) {
  if (!analyticsInstance) return;
  try {
    logEvent(analyticsInstance, eventName, params);
  } catch {
    // Keep analytics fire-and-forget.
  }
}

export {
  analyticsInstance as analytics,
  authInstance as auth,
  dbInstance as db,
  firebaseConfig,
  getUserStateRef,
  isFirebaseConfigured,
  loadUserCloudState,
  onAuthStateChanged,
  saveUserCloudState,
  signInGuestUser,
  signInWithGooglePopup,
  signInWithGoogleRedirect,
  signOutUser,
  trackEvent,
  upgradeAnonymousWithGoogle,
  upgradeAnonymousWithGoogleRedirect,
  resolveRedirectAuthResult,
};
