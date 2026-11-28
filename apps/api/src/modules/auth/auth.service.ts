import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { JwtService } from "@nestjs/jwt";
import { Prisma, type User } from "@prisma/client";
import * as bcrypt from "bcryptjs";
import { PrismaService } from "../../prisma/prisma.service";
import { FirebaseService, type FirebaseIdentity } from "./firebase.service";
import type { AuthErrorCode, AuthUser } from "./auth.types";
import { LoginDto } from "./dto/login.dto";

function authError(code: AuthErrorCode, message: string) {
  return new ForbiddenException({ statusCode: 403, code, message });
}

export function parseEmailList(value: string | undefined): Set<string> {
  return new Set(
    (value ?? "")
      .split(",")
      .map((email) => email.trim().toLowerCase())
      .filter(Boolean),
  );
}

export function toAuthUser(user: User): AuthUser {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
  };
}

@Injectable()
export class AuthService {
  private readonly adminEmails: Set<string>;

  constructor(
    private prisma: PrismaService,
    private jwt: JwtService,
    private firebase: FirebaseService,
    config: ConfigService,
  ) {
    this.adminEmails = parseEmailList(config.get<string>("ADMIN_EMAILS"));
  }

  async login(dto: LoginDto) {
    if (this.firebase.isEnabled()) {
      throw new BadRequestException(
        "Password login is disabled while Firebase Auth is configured. Sign in with Firebase and send the ID token.",
      );
    }

    const user = await this.prisma.user.findUnique({
      where: { email: dto.email.toLowerCase() },
    });

    if (!user?.password || !(await bcrypt.compare(dto.password, user.password))) {
      throw new UnauthorizedException("Invalid credentials");
    }

    // El JWT sólo lleva el id: el rol se lee de la base en cada request, así
    // un cambio de rol aplica sin esperar a que venza el token.
    return {
      accessToken: this.jwt.sign({ sub: user.id }),
      user: toAuthUser(user),
    };
  }

  async verifyToken(token: string): Promise<AuthUser> {
    if (this.firebase.isEnabled()) {
      const identity = await this.rejectInvalidToken(() => this.firebase.verifyIdToken(token));
      return toAuthUser(await this.resolveFirebaseUser(identity));
    }

    const { sub } = await this.rejectInvalidToken(async () =>
      this.jwt.verify<{ sub: string }>(token),
    );
    const user = await this.prisma.user.findUnique({ where: { id: sub } });
    if (!user) {
      throw new UnauthorizedException("User not found");
    }
    return toAuthUser(user);
  }

  // Sólo el token rechazado es un 401: una caída de la base tiene que llegar
  // como 5xx, porque el web cierra la sesión con cada 401.
  private async rejectInvalidToken<T>(verify: () => Promise<T>): Promise<T> {
    try {
      return await verify();
    } catch {
      throw new UnauthorizedException("Invalid token");
    }
  }

  /**
   * Devuelve el usuario de la base que corresponde a una identidad de Firebase
   * y lo crea en su primer login. El rol siempre es el de la base: un usuario
   * nuevo entra como "user", salvo que su email esté en ADMIN_EMAILS.
   *
   * Orden: por uid de Firebase; si no, por email (vincula una fila creada
   * antes, ej. por el seed o por un admin); si no, lo crea.
   */
  async resolveFirebaseUser(identity: FirebaseIdentity): Promise<User> {
    const linked = await this.prisma.user.findUnique({
      where: { firebaseUid: identity.uid },
    });
    if (linked) return linked;

    // En dev el pool de Firebase es compartido y cualquiera puede crear una
    // cuenta de email y contraseña con un email ajeno. Sin email verificado
    // no se vincula ni se crea nada.
    if (!identity.email || !identity.emailVerified) {
      throw authError("EMAIL_NOT_VERIFIED", "Verify your email before signing in.");
    }
    const email = identity.email;

    const byEmail = await this.prisma.user.findUnique({ where: { email } });
    if (byEmail) {
      if (byEmail.firebaseUid) {
        throw authError(
          "EMAIL_LINKED_TO_OTHER_ACCOUNT",
          "This email is already linked to another Firebase account. An admin has to clear users.firebase_uid to relink it.",
        );
      }
      return this.prisma.user.update({
        where: { id: byEmail.id },
        data: { firebaseUid: identity.uid },
      });
    }

    try {
      return await this.prisma.user.create({
        data: {
          email,
          firebaseUid: identity.uid,
          name: identity.name,
          role: this.adminEmails.has(email) ? "admin" : "user",
        },
      });
    } catch (error) {
      // Dos requests en paralelo del mismo usuario nuevo: la segunda choca con
      // el unique y se queda con la fila que creó la primera.
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        const created = await this.prisma.user.findUnique({
          where: { firebaseUid: identity.uid },
        });
        if (created) return created;
      }
      throw error;
    }
  }
}
