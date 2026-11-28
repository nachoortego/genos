"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { AuthError, useAuth } from "@/lib/auth-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/ui/field";
import { Alert } from "@/components/ui/alert";
import { Logotipo } from "@/components/logo";

type View = "login" | "signup" | "reset";

const TITLES: Record<View, string> = {
  login: "Ingresar",
  signup: "Crear cuenta",
  reset: "Recuperar contraseña",
};

const SUBMIT: Record<View, string> = {
  login: "Ingresar",
  signup: "Crear cuenta",
  reset: "Enviar mail",
};

// Tres rectas que se cruzan: la idea de Genos en una figura. El orden de los
// cultivares cambia según el ambiente. Es decorativa, no son datos.
function Rectas() {
  return (
    <svg viewBox="0 0 320 160" className="w-full max-w-[360px]" aria-hidden>
      <line x1="0" y1="150" x2="320" y2="150" stroke="var(--brand-vaina)" strokeOpacity=".35" />
      <line x1="10" y1="112" x2="310" y2="40" stroke="var(--brand-vaina)" strokeWidth="2" />
      <line x1="10" y1="132" x2="310" y2="22" stroke="var(--brand-verde-claro)" strokeWidth="2" />
      <line
        x1="10"
        y1="100"
        x2="310"
        y2="62"
        stroke="var(--brand-crema)"
        strokeOpacity=".6"
        strokeWidth="2"
      />
      <line x1="150" y1="8" x2="150" y2="150" stroke="var(--brand-amarilla)" strokeWidth="1.5" />
      <circle
        cx="150"
        cy="78.4"
        r="5"
        fill="var(--brand-vaina)"
        stroke="var(--brand-monte)"
        strokeWidth="2"
      />
      <circle
        cx="150"
        cy="80.7"
        r="5"
        fill="var(--brand-verde-claro)"
        stroke="var(--brand-monte)"
        strokeWidth="2"
      />
      <circle
        cx="150"
        cy="82.3"
        r="5"
        fill="var(--brand-crema)"
        stroke="var(--brand-monte)"
        strokeWidth="2"
      />
    </svg>
  );
}

export default function HomePage() {
  const router = useRouter();
  const { user, loading, mode, login, signUp, resetPassword } = useAuth();
  const [view, setView] = useState<View>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (user) router.replace("/campos");
  }, [user, router]);

  if (loading || user) return null;

  const goTo = (next: View) => {
    setView(next);
    setError("");
    setNotice("");
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setNotice("");
    setSubmitting(true);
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
      setSubmitting(false);
    }
  };

  return (
    <main className="grid min-h-dvh lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <section className="flex flex-col justify-between gap-12 bg-[var(--brand-monte)] px-6 py-10 text-[var(--brand-crema)] sm:px-10 lg:px-16 lg:py-14">
        <Logotipo height={36} negativo />
        <div className="max-w-[34rem]">
          <h1 className="text-[36px] leading-[42px] font-semibold tracking-[-0.02em] sm:text-[48px] sm:leading-[54px] sm:tracking-[-0.025em]">
            El cultivar para tu campo, con los ensayos que tiene cerca.
          </h1>
          <p className="mt-6 max-w-[30rem] text-lg leading-7 opacity-85">
            Genos ordena los cultivares de soja según cómo rindieron en los ensayos de RECSO
            cercanos, en ambientes como el tuyo. Cada número muestra de qué ensayos sale.
          </p>
        </div>
        <Rectas />
      </section>

      <section className="flex items-center justify-center px-6 py-12 sm:px-10">
        <div className="w-full max-w-sm">
          <h2 className="text-[28px] leading-[34px] font-semibold tracking-[-0.015em]">
            {TITLES[view]}
          </h2>
          {mode === "demo" && (
            <p className="mt-2 text-sm leading-5 text-ink-muted">
              Modo demo, sin Firebase. Usuarios de prueba: admin@admin.com / admin123 y
              user@user.com / user123.
            </p>
          )}
          <form className="mt-8 flex flex-col gap-5" onSubmit={onSubmit}>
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
            <Button type="submit" className="w-full" disabled={submitting}>
              {submitting ? "Un momento…" : SUBMIT[view]}
            </Button>
          </form>
          {mode === "firebase" && (
            <div className="mt-6 flex flex-col items-start gap-3 text-sm">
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
        </div>
      </section>
    </main>
  );
}
