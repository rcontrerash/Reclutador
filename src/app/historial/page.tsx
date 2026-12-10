import Link from "next/link";
import { redirect } from "next/navigation";
import { getUsuarioActual } from "@/lib/auth";
import {
  consultarHistorial,
  areasDisponibles,
  LABEL_ESTADO,
  LABEL_CONTRAT,
  fechaCorta,
} from "@/lib/historial";

export const dynamic = "force-dynamic";

const CHIP_ESTADO: Record<string, string> = {
  EN_ANALISIS: "neutral",
  EN_REVISION: "gap",
  APROBADO: "ok",
  RECHAZADO: "flag",
};
const CHIP_CONTRAT: Record<string, string> = {
  PENDIENTE: "neutral",
  CONTRATADO: "ok",
  NO_CONTRATADO: "flag",
};

export default async function HistorialPage({
  searchParams,
}: {
  searchParams: Promise<{ estado?: string; contratacion?: string; area?: string }>;
}) {
  const usuario = await getUsuarioActual();
  if (!usuario) redirect("/login");

  const sp = await searchParams;
  const [filas, areas] = await Promise.all([consultarHistorial(sp), areasDisponibles()]);

  const qs = new URLSearchParams(
    Object.entries(sp).filter(([, v]) => v) as [string, string][],
  ).toString();

  return (
    <div className="pagina-ancha">
      <div className="spread">
        <div>
          <p className="eyebrow">Historial</p>
          <h1>Historial de candidatos</h1>
          <p className="muted">Todos los candidatos, su proceso, estado, resultado y fechas.</p>
        </div>
        <a href={`/api/historial/csv${qs ? `?${qs}` : ""}`} className="btn">⭳ Exportar CSV</a>
      </div>

      {/* Filtros */}
      <form method="get" className="card" style={{ marginTop: 16 }}>
        <div className="row" style={{ gap: 12, alignItems: "flex-end", flexWrap: "wrap" }}>
          <div>
            <label htmlFor="estado">Estado</label>
            <select id="estado" name="estado" defaultValue={sp.estado ?? ""} style={{ width: "auto" }}>
              <option value="">Todos</option>
              {Object.entries(LABEL_ESTADO).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="contratacion">Contratación</label>
            <select id="contratacion" name="contratacion" defaultValue={sp.contratacion ?? ""} style={{ width: "auto" }}>
              <option value="">Todas</option>
              {Object.entries(LABEL_CONTRAT).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="area">Área</label>
            <select id="area" name="area" defaultValue={sp.area ?? ""} style={{ width: "auto" }}>
              <option value="">Todas</option>
              {areas.map((a) => <option key={a} value={a}>{a}</option>)}
            </select>
          </div>
          <button type="submit" className="btn ghost">Filtrar</button>
          {qs && <Link href="/historial" className="muted" style={{ fontSize: 13 }}>Limpiar</Link>}
        </div>
      </form>

      <p className="muted" style={{ fontSize: 13, marginTop: 14 }}>{filas.length} candidato(s)</p>

      <div className="table-scroll card" style={{ padding: 0 }}>
        <table className="tabla-compacta" style={{ fontSize: 13 }}>
          <thead>
            <tr>
              <th>Candidato</th>
              <th>Proceso (cargo)</th>
              <th>Área</th>
              <th>%</th>
              <th>Estado</th>
              <th>Contratación</th>
              <th>Subido</th>
              <th>Enviado</th>
              <th>Revisado</th>
              <th>Contratado</th>
              <th>Revisor</th>
            </tr>
          </thead>
          <tbody>
            {filas.map((f) => (
              <tr key={f.id}>
                <td><Link href={`/candidatos/${f.id}`}><strong>{f.candidato}</strong></Link></td>
                <td className="muted">{f.cargo}</td>
                <td className="muted">{f.area || "—"}</td>
                <td style={{ fontVariantNumeric: "tabular-nums" }}>{f.puntaje != null ? `${f.puntaje}%` : "—"}</td>
                <td><span className={`chip ${CHIP_ESTADO[f.estadoRevision] ?? "neutral"}`}>{LABEL_ESTADO[f.estadoRevision]}</span></td>
                <td><span className={`chip ${CHIP_CONTRAT[f.contratacion] ?? "neutral"}`}>{LABEL_CONTRAT[f.contratacion]}</span></td>
                <td className="muted" style={{ whiteSpace: "nowrap" }}>{fechaCorta(f.subidoEn)}</td>
                <td className="muted" style={{ whiteSpace: "nowrap" }}>{fechaCorta(f.enviadoEn)}</td>
                <td className="muted" style={{ whiteSpace: "nowrap" }}>{fechaCorta(f.revisadoEn)}</td>
                <td className="muted" style={{ whiteSpace: "nowrap" }}>{fechaCorta(f.contratadoEn)}</td>
                <td className="muted">{f.revisor || "—"}</td>
              </tr>
            ))}
            {filas.length === 0 && (
              <tr><td colSpan={11} className="empty">Sin candidatos para este filtro.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
