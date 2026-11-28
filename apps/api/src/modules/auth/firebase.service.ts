import { Injectable, Logger, OnModuleInit } from "@nestjs/common";
import * as admin from "firebase-admin";
import { existsSync, readFileSync } from "fs";

/**
 * Lo que la API toma de un ID token de Firebase. El rol NO sale de acá: los
 * custom claims se ignoran a propósito y el rol se lee de la tabla `users`
 * (ver AuthService.resolveFirebaseUser).
 */
export type FirebaseIdentity = {
  uid: string;
  email: string | null;
  emailVerified: boolean;
  name: string | null;
};

@Injectable()
export class FirebaseService implements OnModuleInit {
  private readonly logger = new Logger(FirebaseService.name);
  private firebaseApp: admin.app.App | null = null;

  onModuleInit() {
    // Con esta variable firebase-admin no verifica la firma de los ID tokens.
    if (process.env.NODE_ENV === "production" && process.env.FIREBASE_AUTH_EMULATOR_HOST) {
      throw new Error(
        "FIREBASE_AUTH_EMULATOR_HOST is set. Production cannot use the Auth emulator.",
      );
    }

    if (admin.apps.length > 0) {
      this.firebaseApp = admin.app();
      return;
    }

    const credPath = process.env.GOOGLE_APPLICATION_CREDENTIALS;
    if (credPath) {
      if (!existsSync(credPath)) {
        this.failOrWarn(`Firebase credentials file not found at ${credPath}`);
        return;
      }

      try {
        const serviceAccount = JSON.parse(readFileSync(credPath, "utf8"));
        this.firebaseApp = admin.initializeApp({
          credential: admin.credential.cert(serviceAccount),
        });
        this.logger.log("Firebase Admin initialized");
        return;
      } catch (error) {
        this.failOrWarn(
          `Failed to initialize Firebase Admin: ${error instanceof Error ? error.message : error}`,
        );
        return;
      }
    }

    this.failOrWarn("GOOGLE_APPLICATION_CREDENTIALS is not set");
  }

  isEnabled() {
    return this.firebaseApp !== null;
  }

  async verifyIdToken(token: string): Promise<FirebaseIdentity> {
    if (!this.firebaseApp) {
      throw new Error("Firebase is not configured");
    }

    const decoded = await this.firebaseApp.auth().verifyIdToken(token);

    return {
      uid: decoded.uid,
      email: decoded.email?.toLowerCase() ?? null,
      emailVerified: decoded.email_verified === true,
      name: typeof decoded.name === "string" ? decoded.name : null,
    };
  }

  private failOrWarn(message: string) {
    if (process.env.NODE_ENV === "production") {
      // Salida explícita para demos públicas (hackatón): el login demo con los
      // usuarios del seed también en producción. Cualquiera entra, admin incluido.
      if (process.env.ALLOW_DEMO_AUTH === "true") {
        this.logger.warn(`${message} — ALLOW_DEMO_AUTH=true: demo JWT auth enabled in production`);
        return;
      }
      throw new Error(`${message}. Production cannot fall back to demo auth.`);
    }

    this.logger.warn(`${message} — demo JWT auth enabled`);
  }
}
