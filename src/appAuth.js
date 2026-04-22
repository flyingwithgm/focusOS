export function applyAuthIdentityToProfile(profile, user, options = {}) {
  const nextProfile = { ...(profile || {}) };
  const forceName = Boolean(options.forceName);

  if (!user) {
    nextProfile.authDisplayName = "";
    nextProfile.authEmail = "";
    nextProfile.authProvider = "";
    nextProfile.authUid = "";
    nextProfile.authPhotoUrl = "";
    return nextProfile;
  }

  const derivedName = String(
    user.displayName
      || user.email?.split("@")[0]
      || (user.isAnonymous ? "Guest Cloud" : "FocusOS User"),
  ).trim();

  const providerId = user.isAnonymous
    ? "anonymous"
    : String(user.providerData?.[0]?.providerId || "google.com");

  nextProfile.authDisplayName = derivedName;
  nextProfile.authEmail = String(user.email || "");
  nextProfile.authProvider = providerId;
  nextProfile.authUid = String(user.uid || "");
  nextProfile.authPhotoUrl = String(user.photoURL || "");

  if (
    forceName
    || !String(nextProfile.name || "").trim()
    || String(nextProfile.name || "").trim().toLowerCase() === "guest"
    || String(nextProfile.name || "").trim() === String(nextProfile.authDisplayName || "").trim()
  ) {
    nextProfile.name = derivedName;
  }

  return nextProfile;
}

export function getVisibleAuthState({ profile, authUser, authReady }) {
  const safeProfile = profile || {};
  const hasStoredIdentity = Boolean(
    safeProfile.authUid
    || safeProfile.authEmail
    || safeProfile.authDisplayName
    || safeProfile.authPhotoUrl,
  );

  const liveUser = authUser;
  const isLiveAnonymous = Boolean(liveUser?.isAnonymous || safeProfile.authProvider === "anonymous");
  const uid = String(liveUser?.uid || safeProfile.authUid || "");
  const email = String(liveUser?.email || safeProfile.authEmail || "");
  const displayName = String(
    liveUser?.displayName
    || safeProfile.authDisplayName
    || safeProfile.name
    || (isLiveAnonymous ? "Guest Cloud" : ""),
  ).trim();
  const photoUrl = String(liveUser?.photoURL || safeProfile.authPhotoUrl || "");
  const providerId = String(
    liveUser?.providerData?.[0]?.providerId
    || safeProfile.authProvider
    || (isLiveAnonymous ? "anonymous" : ""),
  );

  return {
    hasAccount: Boolean(liveUser || hasStoredIdentity),
    hasStoredIdentity,
    isAnonymous: isLiveAnonymous,
    uid,
    email,
    displayName,
    photoUrl,
    providerId,
    isRestoring: !liveUser && authReady && hasStoredIdentity,
  };
}

export function shouldUseRedirectAuth() {
  const ua = String(navigator.userAgent || "").toLowerCase();
  const isStandalone = window.matchMedia?.("(display-mode: standalone)")?.matches || window.navigator.standalone === true;
  const isMobile = /android|iphone|ipad|ipod|mobile/.test(ua);
  return Boolean(isStandalone || isMobile);
}

export function formatFirebaseError(error, fallback) {
  const code = error && typeof error === "object" && "code" in error ? String(error.code) : "";
  if (!code) return fallback;
  return `${fallback} (${code})`;
}

export function getAuthModePreference(storageKey) {
  return localStorage.getItem(storageKey) || "";
}

export function setAuthModePreference(storageKey, mode) {
  if (!mode) {
    localStorage.removeItem(storageKey);
    return;
  }
  localStorage.setItem(storageKey, mode);
}

export function getAuthPendingState(storageKey) {
  return localStorage.getItem(storageKey) === "true";
}

export function setAuthPendingState(storageKey, isPending) {
  if (isPending) {
    localStorage.setItem(storageKey, "true");
    return;
  }
  localStorage.removeItem(storageKey);
}

export function shouldShowAuthGate({ isFirebaseConfigured, authReady, authUser, authPending, authMode }) {
  if (!isFirebaseConfigured) return false;
  if (!authReady) return false;
  if (authPending) return false;
  if (authUser) return false;
  return authMode !== "local";
}

export function markOnboardingComplete(storageKey) {
  localStorage.setItem(storageKey, "true");
}

export function getNotificationPermissionState() {
  if (!("Notification" in window)) return "unsupported";
  return window.Notification.permission;
}
