import type { Metadata, Viewport } from "next";
import { AuthProvider } from "@/lib/auth-context";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Genos", template: "%s | Genos" },
  description: "Elegí el cultivar de soja con los ensayos de RECSO cercanos a tu campo.",
  manifest: "/manifest.webmanifest",
};

export const viewport: Viewport = {
  themeColor: "#17331F",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    // Modo claro fijo: la estética de vidrio está pensada sobre crema.
    <html lang="es-AR" data-theme="light">
      <body>
        <div className="genos-backdrop" aria-hidden>
          <div className="orb orb-a" />
          <div className="orb orb-b" />
          <div className="orb orb-c" />
        </div>
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
