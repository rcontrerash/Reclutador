"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { exigir, hashClave, verificarClave, type Rol } from "@/lib/auth";
import { notificarRevisionAsignada, notificarDecision } from "@/lib/email";
import { desconectarCuentaClaude } from "@/lib/claudeAccount";

// ── Crear vacante (RR.HH. / Admin) ───────────────────────────
export async function crearVacante(formData: FormData) {
  await exigir(["RECLUTADOR", "ADMIN"]);
  const cargo = String(formData.get("cargo") ?? "").trim();
  if (!cargo) throw new Error("El cargo es obligatorio.");

  const vacante = await db.vacante.create({
    data: {
      cargo,
      area: str(formData, "area"),
      disciplina: str(formData, "disciplina"),
      seniority: str(formData, "seniority"),
      experienciaMin: num(formData, "experienciaMin"),
      excluyentes: String(formData.get("excluyentes") ?? "").trim(),
      deseables: String(formData.get("deseables") ?? "").trim(),
      software: String(formData.get("software") ?? "").trim(),
      industrias: String(formData.get("industrias") ?? "").trim(),
      proyecto: str(formData, "proyecto"),
      modalidad: str(formData, "modalidad"),
    },
  });

  revalidatePath("/vacantes");
  redirect(`/vacantes/${vacante.id}`);
}

// ── Cambiar estado de una vacante (RR.HH. / Admin) ───────────
export async function cambiarEstadoVacante(formData: FormData) {
  await exigir(["RECLUTADOR", "ADMIN"]);
  const vacanteId = String(formData.get("vacanteId") ?? "");
  const estado = String(formData.get("estado") ?? "");
  if (!["ABIERTA", "PAUSADA", "CERRADA"].includes(estado)) {
    throw new Error("Estado inválido.");
  }
  await db.vacante.update({
    where: { id: vacanteId },
    data: { estado: estado as "ABIERTA" | "PAUSADA" | "CERRADA" },
  });
  revalidatePath("/vacantes");
  revalidatePath(`/vacantes/${vacanteId}`);
}

// ── Enviar candidato a revisión (RR.HH. / Admin) ─────────────
export async function enviarARevision(formData: FormData) {
  const usuario = await exigir(["RECLUTADOR", "ADMIN"]);
  const candidatoId = String(formData.get("candidatoId") ?? "");
  const revisorId = String(formData.get("revisorId") ?? "");
  if (!candidatoId || !revisorId) throw new Error("Falta candidato o revisor.");

  const revisor = await db.usuario.findUnique({ where: { id: revisorId } });
  if (!revisor || revisor.rol !== "JEFATURA") throw new Error("El revisor debe ser una jefatura.");

  const candidato = await db.candidato.update({
    where: { id: candidatoId },
    data: {
      estadoRevision: "EN_REVISION",
      revisorId,
      enviadoPorId: usuario.id,
      enviadoEn: new Date(),
      comentarioRevision: null,
      revisadoEn: null,
    },
    include: { vacante: true },
  });

  await notificarRevisionAsignada({
    aEmail: revisor.email,
    jefaturaNombre: revisor.nombre,
    candidatoNombre: candidato.nombre,
    cargo: candidato.vacante.cargo,
    reclutadorNombre: usuario.nombre,
    candidatoId: candidato.id,
  });

  revalidatePath(`/candidatos/${candidatoId}`);
  revalidatePath(`/vacantes/${candidato.vacanteId}`);
  revalidatePath("/revision");
}

// ── Decidir revisión (Jefatura asignada / Admin) ─────────────
export async function decidirRevision(formData: FormData) {
  const usuario = await exigir(["JEFATURA", "ADMIN"]);
  const candidatoId = String(formData.get("candidatoId") ?? "");
  const decision = String(formData.get("decision") ?? "");
  const comentario = String(formData.get("comentario") ?? "").trim();
  if (decision !== "APROBADO" && decision !== "RECHAZADO") throw new Error("Decisión inválida.");

  const candidato = await db.candidato.findUnique({
    where: { id: candidatoId },
    include: { vacante: true, enviadoPor: true },
  });
  if (!candidato) throw new Error("Candidato no encontrado.");
  if (usuario.rol !== "ADMIN" && candidato.revisorId !== usuario.id) {
    throw new Error("Este candidato no está asignado a tu revisión.");
  }

  await db.candidato.update({
    where: { id: candidatoId },
    data: {
      estadoRevision: decision as "APROBADO" | "RECHAZADO",
      comentarioRevision: comentario,
      revisadoEn: new Date(),
    },
  });

  if (candidato.enviadoPor?.email) {
    await notificarDecision({
      aEmail: candidato.enviadoPor.email,
      reclutadorNombre: candidato.enviadoPor.nombre,
      candidatoNombre: candidato.nombre,
      cargo: candidato.vacante.cargo,
      jefaturaNombre: usuario.nombre,
      decision: decision as "APROBADO" | "RECHAZADO",
      comentario,
      candidatoId: candidato.id,
    });
  }

  revalidatePath(`/candidatos/${candidatoId}`);
  revalidatePath("/revision");
}

