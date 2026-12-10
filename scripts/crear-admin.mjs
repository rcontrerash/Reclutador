/**
 * Crea (o actualiza) un usuario del portal. Úsalo para el primer admin.
 *
 *   node --env-file=.env scripts/crear-admin.mjs <email> <clave> "<nombre>" [ROL]
 *
 * ROL: ADMIN (por defecto) | RECLUTADOR | JEFATURA
 * Ejemplo:
 *   node --env-file=.env scripts/crear-admin.mjs admin@tuempresa.cl "Clave.2026" "Administrador" ADMIN
 */
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const [, , email, clave, nombre, rol = "ADMIN"] = process.argv;

if (!email || !clave || !nombre) {
  console.error('Uso: node --env-file=.env scripts/crear-admin.mjs <email> <clave> "<nombre>" [ADMIN|RECLUTADOR|JEFATURA]');
  process.exit(1);
}
if (!["ADMIN", "RECLUTADOR", "JEFATURA"].includes(rol)) {
  console.error(`Rol inválido: ${rol}. Usa ADMIN, RECLUTADOR o JEFATURA.`);
  process.exit(1);
}

const db = new PrismaClient();
const emailN = email.trim().toLowerCase();
const hashClave = await bcrypt.hash(clave, 10);

const u = await db.usuario.upsert({
  where: { email: emailN },
  update: { hashClave, nombre, rol, activo: true },
  create: { email: emailN, nombre, hashClave, rol, activo: true },
});

console.log(`✔ Usuario listo: ${u.email}  ·  rol: ${u.rol}`);
await db.$disconnect();
