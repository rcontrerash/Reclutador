import Link from "next/link";
import { redirect } from "next/navigation";
import { getUsuarioActual } from "@/lib/auth";
import { calcularMetricas, formatDuracion, type Metricas } from "@/lib/metrics";
import { consumoPlataforma, type Consumo } from "@/lib/claudeAccount";
import { Tile, TileGrid, Panel, BarList } from "@/components/dash";

export const dynamic = "force-dynamic";

const PERIODOS = [
  { key: "7", txt: "7 días" },
  { key: "30", txt: "30 días" },
  { key: "90", txt: "90 días" },
  { key: "todo", txt: "Todo" },
];

// Barra con color propio (para estados/semáforo).
function Fila({ label, valor, max, color, unidad = "" }: { label: string; valor: number; max: number; color: string; unidad?: string }) {
  return (
    <div title={`${label}: ${valor}${unidad}`}>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, marginBottom: 3 }}>
        <span>{label}</span>
        <strong style={{ fontVariantNumeric: "tabular-nums" }}>{valor}{unidad}</strong>
      </div>
      <div style={{ height: 8, background: "var(--surface-2)", borderRadius: 5, overflow: "hidden" }}>
        <div style={{ height: 8, width: `${Math.max(2, (valor / Math.max(max, 1)) * 100)}%`, background: color, borderRadius: 5 }} />
      </div>
    </div>
  );
}

export default async function DashboardPage({ searchParams }: { searchParams: Promise<{ dias?: string }> }) {
  const usuario = await getUsuarioActual();
  if (!usuario) redirect("/login");

  const { dias: diasParam } = await searchParams;
  const periodo = PERIODOS.some((p) => p.key === diasParam) ? diasParam! : "30";
  const dias = periodo === "todo" ? null : Number(periodo);
  const m = await calcularMetricas(dias);

  const verRRHH = usuario.rol === "RECLUTADOR" || usuario.rol === "ADMIN";
  const verGerencia = usuario.rol === "JEFATURA" || usuario.rol === "ADMIN";
  const consumo = verRRHH ? await consumoPlataforma() : null;

  return (
    <div>
      <div className="spread">
        <div>
          <p className="eyebrow">Dashboard</p>
          <h1>Panel de indicadores</h1>
        </div>
        <div className="row" style={{ gap: 6 }}>
          {PERIODOS.map((p) => (
            <Link
              key={p.key}
              href={`/dashboard?dias=${p.key}`}
              className="btn ghost"
              style={p.key === periodo ? { background: "var(--accent-soft)", borderColor: "var(--accent)", color: "var(--accent)" } : undefined}
            >
              {p.txt}
            </Link>
          ))}
        </div>
      </div>
      <p className="muted" style={{ fontSize: 12, marginTop: 4 }}>
        Métricas temporales sobre el período seleccionado; las de estado actual (vacantes abiertas, pendientes) son al día de hoy.
      </p>

      {verRRHH && <SeccionRRHH m={m} consumo={consumo} />}
      {verGerencia && <SeccionGerencia m={m} />}
    </div>
  );
}

