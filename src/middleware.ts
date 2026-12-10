import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { jwtVerify } from "jose";

// Protege todo el portal: sin sesión válida → redirige a /login.
// (Solo verifica el token; el control por rol se hace en cada página/acción.)

function secret(): Uint8Array {
  const s = process.env.AUTH_SECRET;
  return new TextEncoder().encode(
    s && s.length >= 16 ? s : "dev-inseguro-cambia-AUTH_SECRET-por-favor",
  );
}

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  // Rutas públicas
  if (pathname.startsWith("/login") || pathname.startsWith("/api/auth")) {
    return NextResponse.next();
  }

  const token = req.cookies.get("sesion")?.value;
  if (token) {
    try {
      await jwtVerify(token, secret());
      return NextResponse.next();
    } catch {
      // token inválido/expirado → cae al redirect
    }
  }

  const url = req.nextUrl.clone();
  url.pathname = "/login";
  url.searchParams.set("next", pathname);
  return NextResponse.redirect(url);
}

export const config = {
  // Todo excepto estáticos de Next y el favicon.
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
