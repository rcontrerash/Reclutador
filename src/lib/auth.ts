import { cookies } from "next/headers";
import { SignJWT, jwtVerify } from "jose";
import bcrypt from "bcryptjs";

export type Rol = "ADMIN" | "RECLUTADOR" | "JEFATURA";
export interface Sesion {
  id: string;
  email: string;
  nombre: string;
  rol: Rol;
}

const COOKIE = "sesion";
const MAX_AGE = 60 * 60 * 24 * 7; // 7 días

function secret(): Uint8Array {
  const s = process.env.AUTH_SECRET;
  if (!s || s.length < 16) {
    // En producción AUTH_SECRET debe estar definido; esto evita caídas en dev.
    return new TextEncoder().encode("dev-inseguro-cambia-AUTH_SECRET-por-favor");
  }
  return new TextEncoder().encode(s);
}

export async function hashClave(plano: string): Promise<string> {
  return bcrypt.hash(plano, 10);
}
export async function verificarClave(plano: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plano, hash);
}

export async function crearToken(s: Sesion): Promise<string> {
  return new SignJWT({ email: s.email, nombre: s.nombre, rol: s.rol })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(s.id)
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(secret());
}

export async function leerToken(token: string): Promise<Sesion | null> {
  try {
    const { payload } = await jwtVerify(token, secret());
    return {
      id: String(payload.sub),
      email: String(payload.email),
      nombre: String(payload.nombre),
      rol: payload.rol as Rol,
    };
  } catch {
    return null;
  }
}

export async function iniciarCookieSesion(s: Sesion): Promise<void> {
  const token = await crearToken(s);
  const c = await cookies();
  c.set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: MAX_AGE,
    secure: process.env.NODE_ENV === "production" && process.env.APP_URL?.startsWith("https"),
  });
}

export async function cerrarCookieSesion(): Promise<void> {
  const c = await cookies();
  c.delete(COOKIE);
}

// Usuario de la sesión actual (o null) para Server Components y acciones.
export async function getUsuarioActual(): Promise<Sesion | null> {
  const c = await cookies();
  const token = c.get(COOKIE)?.value;
  if (!token) return null;
  return leerToken(token);
}

// Exige sesión y, opcionalmente, uno de los roles dados. Lanza si no cumple.
export async function exigir(roles?: Rol[]): Promise<Sesion> {
  const u = await getUsuarioActual();
  if (!u) throw new Error("No autenticado.");
  if (roles && !roles.includes(u.rol)) throw new Error("No autorizado para esta acción.");
  return u;
}

export const NOMBRE_COOKIE_SESION = COOKIE;
