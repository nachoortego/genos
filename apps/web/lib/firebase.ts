import { getApp, getApps, initializeApp } from "firebase/app";
import { connectAuthEmulator, getAuth, type Auth } from "firebase/auth";

// Next inlinea las NEXT_PUBLIC_* en build time: en producción llegan como
// build args (docker-compose.prod.yml), no por env_file.
const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

/**
 * Sin config de Firebase el web usa el login demo de la API (dev local). En
 * los ambientes del VPS la API exige Firebase, así que estas variables tienen
 * que estar en el .env del Hub antes del build.
 */
export const isFirebaseEnabled = Boolean(firebaseConfig.apiKey && firebaseConfig.projectId);

let auth: Auth | null = null;

/** Auth de Firebase, sólo en el browser y sólo si hay config. */
export function getFirebaseAuth(): Auth | null {
  if (!isFirebaseEnabled || typeof window === "undefined") return null;
  if (!auth) {
    const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
    auth = getAuth(app);
    // Sólo dev: emulador de Auth (ver AGENTS.md), para probar altas y logins
    // sin crear cuentas en el Firebase compartido.
    const emulatorHost = process.env.NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST;
    if (emulatorHost) {
      connectAuthEmulator(auth, `http://${emulatorHost}`, { disableWarnings: true });
    }
  }
  return auth;
}
