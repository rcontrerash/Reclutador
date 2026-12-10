import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { Informe } from "@/lib/ia/types";
import { calcularPuntaje } from "@/lib/score";

export const runtime = "nodejs";

// GET /api/candidatos/:id  → estado del último análisis (para polling desde la UI)
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const candidato = await db.candidato.findUnique({
    where: { id },
    include: { analisis: { orderBy: { encoladoEn: "desc" }, take: 1 } },
  });
  if (!candidato) {
    return NextResponse.json({ error: "Candidato no encontrado." }, { status: 404 });
  }
  const ultimo = candidato.analisis[0];

  let puntaje: number | null = null;
  if (ultimo?.estado === "LISTO" && ultimo.resultadoJson) {
    const parsed = Informe.safeParse(ultimo.resultadoJson);
    if (parsed.success) puntaje = calcularPuntaje(parsed.data).porcentaje;
  }

  return NextResponse.json({
    candidatoId: candidato.id,
    nombre: candidato.nombre,
    estado: ultimo?.estado ?? "SIN_ANALISIS",
    error: ultimo?.error ?? null,
    puntaje,
  });
}
