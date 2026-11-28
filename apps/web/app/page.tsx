"use client";

import { useState, type FormEvent } from "react";
import { AuthError, useAuth } from "@/lib/auth-context";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";

type View = "login" | "signup" | "reset";

const TITLES: Record<View, string> = {
  login: "Ingresar",
  signup: "Crear cuenta",
  reset: "Recuperar contraseña",
};

export default function HomePage() {
  const { user, loading, mode, login, signUp, resetPassword, logout } = useAuth();
  const [view, setView] = useState<View>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (loading) return null;

  if (user) {
    return (
      <main className="flex min-h-screen items-center justify-center p-4">
        <Card className="w-full max-w-sm">
          <CardHeader>
            <CardTitle>Sesión iniciada</CardTitle>
            <CardDescription>
              {user.email} ({user.role})
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button variant="secondary" className="w-full" onClick={logout}>
              Salir
            </Button>
          </CardContent>
        </Card>
      </main>
    );
  }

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
    <main className="flex min-h-screen items-center justify-center p-4">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle>{TITLES[view]}</CardTitle>
          {mode === "demo" && (
            <CardDescription>
              Modo demo (sin Firebase). Admin: admin@admin.com / admin123
              <br />
              User: user@user.com / user123
            </CardDescription>
          )}
        </CardHeader>
        <CardContent>
          <form className="flex flex-col gap-4" onSubmit={onSubmit}>
            <div className="flex flex-col gap-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            {view !== "reset" && (
              <div className="flex flex-col gap-2">
                <Label htmlFor="password">Contraseña</Label>
                <Input
                  id="password"
                  type="password"
                  autoComplete={view === "signup" ? "new-password" : "current-password"}
                  minLength={view === "signup" ? 6 : undefined}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>
            )}
            {error && (
              <Alert variant="destructive">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}
            {notice && (
              <Alert>
                <AlertDescription>{notice}</AlertDescription>
              </Alert>
            )}
            <Button type="submit" className="w-full" disabled={submitting}>
              {view === "login" ? "Ingresar" : view === "signup" ? "Crear cuenta" : "Enviar mail"}
            </Button>
          </form>
          {mode === "firebase" && (
            <div className="mt-4 flex flex-col items-center gap-1 text-sm">
              {view === "login" ? (
                <>
                  <Button variant="link" size="sm" onClick={() => goTo("signup")}>
                    Crear una cuenta
                  </Button>
                  <Button variant="link" size="sm" onClick={() => goTo("reset")}>
                    Olvidé mi contraseña
                  </Button>
                </>
              ) : (
                <Button variant="link" size="sm" onClick={() => goTo("login")}>
                  Volver a ingresar
                </Button>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </main>
  );
}
