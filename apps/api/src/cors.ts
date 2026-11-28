type OriginCallback = (err: Error | null, allow?: boolean) => void;

/**
 * Una origin fuera de la lista no es un error: el response sale sin headers de
 * CORS y el browser lo bloquea. Con un Error, Express respondía 500 y dejaba un
 * stack trace en el log por cada request así.
 */
export function corsOriginCheck(allowedOrigins: string[]) {
  return (origin: string | undefined, callback: OriginCallback) => {
    callback(null, !origin || allowedOrigins.includes(origin));
  };
}
