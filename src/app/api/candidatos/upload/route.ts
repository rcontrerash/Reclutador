import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { extraerTexto } from "@/lib/extract";
import { guardarCv } from "@/lib/storage";
import { encolar } from "@/lib/queue";
import { getUsuarioActual } from "@/lib/auth";

export const runtime = "nodejs";

// POST /api/candidatos/upload
// FormData: vacanteId (string), archivo (File)
// Crea el candidato, extrae el texto, guarda el archivo, encola el análisis.
export async function POST(req: Request) {
  try {
    const usuario = await getUsuarioActual();
    if (!usuario || (usuario.rol !== "RECLUTADOR" && usuario.rol !== "ADMIN")) {
      return NextResponse.json({ error: "No autorizado." }, { status: 403 });
    }

    const form = await req.formData();
    const vacanteId = String(form.get("vacanteId") ?? "");
    const archivo = form.get("archivo");

    if (!vacanteId) {
      return NextResponse.json({ error: "Falta vacanteId." }, { status: 400 });
    }
    if (!(archivo instanceof File)) {
      return NextResponse.json({ error: "Falta el archivo del CV." }, { status: 400 });
    }

    const vacante = await db.vacante.findUnique({ where: { id: vacanteId } });
    if (!vacante) {
      return NextResponse.json({ error: "Vacante no encontrada." }, { status: 404 });
    }

    const buffer = Buffer.from(await archivo.arrayBuffer());
    const texto = await extraerTexto(buffer, archivo.name);

    const candidato = await db.candidato.create({
      data: {
        vacanteId,
        nombre: "(sin nombre)",
        archivoNombre: archivo.name,
        textoExtraido: texto,
        subidoPorId: usuario.id,
      },
    });

    const rutaRel = await guardarCv(buffer, archivo.name, candidato.id);
    await db.candidato.update({
      where: { id: candidato.id },
      data: { archivoCvRef: rutaRel },
    });

    const analisis = await db.analisis.create({
      data: { candidatoId: candidato.id, estado: "EN_COLA" },
    });
    encolar(analisis.id);

    return NextResponse.json({
      candidatoId: candidato.id,
      analisisId: analisis.id,
      estado: "EN_COLA",
    });
  } catch (err) {
    const mensaje = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: mensaje }, { status: 400 });
  }
}