// ── Marcar resultado de contratación (RR.HH. / Jefatura / Admin) ──
export async function marcarContratacion(formData: FormData) {
  await exigir(["RECLUTADOR", "JEFATURA", "ADMIN"]);
  const candidatoId = String(formData.get("candidatoId") ?? "");
  const contratacion = String(formData.get("contratacion") ?? "");
  if (!["PENDIENTE", "CONTRATADO", "NO_CONTRATADO"].includes(contratacion)) {
    throw new Error("Resultado inválido.");
  }
  await db.candidato.update({
    where: { id: candidatoId },
    data: {
      contratacion: contratacion as "PENDIENTE" | "CONTRATADO" | "NO_CONTRATADO",
      contratadoEn: contratacion === "CONTRATADO" ? new Date() : null,
    },
  });
  revalidatePath(`/candidatos/${candidatoId}`);
  revalidatePath("/historial");
}

// ── Crear usuario (Admin) ────────────────────────────────────
export async function crearUsuario(formData: FormData) {
  await exigir(["ADMIN"]);
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const nombre = String(formData.get("nombre") ?? "").trim();
  const clave = String(formData.get("clave") ?? "");
  const rol = String(formData.get("rol") ?? "RECLUTADOR") as Rol;
  if (!email || !nombre || clave.length < 6) {
    throw new Error("Completa nombre, correo y una contraseña de al menos 6 caracteres.");
  }
  const existe = await db.usuario.findUnique({ where: { email } });
  if (existe) throw new Error("Ya existe un usuario con ese correo.");

  await db.usuario.create({
    data: { email, nombre, hashClave: await hashClave(clave), rol },
  });
  revalidatePath("/admin/usuarios");
}

// ── Cambiar mi propia contraseña (cualquier usuario) ─────────
export async function cambiarMiClave(
  _prev: string | undefined,
  formData: FormData,
): Promise<string> {
  const sesion = await exigir();
  const actual = String(formData.get("actual") ?? "");
  const nueva = String(formData.get("nueva") ?? "");
  const confirmar = String(formData.get("confirmar") ?? "");

  if (nueva.length < 6) return "La nueva contraseña debe tener al menos 6 caracteres.";
  if (nueva !== confirmar) return "La confirmación no coincide con la nueva contraseña.";

  const usuario = await db.usuario.findUnique({ where: { id: sesion.id } });
  if (!usuario || !(await verificarClave(actual, usuario.hashClave))) {
    return "La contraseña actual no es correcta.";
  }
  await db.usuario.update({
    where: { id: sesion.id },
    data: { hashClave: await hashClave(nueva) },
  });
  return "✔ Contraseña actualizada correctamente.";
}

// ── Admin: cambiar la contraseña de un usuario ───────────────
export async function cambiarClaveUsuario(formData: FormData) {
  await exigir(["ADMIN"]);
  const usuarioId = String(formData.get("usuarioId") ?? "");
  const nueva = String(formData.get("nueva") ?? "");
  if (nueva.length < 6) throw new Error("La contraseña debe tener al menos 6 caracteres.");
  await db.usuario.update({ where: { id: usuarioId }, data: { hashClave: await hashClave(nueva) } });
  revalidatePath("/admin/usuarios");
}

// ── Admin: activar / desactivar un usuario ───────────────────
export async function alternarActivoUsuario(formData: FormData) {
  const admin = await exigir(["ADMIN"]);
  const usuarioId = String(formData.get("usuarioId") ?? "");
  if (usuarioId === admin.id) throw new Error("No puedes desactivar tu propia cuenta.");

  const u = await db.usuario.findUnique({ where: { id: usuarioId } });
  if (!u) throw new Error("Usuario no encontrado.");
  // No dejar el sistema sin ningún admin activo.
  if (u.activo && u.rol === "ADMIN") {
    const adminsActivos = await db.usuario.count({ where: { rol: "ADMIN", activo: true } });
    if (adminsActivos <= 1) throw new Error("Debe quedar al menos un administrador activo.");
  }
  await db.usuario.update({ where: { id: usuarioId }, data: { activo: !u.activo } });
  revalidatePath("/admin/usuarios");
}

// ── Admin: eliminar un usuario ───────────────────────────────
export async function eliminarUsuario(formData: FormData) {
  const admin = await exigir(["ADMIN"]);
  const usuarioId = String(formData.get("usuarioId") ?? "");
  if (usuarioId === admin.id) throw new Error("No puedes eliminar tu propia cuenta.");

  const u = await db.usuario.findUnique({ where: { id: usuarioId } });
  if (!u) throw new Error("Usuario no encontrado.");
  if (u.rol === "ADMIN") {
    const adminsActivos = await db.usuario.count({ where: { rol: "ADMIN", activo: true } });
    if (adminsActivos <= 1) throw new Error("Debe quedar al menos un administrador activo.");
  }
  // Las vacantes/candidatos que creó o revisó se conservan (referencia queda en null).
  await db.usuario.delete({ where: { id: usuarioId } });
  revalidatePath("/admin/usuarios");
}

// ── Admin: desconectar la cuenta de Claude del servidor ──────
export async function desconectarClaude() {
  await exigir(["ADMIN"]);
  await desconectarCuentaClaude();
  revalidatePath("/admin/cuenta");
}

function str(fd: FormData, k: string): string | undefined {
  const v = String(fd.get(k) ?? "").trim();
  return v === "" ? undefined : v;
}
function num(fd: FormData, k: string): number | undefined {
  const v = String(fd.get(k) ?? "").trim();
  if (v === "") return undefined;
  const n = Number(v);
  return Number.isFinite(n) ? n : undefined;
}
