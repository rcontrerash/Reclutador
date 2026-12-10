import { enviarARevision, decidirRevision } from "@/app/actions";
import type { Rol } from "@/lib/auth";

interface JefaturaOpt {
  id: string;
  nombre: string;
}

export interface DatosRevision {
  candidatoId: string;
  estadoRevision: "EN_ANALISIS" | "EN_REVISION" | "APROBADO" | "RECHAZADO";
  revisorId: string | null;
  revisorNombre: string | null;
  enviadoPorNombre: string | null;
  enviadoEn: string | null;
  comentarioRevision: string | null;
  revisadoEn: string | null;
}

const ESTADO: Record<string, { txt: string; cls: string }> = {
  EN_ANALISIS: { txt: "En análisis", cls: "neutral" },
  EN_REVISION: { txt: "En revisión", cls: "gap" },
  APROBADO: { txt: "Aprobado", cls: "ok" },
  RECHAZADO: { txt: "Rechazado", cls: "flag" },
};

export default function PanelRevision({
  usuarioRol,
  usuarioId,
  datos,
  jefaturas,
}: {
  usuarioRol: Rol;
  usuarioId: string;
  datos: DatosRevision;
  jefaturas: JefaturaOpt[];
}) {
  const e = ESTADO[datos.estadoRevision];
  const puedeEnviar =
    (usuarioRol === "RECLUTADOR" || usuarioRol === "ADMIN") &&
    (datos.estadoRevision === "EN_ANALISIS" || datos.estadoRevision === "RECHAZADO");
  const puedeDecidir =
    datos.estadoRevision === "EN_REVISION" &&
    (usuarioRol === "ADMIN" || (usuarioRol === "JEFATURA" && datos.revisorId === usuarioId));

  return (
    <div className="card no-print" style={{ marginTop: 20, borderLeft: "3px solid var(--accent)" }}>
      <div className="spread" style={{ marginBottom: 10 }}>
        <strong style={{ fontSize: 15 }}>Estado de revisión</strong>
        <span className={`chip ${e.cls}`}><span className="dot" />{e.txt}</span>
      </div>

      {/* Trazabilidad */}
      {datos.estadoRevision !== "EN_ANALISIS" && (
        <p className="muted" style={{ fontSize: 13, marginTop: 0 }}>
          {datos.enviadoPorNombre && <>Enviado por <b>{datos.enviadoPorNombre}</b> a <b>{datos.revisorNombre}</b>{datos.enviadoEn ? ` · ${datos.enviadoEn}` : ""}. </>}
          {datos.revisadoEn && <>Revisado el {datos.revisadoEn}.</>}
        </p>
      )}
      {datos.comentarioRevision && (
        <p style={{ fontSize: 14, marginTop: 4 }}>
          <b>Comentario de la jefatura:</b> {datos.comentarioRevision}
        </p>
      )}

      {/* RR.HH.: enviar a revisión */}
      {puedeEnviar && (
        <form action={enviarARevision} className="row" style={{ marginTop: 12, alignItems: "flex-end", gap: 10 }}>
          <input type="hidden" name="candidatoId" value={datos.candidatoId} />
          <div style={{ flex: 1, minWidth: 220 }}>
            <label htmlFor="revisorId">Enviar a revisión de…</label>
            {jefaturas.length ? (
              <select id="revisorId" name="revisorId" required>
                <option value="">Seleccione gerente / subgerente</option>
                {jefaturas.map((j) => (
                  <option key={j.id} value={j.id}>{j.nombre}</option>
                ))}
              </select>
            ) : (
              <p className="muted" style={{ margin: 0, fontSize: 13 }}>
                No hay usuarios con rol Jefatura. Pide al administrador que cree uno.
              </p>
            )}
          </div>
          {jefaturas.length > 0 && <button type="submit" className="btn">Enviar a revisión</button>}
        </form>
      )}

      {/* Jefatura: decidir */}
      {puedeDecidir && (
        <form action={decidirRevision} style={{ marginTop: 12 }}>
          <input type="hidden" name="candidatoId" value={datos.candidatoId} />
          <div className="field">
            <label htmlFor="comentario">Comentario de la revisión</label>
            <textarea id="comentario" name="comentario" placeholder="Fundamento de tu decisión…" style={{ minHeight: 70 }} />
          </div>
          <div className="row">
            <button type="submit" name="decision" value="APROBADO" className="btn" style={{ background: "var(--good)" }}>
              Aprobar
            </button>
            <button type="submit" name="decision" value="RECHAZADO" className="btn" style={{ background: "var(--crit)" }}>
              Rechazar
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
