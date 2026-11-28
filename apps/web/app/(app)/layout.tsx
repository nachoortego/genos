"use client";

import { useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { Logotipo } from "@/components/logo";
import { Button } from "@/components/ui/button";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const { user, loading, logout } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (!loading && !user) router.replace("/");
  }, [loading, user, router]);

  if (loading || !user) return null;

  const enCampos = pathname.startsWith("/campos");

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-b border-border bg-surface-100">
        <nav
          aria-label="Principal"
          className="mx-auto flex min-h-16 max-w-[1200px] flex-wrap items-center gap-x-6 gap-y-2 px-4 py-2 sm:px-6"
        >
          <Link href="/campos" aria-label="Genos, inicio" className="inline-flex items-center">
            <Logotipo />
          </Link>
          <div className="flex flex-1 gap-1">
            <Link
              href="/campos"
              aria-current={enCampos ? "page" : undefined}
              className="inline-flex min-h-11 items-center rounded-sm px-3 text-[15px] font-medium text-ink-muted hover:bg-surface-200 hover:text-ink aria-[current=page]:bg-surface-200 aria-[current=page]:font-semibold aria-[current=page]:text-ink"
            >
              Campos
            </Link>
          </div>
          <div className="flex items-center gap-2">
            <span className="hidden text-sm text-ink-muted md:inline">{user.email}</span>
            <Button variant="ghost" size="sm" onClick={logout}>
              Salir
            </Button>
            <Button variant="accent" asChild>
              <Link href="/campos/nuevo">
                <Plus strokeWidth={1.75} aria-hidden />
                Cargar campo
              </Link>
            </Button>
          </div>
        </nav>
      </header>
      <main className="mx-auto w-full max-w-[1200px] flex-1 px-4 py-8 sm:px-6 sm:py-10">
        {children}
      </main>
      <footer className="mx-auto w-full max-w-[1200px] px-4 pb-8 text-xs leading-4 text-ink-muted sm:px-6">
        Ensayos: RECSO (INTA–ASA), SoyVAR. Tus campos son privados: sólo los ves vos.
      </footer>
    </div>
  );
}
