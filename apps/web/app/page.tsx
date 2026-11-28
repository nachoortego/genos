"use client";

/* eslint-disable @next/next/no-img-element -- foto de Unsplash enlazada desde su CDN */

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ShieldCheck, Sprout } from "lucide-react";
import { AuthError, useAuth } from "@/lib/auth-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/ui/field";
import { Alert } from "@/components/ui/alert";
import { Card } from "@/components/ui/card";
import { Isotipo, Logotipo } from "@/components/logo";

type View = "login" | "signup" | "reset";

const TITLES: Record<View, string> = {
  login: "Entrá a Genos",
  signup: "Creá tu cuenta",
  reset: "Recuperá tu contraseña",
};

const SUBMIT: Record<View, string> = {
  login: "Ingresar",
  signup: "Crear cuenta",
  reset: "Enviar mail",
};

// Usuarios del seed de desarrollo (apps/api/prisma/seed.ts). Sólo existen en
// modo demo, sin Firebase: en el VPS estos botones no se muestran.
const DEMO = {
  user: { email: "user@user.com", password: "user123" },
  admin: { email: "admin@admin.com", password: "admin123" },
} as const;

// Foto de Mihajlo Sivč en Unsplash (licencia Unsplash), enlazada desde su CDN.
const FOTO =
  "https://images.unsplash.com/photo-1779043152010-3591365838aa?auto=format&fit=crop&w=1600&q=80";
const FOTO_CREDITO = "https://unsplash.com/es/fotos/jUM_LTQfLY4";

