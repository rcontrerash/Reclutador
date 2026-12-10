import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";
import { getUsuarioActual } from "@/lib/auth";
import { cerrarSesion } from "@/app/auth-actions";

export const metadata: Metadata = {
  title: "Asistente de Reclutamiento Técnico",
  description: "Análisis de CV basado en evidencia. La IA asiste; el reclutador decide.",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const usuario = await getUsuarioActual();
  const esRRHH = usuario?.rol === "RECLUTADOR" || usuario?.rol === "ADMIN";

  return (
    <html lang="es">
      <body>
        <header className="topbar no-print">
          <div className="inner">
            <Link href="/" className="brand" style={{ color: "var(--ink)" }}>
              Reclutamiento <span>Técnico</span>
              <small>Asistente de evidencia</small>
            </Link>
            {usuario && (
              <nav className="row" style={{ gap: 14, fontSize: 14, justifyContent: "flex-end" }}>
                <Link href="/dashboard">Dashboard</Link>
                {esRRHH && <Link href="/vacantes">Vacantes</Link>}
                <Link href="/revision">Revisión</Link>
                <Link href="/historial">Historial</Link>
                {usuario.rol === "ADMIN" && <Link href="/admin/usuarios">Usuarios</Link>}
                {usuario.rol === "ADMIN" && <Link href="/admin/cuenta">Cuenta IA</Link>}
                <Link href="/perfil">Perfil</Link>
                <span className="muted" style={{ fontSize: 12, borderLeft: "1px solid var(--border)", paddingLeft: 14 }}>{usuario.nombre}</span>
                <form action={cerrarSesion} style={{ display: "inline-flex" }}>
                  <button type="submit" className="btn ghost" style={{ padding: "5px 11px", fontSize: 13 }}>
                    Salir
                  </button>
                </form>
              </nav>
            )}
          </div>
        </header>
        <main className="container">{children}</main>
      </body>
    </html>
  );
}
