"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  type User as FirebaseUser,
} from "firebase/auth";
import { FirebaseError } from "firebase/app";
import type { AuthErrorCode, AuthUser } from "@boilerplate/types";
import { ApiError, apiFetch, isAuthRejection } from "./api";
import { getFirebaseAuth, isFirebaseEnabled } from "./firebase";

/**
 * Dos modos, según haya config de Firebase en el build del web:
 * - firebase: login con email y contraseña en Firebase; la API recibe el ID
 *   token como Bearer y devuelve el usuario de su base (con el rol de la base).
 *   No se guarda ningún token: el SDK de Firebase persiste la sesión y
 *   getIdToken() lo renueva antes de que venza.
 * - demo: dev local sin Firebase. POST /auth/login con los usuarios del seed;
 *   el JWT queda en localStorage.
 */
export type AuthMode = "firebase" | "demo";

interface AuthContextType {
  user: AuthUser | null;
  loading: boolean;
  mode: AuthMode;
  /** Token para `Authorization: Bearer`. Pedilo en cada request; no lo guardes. */
  getToken: () => Promise<string | null>;
  login: (email: string, password: string) => Promise<void>;
  /** Sólo Firebase: crea la cuenta y manda el mail de verificación. */
  signUp: (email: string, password: string) => Promise<void>;
  /** Sólo Firebase: manda el mail para elegir otra contraseña. */
  resetPassword: (email: string) => Promise<void>;
  logout: () => Promise<void>;
}

/** Error con un mensaje listo para mostrar en la UI. */
export class AuthError extends Error {}

const TOKEN_KEY = "token";
const mode: AuthMode = isFirebaseEnabled ? "firebase" : "demo";

const FIREBASE_MESSAGES: Record<string, string> = {
  "auth/invalid-credential": "Email o contraseña incorrectos.",
  // Proyectos sin la protección contra enumeración de emails (y el emulador).
  "auth/wrong-password": "Email o contraseña incorrectos.",
  "auth/user-not-found": "Email o contraseña incorrectos.",
  "auth/invalid-email": "El email no es válido.",
  "auth/user-disabled": "La cuenta está deshabilitada.",
  "auth/email-already-in-use": "Ya existe una cuenta con ese email.",
  "auth/weak-password": "La contraseña tiene que tener al menos 6 caracteres.",
  "auth/too-many-requests": "Demasiados intentos. Probá de nuevo en unos minutos.",
  "auth/network-request-failed": "No hay conexión con Firebase.",
  "auth/operation-not-allowed":
    "El login con email y contraseña no está habilitado en el proyecto de Firebase.",
};

const API_MESSAGES: Record<AuthErrorCode, string> = {
  EMAIL_NOT_VERIFIED: "Tu email todavía no está verificado.",
  EMAIL_LINKED_TO_OTHER_ACCOUNT:
    "Ese email ya está vinculado a otra cuenta. Pedile a un admin que lo desvincule.",
};