function SeccionRRHH({ m, consumo }: { m: Metricas; consumo: { h5: Consumo; d7: Consumo } | null }) {
  const e = m.embudo;
  return (
    <section style={{ marginTop: 8 }}>
      <h2>Operación · RR.HH.</h2>
      {consumo && (
        <div className="card" style={{ marginBottom: 14 }}>
          <div className="spread" style={{ marginBottom: 4 }}>
            <strong style={{ fontSize: 14 }}>Consumo de IA de la plataforma</strong>
            <span className="muted" style={{ fontSize: 12 }}>uso propio · no es el límite oficial de la suscripción</span>
          </div>
          <div className="row" style={{ gap: 24, fontSize: 14 }}>
            <span>Últimas 5 h: <strong>{consumo.h5.count}</strong> análisis · {consumo.h5.tokens.toLocaleString("es-CL")} tokens</span>
            <span>Últimos 7 días: <strong>{consumo.d7.count}</strong> análisis · {consumo.d7.tokens.toLocaleString("es-CL")} tokens</span>
          </div>
        </div>
      )}
      <TileGrid>
        <Tile label="Vacantes abiertas" valor={m.vacAbiertas} />
        <Tile label="CVs analizados (período)" valor={m.cvAnalizados} />
        <Tile label="Tasa de aprobación" valor={`${m.tasaAprobacion}%`} sub={`de los ya decididos`} color="var(--good)" />
        <Tile label="Pendientes de revisión" valor={m.aging.length} color={m.aging.length ? "var(--warn)" : "var(--ink)"} />
      </TileGrid>

      <div className="two-col" style={{ marginTop: 14, gap: 14 }}>
        <Panel titulo="Embudo de revisión">
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <Fila label="Analizados (sin enviar)" valor={e.enAnalisis} max={e.total} color="var(--ink-faint)" />
            <Fila label="En revisión" valor={e.enRevision} max={e.total} color="var(--accent)" />
            <Fila label="Aprobados" valor={e.aprobados} max={e.total} color="var(--good)" />
            <Fila label="Rechazados" valor={e.rechazados} max={e.total} color="var(--crit)" />
          </div>
          <p className="muted" style={{ fontSize: 12, marginTop: 10 }}>
            Tasa de envío a revisión: <strong>{m.tasaEnvio}%</strong> · Total candidatos: {e.total}
          </p>
        </Panel>

        <Panel titulo={`Distribución de cumplimiento${m.cumplimientoProm != null ? ` (prom. ${m.cumplimientoProm}%)` : ""}`}>
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <Fila label="Alto (≥ 75%)" valor={m.distrib.alto} max={m.distrib.alto + m.distrib.medio + m.distrib.bajo} color="var(--good)" />
            <Fila label="Medio (50–74%)" valor={m.distrib.medio} max={m.distrib.alto + m.distrib.medio + m.distrib.bajo} color="var(--warn)" />
            <Fila label="Bajo (< 50%)" valor={m.distrib.bajo} max={m.distrib.alto + m.distrib.medio + m.distrib.bajo} color="var(--crit)" />
          </div>
        </Panel>
      </div>

      <div className="two-col" style={{ marginTop: 14, gap: 14 }}>
        <Panel titulo="Pendientes de revisión más antiguos">
          {m.aging.length === 0 ? (
            <p className="muted" style={{ fontSize: 13, margin: 0 }}>Nada pendiente. 🎉</p>
          ) : (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr><th>Candidato</th><th>Cargo</th><th>Revisor</th><th>Espera</th></tr>
                </thead>
                <tbody>
                  {m.aging.slice(0, 8).map((a) => (
                    <tr key={a.id}>
                      <td><Link href={`/candidatos/${a.id}`}>{a.nombre}</Link></td>
                      <td className="muted">{a.cargo}</td>
                      <td className="muted">{a.revisor}</td>
                      <td><span className={`chip ${a.dias >= 3 ? "flag" : "gap"}`}>{a.dias} d</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>

        <Panel titulo="Salud del motor de análisis">
          <TileGrid>
            <Tile label="Tiempo medio análisis" valor={formatDuracion(m.tiempoAnalisis)} />
            <Tile label="En cola ahora" valor={m.enCola} />
            <Tile label="Análisis con error" valor={`${m.pctError}%`} sub={`${m.errores} en total`} color={m.errores ? "var(--crit)" : "var(--ink)"} />
          </TileGrid>
        </Panel>
      </div>
    </section>
  );
}

function SeccionGerencia({ m }: { m: Metricas }) {
  return (
    <section style={{ marginTop: 24 }}>
      <h2>Gerencia · estratégico</h2>
      <TileGrid>
        <Tile label="Procesos abiertos" valor={m.vacAbiertas} />
        <Tile label="Procesos cerrados" valor={m.vacCerradas} />
        <Tile label="Tiempo medio de decisión" valor={formatDuracion(m.tiempoDecision)} sub="enviado → revisado" />
        <Tile label="Tasa de aprobación" valor={`${m.tasaAprobacion}%`} color="var(--good)" />
      </TileGrid>

      <div className="two-col" style={{ marginTop: 14, gap: 14 }}>
        <Panel titulo="Cumplimiento: aprobados vs rechazados">
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <Fila label="Aprobados (prom.)" valor={m.cumplAprob ?? 0} max={100} color="var(--good)" unidad="%" />
            <Fila label="Rechazados (prom.)" valor={m.cumplRech ?? 0} max={100} color="var(--crit)" unidad="%" />
          </div>
          <p className="muted" style={{ fontSize: 12, marginTop: 10 }}>
            ¿Las decisiones humanas se alinean con la evidencia? Idealmente los aprobados tienen mayor cumplimiento.
          </p>
        </Panel>

        <Panel titulo="Tasa de aprobación por jefatura">
          <BarList items={m.aprobPorJefatura} max={100} unidad="%" vacio="Aún no hay decisiones registradas." />
        </Panel>
      </div>

      <div className="two-col" style={{ marginTop: 14, gap: 14 }}>
        <Panel titulo="Carga por jefatura (pendientes)">
          <BarList items={m.cargaJefatura} vacio="Sin revisiones asignadas." />
        </Panel>
        <Panel titulo="Carga por reclutador (CVs subidos)">
          <BarList items={m.cargaReclutador} vacio="Sin CVs registrados con autor." />
        </Panel>
      </div>

      <div style={{ marginTop: 14 }}>
        <Panel titulo="Demanda de talento por área (vacantes activas)">
          <BarList items={m.demandaArea} vacio="Sin vacantes activas." />
        </Panel>
      </div>
    </section>
  );
}