export default function HomePage() {
  const router = useRouter();
  const { user, loading, mode, login, signUp, resetPassword } = useAuth();
  const [view, setView] = useState<View>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [enviando, setEnviando] = useState<null | "form" | "user" | "admin">(null);

  useEffect(() => {
    if (user) router.replace("/campos");
  }, [user, router]);

  if (loading || user) return null;

  const goTo = (next: View) => {
    setView(next);
    setError("");
    setNotice("");
  };

  const entrarDemo = async (quien: "user" | "admin") => {
    setError("");
    setEnviando(quien);
    try {
      await login(DEMO[quien].email, DEMO[quien].password);
    } catch (err) {
      setError(
        err instanceof AuthError
          ? `${err.message} Corré el seed de desarrollo para crear los usuarios de demo.`
          : "No se pudo entrar.",
      );
      setEnviando(null);
    }
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setNotice("");
    setEnviando("form");
    try {
      if (view === "login") {
        await login(email, password);
      } else if (view === "signup") {
        await signUp(email, password);
        setPassword("");
        setView("login");
        setNotice(
          `Te mandamos un mail a ${email} para verificar la cuenta. Después, ingresá con tu email y contraseña.`,
        );
      } else {
        await resetPassword(email);
        setView("login");
        setNotice("Si hay una cuenta con ese email, te llega un mail para elegir otra contraseña.");
      }
    } catch (err) {
      setError(err instanceof AuthError ? err.message : "No se pudo completar la operación.");
    } finally {
      setEnviando(null);
    }
  };

  const demo = mode === "demo" && view === "login";

  return (
    <main className="grid min-h-dvh gap-3.5 p-3.5 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
      {/* Foto: la soja es lo primero que se ve */}
      <section className="enter-glass relative isolate flex min-h-[46vh] flex-col justify-between overflow-hidden rounded-[2rem] p-6 text-[var(--brand-crema)] shadow-[0_24px_48px_-16px_rgb(23_51_31/0.35)] sm:p-9 lg:min-h-0">
        <img
          src={FOTO}
          alt="Lote de soja en V, con las hileras hacia el horizonte"
          className="absolute inset-0 -z-20 size-full animate-[genos-kenburns_14s_var(--ease)_both] object-cover object-bottom"
        />
        <div
          aria-hidden
          className="absolute inset-0 -z-10 bg-gradient-to-t from-[var(--brand-monte)] via-[var(--brand-monte)]/45 to-[var(--brand-monte)]/10"
        />
        <div className="enter" style={{ "--i": 2 } as React.CSSProperties}>
          <Logotipo height={34} negativo />
        </div>
        <div>
          <h1
            className="enter text-[clamp(2.25rem,4.8vw,4rem)] leading-[0.95] font-bold tracking-[-0.045em]"
            style={{ "--i": 3 } as React.CSSProperties}
          >
            Elegí el cultivar.
            <br />
            <span className="text-[var(--brand-vaina)]">Con los ensayos de al lado.</span>
          </h1>
          <p
            className="enter mt-5 max-w-[34rem] text-lg leading-snug font-medium tracking-[-0.01em] text-[var(--brand-crema)]/85"
            style={{ "--i": 4 } as React.CSSProperties}
          >
            Genos ordena los cultivares de soja según cómo rindieron en los ensayos de RECSO cerca
            de tu campo. Cada número muestra de qué ensayos sale.
          </p>
          <a
            href={FOTO_CREDITO}
            target="_blank"
            rel="noreferrer"
            className="mt-6 inline-block text-xs text-[var(--brand-crema)]/60 hover:text-[var(--brand-crema)]"
          >
            Foto: Mihajlo Sivč en Unsplash
          </a>
        </div>
      </section>

      {/* Ingreso */}
      <section className="flex items-center justify-center px-1 py-8 sm:px-6">
        <Card
          className="enter-glass w-full max-w-[26rem] px-6 pt-9 pb-7 sm:px-8"
          style={{ "--i": 2 } as React.CSSProperties}
        >
          <div className="flex flex-col items-center text-center">
            <div className="float">
              <Isotipo size={56} />
            </div>
            <h2 className="mt-5 text-[28px] leading-[1.05] font-bold tracking-[-0.035em]">
              {TITLES[view]}
            </h2>
            <p className="mt-2 text-[15px] text-ink-muted">
              {demo
                ? "Probala con un usuario de demo, en un clic."
                : "Tus campos y tus rindes son privados."}
            </p>
          </div>

          {demo && (
            <div className="mt-7 flex flex-col gap-2.5">
              <Button onClick={() => entrarDemo("user")} disabled={enviando !== null}>
                <Sprout strokeWidth={1.75} aria-hidden />
                {enviando === "user" ? "Entrando…" : "Entrar como productor"}
              </Button>
              <Button
                variant="secondary"
                onClick={() => entrarDemo("admin")}
                disabled={enviando !== null}
              >
                <ShieldCheck strokeWidth={1.75} aria-hidden />
                {enviando === "admin" ? "Entrando…" : "Entrar como admin"}
              </Button>
              <div className="my-3 flex items-center gap-3 text-xs text-ink-subtle">
                <span className="h-px flex-1 bg-ink/10" />o con tu email
                <span className="h-px flex-1 bg-ink/10" />
              </div>
            </div>
          )}

          <form
            className={demo ? "flex flex-col gap-4" : "mt-7 flex flex-col gap-4"}
            onSubmit={onSubmit}
          >
            <Field id="email" label="Email">
              <Input
                id="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </Field>
            {view !== "reset" && (
              <Field
                id="password"
                label="Contraseña"
                help={view === "signup" ? "Al menos 6 caracteres." : undefined}
              >
                <Input
                  id="password"
                  type="password"
                  autoComplete={view === "signup" ? "new-password" : "current-password"}
                  minLength={view === "signup" ? 6 : undefined}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </Field>
            )}
            {error && <Alert variant="danger">{error}</Alert>}
            {notice && <Alert variant="success">{notice}</Alert>}
            <Button
              type="submit"
              variant={demo ? "secondary" : "default"}
              className="w-full"
              disabled={enviando !== null}
            >
              {enviando === "form" ? "Un momento…" : SUBMIT[view]}
            </Button>
          </form>

          {mode === "firebase" && (
            <div className="mt-5 flex flex-col items-center gap-2 text-sm">
              {view === "login" ? (
                <>
                  <Button variant="link" onClick={() => goTo("signup")}>
                    Crear una cuenta
                  </Button>
                  <Button variant="link" onClick={() => goTo("reset")}>
                    Olvidé mi contraseña
                  </Button>
                </>
              ) : (
                <Button variant="link" onClick={() => goTo("login")}>
                  Volver a ingresar
                </Button>
              )}
            </div>
          )}
        </Card>
      </section>
    </main>
  );
}