function toAuthError(error: unknown): AuthError {
  if (error instanceof AuthError) return error;
  if (error instanceof FirebaseError) {
    return new AuthError(FIREBASE_MESSAGES[error.code] ?? "No se pudo completar la operación.");
  }
  if (error instanceof ApiError) {
    if (error.code && error.code in API_MESSAGES) {
      return new AuthError(API_MESSAGES[error.code as AuthErrorCode]);
    }
    if (error.status === 401) return new AuthError("Email o contraseña incorrectos.");
    if (error.status === 400 && mode === "demo") {
      return new AuthError(
        "La API tiene Firebase activo y el web no: configurá las NEXT_PUBLIC_FIREBASE_* del web.",
      );
    }
    return new AuthError(error.message);
  }
  return new AuthError("No se pudo conectar con la API.");
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  // Mientras login/signUp manejan la sesión, el listener de Firebase no hidrata
  // (evita un /me duplicado y que hidrate una cuenta sin verificar).
  const busy = useRef(false);

  const fetchMe = useCallback((token: string) => apiFetch<AuthUser>("/me", { token }), []);

  // Sesión guardada al cargar la página.
  useEffect(() => {
    if (mode === "demo") {
      const stored = localStorage.getItem(TOKEN_KEY);
      if (!stored) {
        setLoading(false);
        return;
      }
      fetchMe(stored)
        .then(setUser)
        .catch((error: unknown) => {
          if (isAuthRejection(error)) localStorage.removeItem(TOKEN_KEY);
        })
        .finally(() => setLoading(false));
      return;
    }

    const auth = getFirebaseAuth();
    if (!auth) return;
    return onAuthStateChanged(auth, async (fbUser) => {
      if (busy.current) return;
      if (!fbUser?.emailVerified) {
        setUser(null);
        setLoading(false);
        return;
      }
      try {
        setUser(await fetchMe(await fbUser.getIdToken()));
      } catch (error) {
        setUser(null);
        // Un error pasajero de la API no cierra la sesión: al recargar sigue.
        if (isAuthRejection(error)) await signOut(auth);
      } finally {
        setLoading(false);
      }
    });
  }, [fetchMe]);

  const getToken = useCallback(async () => {
    if (mode === "demo") return localStorage.getItem(TOKEN_KEY);
    return (await getFirebaseAuth()?.currentUser?.getIdToken()) ?? null;
  }, []);

  const login = useCallback(
    async (email: string, password: string) => {
      if (mode === "demo") {
        try {
          const data = await apiFetch<{ accessToken: string; user: AuthUser }>("/auth/login", {
            method: "POST",
            body: JSON.stringify({ email, password }),
          });
          localStorage.setItem(TOKEN_KEY, data.accessToken);
          setUser(data.user);
        } catch (error) {
          throw toAuthError(error);
        }
        return;
      }

      const auth = getFirebaseAuth()!;
      busy.current = true;
      try {
        const { user: fbUser } = await signInWithEmailAndPassword(auth, email, password);
        if (!fbUser.emailVerified) {
          await sendVerification(fbUser);
          await signOut(auth);
          throw new AuthError(
            "Tu email todavía no está verificado. Te mandamos el mail de nuevo: abrí el link y volvé a entrar.",
          );
        }
        setUser(await fetchMe(await fbUser.getIdToken()));
      } catch (error) {
        await signOut(auth);
        throw toAuthError(error);
      } finally {
        busy.current = false;
      }
    },
    [fetchMe],
  );

  const signUp = useCallback(async (email: string, password: string) => {
    const auth = getFirebaseAuth();
    if (!auth) throw new AuthError("El alta de cuentas necesita Firebase.");
    busy.current = true;
    try {
      const { user: fbUser } = await createUserWithEmailAndPassword(auth, email, password);
      await sendVerification(fbUser);
      await signOut(auth);
    } catch (error) {
      throw toAuthError(error);
    } finally {
      busy.current = false;
    }
  }, []);

  const resetPassword = useCallback(async (email: string) => {
    const auth = getFirebaseAuth();
    if (!auth) throw new AuthError("El cambio de contraseña necesita Firebase.");
    try {
      await sendPasswordResetEmail(auth, email);
    } catch (error) {
      throw toAuthError(error);
    }
  }, []);

  const logout = useCallback(async () => {
    if (mode === "demo") localStorage.removeItem(TOKEN_KEY);
    else await signOut(getFirebaseAuth()!);
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{ user, loading, mode, getToken, login, signUp, resetPassword, logout }}
    >
      {children}
    </AuthContext.Provider>
  );
}

// Sin continue URL a propósito: con una, Firebase exige que el dominio esté en
// sus dominios autorizados y el alta fallaría en cada dominio nuevo del VPS
// hasta agregarlo a mano. El link abre la página de Firebase y el usuario
// vuelve a ingresar.
function sendVerification(fbUser: FirebaseUser) {
  return sendEmailVerification(fbUser);
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
