import { getUsuarioActual } from "@/lib/auth";
import { consultarHistorial, LABEL_ESTADO, LABEL_CONTRAT } from "@/lib/historial";

export const runtime = "nodejs";

function fechaLarga(d: Date | null): string {
  return d ? d.toLocaleDateString("es-CL") : "";
}
function celda(v: string | number): string {
  return `"${String(v).replace(/"/g, '""')}"`;
}

// GET /api/historial/csv?estado=&contratacion=&area=  → descarga CSV
export async function GET(req: Request) {
  const usuario = await getUsuarioActual();
  if (!usuario) return new Response("No autorizado", { status: 401 });

  const url = new URL(req.url);
  const filas = await consultarHistorial({
    estado: url.searchParams.get("estado") ?? undefined,
    contratacion: url.searchParams.get("contratacion") ?? undefined,
    area: url.searchParams.get("area") ?? undefined,
  });

  const encabezado = [
    "Candidato", "Proceso (cargo)", "Área", "% Cumplimiento", "Estado",
    "Contratación", "Subido", "Enviado a revisión", "Revisado", "Contratado", "Revisor",
  ];

  const lineas = [
    encabezado.map(celda).join(";"),
    ...filas.map((f) =>
      [
        f.candidato,
        f.cargo,
        f.area,
        f.puntaje != null ? `${f.puntaje}%` : "",
        LABEL_ESTADO[f.estadoRevision] ?? f.estadoRevision,
        LABEL_CONTRAT[f.contratacion] ?? f.contratacion,
        fechaLarga(f.subidoEn),
        fechaLarga(f.enviadoEn),
        fechaLarga(f.revisadoEn),
        fechaLarga(f.contratadoEn),
        f.revisor,
      ]
        .map(celda)
        .join(";"),
    ),
  ];

  // BOM para que Excel interprete UTF-8 (tildes/ñ correctas).
  const csv = "﻿" + lineas.join("\r\n");

  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="historial-candidatos.csv"`,
    },
  });
}
