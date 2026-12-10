import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import PanelCandidatos from "@/components/PanelCandidatos";
import { getUsuarioActual } from "@/lib/auth";
import { Informe } from "@/lib/ia/types";
import { calcularPuntaje } from "@/lib/score";
import { cambiarEstadoVacante } from "@/app/actions";

const ESTADO_CHIP: Record<string, { txt: string; cls: string }> = {
  ABIERTA: { txt: "Abierta", cls: "ok" },
  PAUSADA: { txt: "Pausada", cls: "gap" },
  CERRADA: { txt: "Cerrada", cls: "neutral" },
};

export const dynamic = "force-dynamic";

function listaAItems(texto: string): string[] {
  return texto
    .split("\n")
    .map((l) => l.replace(/^[-*•]\s*/, "").trim())
    .filter(Boolean);
}

export default async function VacanteDetalle({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const usuario = await getUsuarioActual();
  const puedeEditar = usuario?.rol === "RECLUTADOR" || usuario?.rol === "ADMIN";
  const vacante = await db.vacante.findUnique({
    where: { id },
    include: {
      candidatos: {
        orderBy: { creadoEn: "desc" },
        include: { analisis: { orderBy: { encoladoEn: "desc" }, take: 1 } },
      },
    },
  });
  if (!vacante) notFound();

  const excluyentes = listaAItems(vacante.excluyentes);
  const deseables = listaAItems(vacante.deseables);

  const candidatos = vacante.candidatos
    .map((c) => {
      const a = c.analisis[0];
      let puntaje: number | null = null;
      if (a?.estado === "LISTO" && a.resultadoJson) {
        const parsed = Informe.safeParse(a.resultadoJson);
        if (parsed.success) puntaje = calcularPuntaje(parsed.data).porcentaje;
      }
      return {
        id: c.id,
        nombre: c.nombre,
        archivoNombre: c.archivoNombre,
        estado: a?.estado ?? "SIN_ANALISIS",
        puntaje,
      };
    })
    .sort((x, y) => (y.puntaje ?? -1) - (x.puntaje ?? -1));

  return (
    <div>
      <p className="eyebrow">
        <Link href="/vacantes">Vacantes</Link> / {vacante.area ?? "cargo"}
      </p>
      <div className="row" style={{ gap: 12, alignItems: "center" }}>
        <h1 style={{ margin: 0 }}>{vacante.cargo}</h1>
        <span className={`chip ${(ESTADO_CHIP[vacante.estado] ?? ESTADO_CHIP.ABIERTA).cls}`}>
          {(ESTADO_CHIP[vacante.estado] ?? ESTADO_CHIP.ABIERTA).txt}
        </span>
      </div>
      <p className="muted">
        {[vacante.disciplina, vacante.seniority, vacante.proyecto, vacante.modalidad]
          .filter(Boolean)
          .join(" · ") || "Sin clasificar"}
        {vacante.experienciaMin ? ` · ${vacante.experienciaMin}+ años` : ""}
      </p>

      {puedeEditar && (
        <form action={cambiarEstadoVacante} className="row" style={{ gap: 8, alignItems: "center", marginTop: 4 }}>
          <input type="hidden" name="vacanteId" value={vacante.id} />
          <span className="muted" style={{ fontSize: 13 }}>Cambiar estado:</span>
          <select name="estado" defaultValue={vacante.estado} style={{ width: "auto" }}>
            <option value="ABIERTA">Abierta</option>
            <option value="PAUSADA">Pausada</option>
            <option value="CERRADA">Cerrada (proceso terminado)</option>
          </select>
          <button type="submit" className="btn ghost" style={{ padding: "6px 12px" }}>Guardar</button>
        </form>
      )}

      <h2>Perfil del cargo</h2>
      <div className="two-col">
        <div className="card">
          <strong style={{ fontSize: 13 }}>Excluyentes (obligatorios)</strong>
          {excluyentes.length ? (
            <ul style={{ margin: "8px 0 0", paddingLeft: 18 }}>
              {excluyentes.map((r, i) => (
                <li key={i}>{r}</li>
              ))}
            </ul>
          ) : (
            <p className="muted" style={{ margin: "8px 0 0" }}>Sin requisitos excluyentes.</p>
          )}
        </div>
        <div className="card">
          <strong style={{ fontSize: 13 }}>Deseables (suman)</strong>
          {deseables.length ? (
            <ul style={{ margin: "8px 0 0", paddingLeft: 18 }}>
              {deseables.map((r, i) => (
                <li key={i}>{r}</li>
              ))}
            </ul>
          ) : (
            <p className="muted" style={{ margin: "8px 0 0" }}>Sin requisitos deseables.</p>
          )}
        </div>
      </div>

      <h2>Candidatos</h2>
      <PanelCandidatos vacanteId={vacante.id} inicial={candidatos} puedeEditar={puedeEditar} />
    </div>
  );
}
