import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { Informe } from "@/lib/ia/types";
import BotonImprimir from "@/components/BotonImprimir";
import PanelRevision from "@/components/PanelRevision";
import { getUsuarioActual } from "@/lib/auth";
import { calcularPuntaje, CLASE_NIVEL } from "@/lib/score";
import { marcarContratacion } from "@/app/actions";

const LABEL_CONTRAT: Record<string, { txt: string; cls: string }> = {
  PENDIENTE: { txt: "Pendiente", cls: "neutral" },
  CONTRATADO: { txt: "Contratado", cls: "ok" },
  NO_CONTRATADO: { txt: "No contratado", cls: "flag" },
};

function fechaCorta(d: Date | null): string | null {
  return d ? d.toLocaleString("es-CL", { dateStyle: "short", timeStyle: "short" }) : null;
}

export const dynamic = "force-dynamic";

const CHIP_ESTADO: Record<string, string> = {
  Cumple: "ok",
  "No cumple": "flag",
  "No indicado": "gap",
};

export default async function InformeCandidato({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [usuario, candidato] = await Promise.all([
    getUsuarioActual(),
    db.candidato.findUnique({
      where: { id },
      include: {
        vacante: true,
        analisis: { orderBy: { encoladoEn: "desc" }, take: 1 },
        revisor: { select: { nombre: true } },
        enviadoPor: { select: { nombre: true } },
      },
    }),
  ]);
  if (!candidato) notFound();
  if (!usuario) notFound();

  const jefaturas =
    usuario.rol === "RECLUTADOR" || usuario.rol === "ADMIN"
      ? await db.usuario.findMany({
          where: { rol: "JEFATURA", activo: true },
          select: { id: true, nombre: true },
          orderBy: { nombre: "asc" },
        })
      : [];

  const analisis = candidato.analisis[0];
  const parsed = analisis?.resultadoJson
    ? Informe.safeParse(analisis.resultadoJson)
    : null;

  return (
    <div className="lectura">
      <p className="eyebrow">
        <Link href="/vacantes">Vacantes</Link> /{" "}
        <Link href={`/vacantes/${candidato.vacanteId}`}>{candidato.vacante.cargo}</Link> / informe
      </p>
      <div className="spread">
        <h1>{candidato.nombre}</h1>
        <div className="row no-print">
          <BotonImprimir />
          <Link href={`/vacantes/${candidato.vacanteId}`} className="btn ghost">← Volver a la vacante</Link>
        </div>
      </div>

      <PanelRevision
        usuarioRol={usuario.rol}
        usuarioId={usuario.id}
        jefaturas={jefaturas}
        datos={{
          candidatoId: candidato.id,
          estadoRevision: candidato.estadoRevision,
          revisorId: candidato.revisorId,
          revisorNombre: candidato.revisor?.nombre ?? null,
          enviadoPorNombre: candidato.enviadoPor?.nombre ?? null,
          enviadoEn: fechaCorta(candidato.enviadoEn),
          comentarioRevision: candidato.comentarioRevision,
          revisadoEn: fechaCorta(candidato.revisadoEn),
        }}
      />

      <div className="card no-print" style={{ marginTop: 12, borderLeft: "3px solid var(--good)" }}>
        <div className="spread" style={{ marginBottom: 10 }}>
          <strong style={{ fontSize: 15 }}>Resultado de contratación</strong>
          <span className={`chip ${(LABEL_CONTRAT[candidato.contratacion] ?? LABEL_CONTRAT.PENDIENTE).cls}`}>
            {(LABEL_CONTRAT[candidato.contratacion] ?? LABEL_CONTRAT.PENDIENTE).txt}
            {candidato.contratadoEn ? ` · ${fechaCorta(candidato.contratadoEn)}` : ""}
          </span>
        </div>
        <form action={marcarContratacion} className="row" style={{ gap: 8, alignItems: "center" }}>
          <input type="hidden" name="candidatoId" value={candidato.id} />
          <select name="contratacion" defaultValue={candidato.contratacion} style={{ width: "auto" }}>
            <option value="PENDIENTE">Pendiente</option>
            <option value="CONTRATADO">Contratado</option>
            <option value="NO_CONTRATADO">No contratado</option>
          </select>
          <button type="submit" className="btn ghost" style={{ padding: "6px 12px" }}>Guardar resultado</button>
        </form>
      </div>

      {!analisis || analisis.estado !== "LISTO" ? (
        <div className="card" style={{ marginTop: 20 }}>
          {analisis?.estado === "ERROR" ? (
            <>
              <strong style={{ color: "var(--crit)" }}>El análisis falló.</strong>
              <p className="muted" style={{ marginBottom: 0 }}>{analisis.error}</p>
            </>
          ) : (
            <p className="muted" style={{ margin: 0 }}>El análisis aún no está listo. Vuelve en unos segundos.</p>
          )}
        </div>
      ) : !parsed?.success ? (
        <div className="card" style={{ marginTop: 20 }}>
          <strong style={{ color: "var(--crit)" }}>No se pudo interpretar el informe.</strong>
          <p className="muted">La respuesta de la IA no cumplió el esquema esperado.</p>
        </div>
      ) : (
        <Informe_ data={parsed.data} meta={analisis} />
      )}

      <p className="muted" style={{ marginTop: 28, fontSize: 12 }}>
        Este informe describe la evidencia encontrada en el CV. No constituye una decisión de
        contratación ni un descarte: la decisión es del reclutador.
      </p>
    </div>
  );
}

function Informe_({
  data,
  meta,
}: {
  data: Informe;
  meta: { proveedorIa: string | null; modelo: string | null; costoEstimado: number | null };
}) {
  const excl =
    data.cumple_excluyentes === "Si" ? "ok" : data.cumple_excluyentes === "No" ? "flag" : "gap";
  const p = calcularPuntaje(data);
  const colorNivel =
    p.nivel === "alto" ? "var(--good)" : p.nivel === "medio" ? "var(--warn)" : "var(--crit)";

  return (
    <div>
      <div className="card" style={{ marginTop: 20 }}>
        <div className="row" style={{ gap: 24, alignItems: "center" }}>
          <div style={{ textAlign: "center", paddingRight: 20, borderRight: "1px solid var(--border)" }}>
            <div className="muted" style={{ fontSize: 12 }}>Cumplimiento</div>
            <div style={{ fontSize: 40, fontWeight: 800, lineHeight: 1.1, color: colorNivel, fontVariantNumeric: "tabular-nums" }}>
              {p.porcentaje}%
            </div>
          </div>
          <div>
            <div className="muted" style={{ fontSize: 12 }}>Experiencia relevante</div>
            <strong style={{ fontSize: 20 }}>{data.anios_experiencia_relevante} años</strong>
          </div>
          <div>
            <div className="muted" style={{ fontSize: 12 }}>Cumple excluyentes</div>
            <span className={`chip ${excl}`}><span className="dot" />{data.cumple_excluyentes}</span>
          </div>
          <div>
            <div className="muted" style={{ fontSize: 12 }}>Prioridad sugerida (IA)</div>
            <span className="chip neutral">{data.prioridad_sugerida}</span>
          </div>
          <div style={{ marginLeft: "auto", textAlign: "right" }}>
            <div className="muted" style={{ fontSize: 12 }}>Contacto</div>
            <div style={{ fontSize: 13 }}>{data.email || "—"} · {data.telefono || "—"}</div>
          </div>
        </div>

        <div className="row" style={{ gap: 8, marginTop: 14, fontSize: 12.5 }}>
          <span className="chip neutral">Excluyentes ✓ {p.exclCumple}/{p.exclTotal}</span>
          {p.exclNoCumple > 0 && <span className="chip flag">✗ {p.exclNoCumple} no cumple</span>}
          {p.exclNoIndicado > 0 && <span className="chip gap">? {p.exclNoIndicado} sin evidencia</span>}
          <span className="chip neutral">Deseables ✓ {p.desCumple}/{p.desTotal}</span>
        </div>
        {p.hayExcluyenteNoCumplido && (
          <p style={{ color: "var(--crit)", fontSize: 13, margin: "10px 0 0" }}>
            ⚠ No cumple {p.exclNoCumple} requisito(s) excluyente(s) — revisar antes de avanzar.
          </p>
        )}

        <p style={{ marginBottom: 0, marginTop: 14 }}>{data.resumen}</p>
      </div>

      <h2>Evidencia por requisito</h2>
      <div className="table-scroll card" style={{ padding: 0 }}>
        <table>
          <thead>
            <tr><th>Requisito</th><th>Estado</th><th>Evidencia citada del CV</th></tr>
          </thead>
          <tbody>
            {data.evaluacion_requisitos.map((r, i) => (
              <tr key={i}>
                <td>
                  <strong>{r.requisito}</strong>
                  {r.tipo === "deseable" && (
                    <span className="muted" style={{ fontSize: 11, marginLeft: 6 }}>· deseable</span>
                  )}
                </td>
                <td>
                  <span className={`chip ${CHIP_ESTADO[r.estado] ?? "neutral"}`}>
                    <span className="dot" />{r.estado}
                  </span>
                </td>
                <td>{r.evidencia}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="two-col" style={{ marginTop: 16 }}>
        <div className="card">
          <strong style={{ fontSize: 13 }}>Fortalezas</strong>
          <p className="muted" style={{ marginBottom: 0, marginTop: 6 }}>{data.fortalezas || "—"}</p>
        </div>
        <div className="card">
          <strong style={{ fontSize: 13 }}>Brechas / alertas</strong>
          <p className="muted" style={{ marginBottom: 0, marginTop: 6 }}>{data.brechas || "—"}</p>
        </div>
      </div>

      {data.vacios_informacion.length > 0 && (
        <>
          <h2>Vacíos de información</h2>
          <div className="card">
            <ul style={{ margin: 0, paddingLeft: 18 }}>
              {data.vacios_informacion.map((v, i) => (
                <li key={i} style={{ marginBottom: 6 }}>
                  <span className="chip gap" style={{ marginRight: 8 }}>{v.tipo}</span>
                  {v.detalle}
                </li>
              ))}
            </ul>
          </div>
        </>
      )}

      {data.preguntas_validacion.length > 0 && (
        <>
          <h2>Preguntas de validación para la entrevista</h2>
          <div className="grid">
            {data.preguntas_validacion.map((q, i) => (
              <div key={i} className="card">
                <div className="eyebrow" style={{ marginBottom: 8 }}>{q.bloque.replace(/_/g, " ")}</div>
                <p style={{ fontStyle: "italic", marginTop: 0 }}>{q.pregunta}</p>
                <div style={{ fontSize: 13 }} className="muted">
                  <div><strong>Objetivo:</strong> {q.objetivo}</div>
                  <div><strong>Evidencia a buscar:</strong> {q.evidencia_a_buscar}</div>
                  <div><strong>Señal de alerta:</strong> {q.senal_alerta}</div>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      <p className="muted" style={{ marginTop: 20, fontSize: 12, fontFamily: "var(--font-mono)" }}>
        Motor: {meta.proveedorIa ?? "—"} · modelo: {meta.modelo ?? "—"}
        {meta.costoEstimado != null ? ` · costo est.: US$${meta.costoEstimado.toFixed(4)}` : ""}
      </p>
    </div>
  );
}
