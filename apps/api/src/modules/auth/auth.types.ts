// Los tipos viven en packages/types (compartidos con apps/web). Se re-exportan
// desde acá para no tener que cambiar los imports en el resto de la API.
export type { AuthErrorCode, AuthUser } from "@boilerplate/types";
