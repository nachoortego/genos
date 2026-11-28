"use client";

import { useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { LogOut, Plus } from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { CostosProvider } from "@/lib/costos-contexto";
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
      <header className="glass enter-glass sticky top-3.5 z-50 mx-auto mt-3.5 flex w-[min(1216px,calc(100%-2rem))] items-center justify-between gap-3 rounded-full py-2 pr-2 pl-5">
        <Link href="/campos" aria-label="Genos, inicio" className="inline-flex items-center">
          <Logotipo height={26} />
        </Link>
        <nav aria-label="Principal" className="flex items-center gap-1.5">
          <div className="pane hidden rounded-full p-[3px] sm:flex">
            <Link
              href="/campos"
              aria-current={enCampos ? "page" : undefined}
              className="inline-flex h-8 items-center rounded-full px-3.5 text-sm font-medium text-ink-muted transition-colors hover:text-ink aria-[current=page]:bg-white aria-[current=page]:text-ink aria-[current=page]:shadow-[0_2px_8px_-2px_rgb(23_51_31/0.2)]"
            >
              Campos
            </Link>
          </div>
          <span className="hidden px-2 text-sm text-ink-muted md:inline">{user.email}</span>
          <Button variant="ghost" size="icon-sm" onClick={logout} aria-label="Salir" title="Salir">
            <LogOut strokeWidth={1.75} aria-hidden />
          </Button>
          <Button variant="accent" size="sm" asChild>
            <Link href="/campos/nuevo">
              <Plus strokeWidth={1.75} aria-hidden />
              <span className="max-sm:sr-only">Cargar campo</span>
            </Link>
          </Button>
        </nav>
      </header>
      <main className="mx-auto w-full max-w-[1216px] flex-1 px-4 pt-10 pb-12 sm:px-6 sm:pt-14">
        <CostosProvider>{children}</CostosProvider>
      </main>
      <footer className="mx-auto w-full max-w-[1216px] px-4 pb-8 text-xs leading-4 text-ink-muted sm:px-6">
        Ensayos: RECSO (INTA–ASA), SoyVAR. Tus campos son privados: sólo los ves vos.
      </footer>
    </div>
  );
}
