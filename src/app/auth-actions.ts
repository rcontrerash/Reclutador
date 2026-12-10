"use server";

import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { verificarClave, iniciarCookieSesion, cerrarCookieSesion, type Rol } from "@/lib/auth";

// Inicia sesión. Devuelve un mensaje de error o redirige según el rol.
export async function iniciarSesion(
  _prev: string | undefined,
  formData: FormData,
): Promise<string | undefined> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const clave = String(formData.get("clave") ?? "");
  if (!email || !clave) return "Ingresa correo y contraseña.";

  const usuario = await db.usuario.findUnique({ where: { email } });
  if (!usuario || !usuario.activo || !(await verificarClave(clave, usuario.hashClave))) {
    return "Correo o contraseña incorrectos.";
  }

  await iniciarCookieSesion({
    id: usuario.id,
    email: usuario.email,
    nombre: usuario.nombre,
    rol: usuario.rol as Rol,
  });

  redirect(usuario.rol === "JEFATURA" ? "/revision" : "/vacantes");
}

export async function cerrarSesion() {
  await cerrarCookieSesion();
  redirect("/login");
}
