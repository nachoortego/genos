/**
 * Tipo de usuario autenticado, compartido entre la API (lo que devuelve
 * AuthService y lo que queda en `request.user`) y el frontend (lo que
 * hidrata `auth-context.tsx`). Antes vivía duplicado a mano en ambos lados;
 * un cambio en uno no rompía el otro en compilación.
 *
 * `id` es el id de la tabla `users`, también con Firebase (el uid de
 * Firebase queda en `users.firebase_uid`). `role` sale siempre de la base.
 *
 * Este paquete sólo exporta tipos: la API compilada no lo puede importar en
 * runtime (se consume el .ts fuente, sin build step).
 */
export type AuthUser = {
  id: string;
  email: string;
  name: string | null;
  role: string;
};

/** `code` de los 403 de auth que el frontend tiene que distinguir. */
export type AuthErrorCode = "EMAIL_NOT_VERIFIED" | "EMAIL_LINKED_TO_OTHER_ACCOUNT";
