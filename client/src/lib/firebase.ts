import { getApp, getApps, initializeApp, type FirebaseApp } from "firebase/app";

type FirebaseWebConfig = {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket?: string;
  messagingSenderId?: string;
  appId: string;
  measurementId?: string;
};

const PUBLIC_FIREBASE_DEFAULTS = {
  authDomain: "chalkpicks-pro.firebaseapp.com",
  projectId: "chalkpicks-pro",
  storageBucket: "chalkpicks-pro.firebasestorage.app",
  messagingSenderId: "195331020939",
  appId: "1:195331020939:web:314aeab13df308c886dc8e",
  measurementId: "G-PZGEBWW3BC",
};

function envValue(value: string | undefined): string {
  return value?.trim() ?? "";
}

function configFromEnv(): Partial<FirebaseWebConfig> {
  return {
    apiKey: envValue(import.meta.env.VITE_FIREBASE_API_KEY),
    authDomain:
      envValue(import.meta.env.VITE_FIREBASE_AUTH_DOMAIN) ||
      PUBLIC_FIREBASE_DEFAULTS.authDomain,
    projectId:
      envValue(import.meta.env.VITE_FIREBASE_PROJECT_ID) ||
      PUBLIC_FIREBASE_DEFAULTS.projectId,
    storageBucket:
      envValue(import.meta.env.VITE_FIREBASE_STORAGE_BUCKET) ||
      PUBLIC_FIREBASE_DEFAULTS.storageBucket,
    messagingSenderId:
      envValue(import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID) ||
      PUBLIC_FIREBASE_DEFAULTS.messagingSenderId,
    appId:
      envValue(import.meta.env.VITE_FIREBASE_APP_ID) ||
      PUBLIC_FIREBASE_DEFAULTS.appId,
    measurementId:
      envValue(import.meta.env.VITE_FIREBASE_MEASUREMENT_ID) ||
      PUBLIC_FIREBASE_DEFAULTS.measurementId,
  };
}

function isCompleteConfig(
  config: Partial<FirebaseWebConfig>
): config is FirebaseWebConfig {
  return Boolean(
    config.apiKey && config.authDomain && config.projectId && config.appId
  );
}

function initFirebaseApp(config: FirebaseWebConfig): FirebaseApp {
  return getApps().length > 0 ? getApp() : initializeApp(config);
}

/**
 * Firebase Web configuration is intentionally public client metadata.
 * Server credentials, Stripe keys, database URLs, and service-account keys
 * must never be placed in VITE_* variables or this module.
 */
const bootConfig = configFromEnv();

let firebaseConfigured = isCompleteConfig(bootConfig);

let firebaseAppInstance: FirebaseApp | null = isCompleteConfig(bootConfig)
  ? initFirebaseApp(bootConfig)
  : null;

let runtimeConfigPromise: Promise<FirebaseApp | null> | null = null;

export function isFirebaseConfigured(): boolean {
  return firebaseConfigured;
}

export function getFirebaseApp(): FirebaseApp | null {
  return firebaseAppInstance;
}

/** Load public Firebase config from the server when the build did not bake it in. */
export async function ensureFirebaseApp(): Promise<FirebaseApp | null> {
  if (firebaseAppInstance) return firebaseAppInstance;
  if (!runtimeConfigPromise) {
    runtimeConfigPromise = (async () => {
      try {
        const response = await fetch("/api/public-config", {
          credentials: "same-origin",
        });
        if (!response.ok) return null;
        const body = (await response.json()) as {
          firebase?: Partial<FirebaseWebConfig> | null;
        };
        const merged = { ...configFromEnv(), ...(body.firebase ?? {}) };
        if (!isCompleteConfig(merged)) return null;
        firebaseAppInstance = initFirebaseApp(merged);
        firebaseConfigured = true;
        return firebaseAppInstance;
      } catch {
        return null;
      }
    })();
  }
  return runtimeConfigPromise;
}
