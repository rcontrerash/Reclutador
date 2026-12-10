import { db } from "./db";
import { Informe } from "./ia/types";
import { calcularPuntaje } from "./score";

// Agregaciones para el dashboard. `dias` limita las métricas temporales
// (null = todo el histórico); las métricas de estado actual lo ignoran.

export interface Ranking {
  nombre: string;
  valor: number;
  detalle?: string;
}
export interface Aging {
  id: string;
  nombre: string;
  cargo: string;
  revisor: string;
  dias: number;
}

export function formatDuracion(seg: number | null): string {
  if (seg == null || !isFinite(seg)) return "—";
  if (seg < 3600) return `${Math.max(1, Math.round(seg / 60))} min`;
  if (seg < 86400) return `${(seg / 3600).toFixed(1)} h`;
  return `${(seg / 86400).toFixed(1)} d`;
}

function prom(nums: number[]): number | null {
  return nums.length ? nums.reduce((a, b) => a + b, 0) / nums.length : null;
}

export async function calcularMetricas(dias: number | null) {
  const since = dias ? new Date(Date.now() - dias * 86400000) : null;
  const ahora = Date.now();

  const [vacantes, usuarios, candidatos, analisis] = await Promise.all([
    db.vacante.findMany({ select: { estado: true, area: true } }),
    db.usuario.findMany({ select: { id: true, nombre: true, rol: true } }),
    db.candidato.findMany({
      select: {
        id: true,
        nombre: true,
        estadoRevision: true,
        enviadoEn: true,
        revisadoEn: true,
        revisorId: true,
        subidoPorId: true,
        creadoEn: true,
        vacante: { select: { cargo: true, area: true } },
        analisis: {
          take: 1,
          orderBy: { encoladoEn: "desc" },
          select: { estado: true, resultadoJson: true, encoladoEn: true, finalizadoEn: true },
        },
      },
    }),
    db.analisis.findMany({ select: { estado: true, encoladoEn: true, finalizadoEn: true } }),
  ]);

  const nombreDe = new Map(usuarios.map((u) => [u.id, u.nombre]));

  // ── Vacantes ──
  const vacAbiertas = vacantes.filter((v) => v.estado === "ABIERTA").length;
  const vacPausadas = vacantes.filter((v) => v.estado === "PAUSADA").length;
  const vacCerradas = vacantes.filter((v) => v.estado === "CERRADA").length;

  const demandaAreaMap = new Map<string, number>();
  for (const v of vacantes) {
    if (v.estado === "CERRADA") continue;
    const a = v.area?.trim() || "Sin área";
    demandaAreaMap.set(a, (demandaAreaMap.get(a) ?? 0) + 1);
  }
  const demandaArea: Ranking[] = [...demandaAreaMap.entries()]
    .map(([nombre, valor]) => ({ nombre, valor }))
    .sort((a, b) => b.valor - a.valor);

  // ── Puntaje por candidato ──
  function puntajeDe(c: (typeof candidatos)[number]): number | null {
    const a = c.analisis[0];
    if (a?.estado !== "LISTO" || !a.resultadoJson) return null;
    const parsed = Informe.safeParse(a.resultadoJson);
    return parsed.success ? calcularPuntaje(parsed.data).porcentaje : null;
  }

  // ── Embudo ──
  const enAnalisis = candidatos.filter((c) => c.estadoRevision === "EN_ANALISIS").length;
  const enRevision = candidatos.filter((c) => c.estadoRevision === "EN_REVISION").length;
  const aprobados = candidatos.filter((c) => c.estadoRevision === "APROBADO").length;
  const rechazados = candidatos.filter((c) => c.estadoRevision === "RECHAZADO").length;
  const totalCand = candidatos.length;
  const enviados = enRevision + aprobados + rechazados;
  const decididos = aprobados + rechazados;
  const tasaEnvio = totalCand ? Math.round((100 * enviados) / totalCand) : 0;
  const tasaAprobacion = decididos ? Math.round((100 * aprobados) / decididos) : 0;

  // ── Backlog revisión (aging) ──
  const aging: Aging[] = candidatos
    .filter((c) => c.estadoRevision === "EN_REVISION" && c.enviadoEn)
    .map((c) => ({
      id: c.id,
      nombre: c.nombre,
      cargo: c.vacante.cargo,
      revisor: c.revisorId ? nombreDe.get(c.revisorId) ?? "—" : "—",
      dias: Math.floor((ahora - c.enviadoEn!.getTime()) / 86400000),
    }))
    .sort((a, b) => b.dias - a.dias);

  // ── Motor: throughput, salud ──
  const listos = analisis.filter((a) => a.estado === "LISTO" && a.finalizadoEn);
  const listosPeriodo = listos.filter((a) => !since || a.finalizadoEn! >= since);
  const cvAnalizados = listosPeriodo.length;
  const tiempoAnalisis = prom(
    listosPeriodo
      .filter((a) => a.encoladoEn)
      .map((a) => (a.finalizadoEn!.getTime() - a.encoladoEn.getTime()) / 1000),
  );
  const errores = analisis.filter((a) => a.estado === "ERROR").length;
  const enCola = analisis.filter((a) => a.estado === "EN_COLA" || a.estado === "ANALIZANDO").length;
  const pctError = analisis.length ? Math.round((100 * errores) / analisis.length) : 0;

  // ── Distribución de cumplimiento ──
  const puntajes = candidatos.map(puntajeDe).filter((p): p is number => p != null);
  const distrib = {
    alto: puntajes.filter((p) => p >= 75).length,
    medio: puntajes.filter((p) => p >= 50 && p < 75).length,
    bajo: puntajes.filter((p) => p < 50).length,
  };
  const cumplimientoProm = puntajes.length ? Math.round(prom(puntajes)!) : null;

  // ── Cumplimiento aprobados vs rechazados ──
  const cumplAprob = prom(
    candidatos.filter((c) => c.estadoRevision === "APROBADO").map(puntajeDe).filter((p): p is number => p != null),
  );
  const cumplRech = prom(
    candidatos.filter((c) => c.estadoRevision === "RECHAZADO").map(puntajeDe).filter((p): p is number => p != null),
  );

  // ── Tiempo medio de decisión (período) ──
  const tiempoDecision = prom(
    candidatos
      .filter(
        (c) =>
          (c.estadoRevision === "APROBADO" || c.estadoRevision === "RECHAZADO") &&
          c.enviadoEn &&
          c.revisadoEn &&
          (!since || c.revisadoEn >= since),
      )
      .map((c) => (c.revisadoEn!.getTime() - c.enviadoEn!.getTime()) / 1000),
  );

  // ── Carga por reclutador (CVs subidos) ──
  const subidosMap = new Map<string, number>();
  for (const c of candidatos) {
    if (!c.subidoPorId) continue;
    subidosMap.set(c.subidoPorId, (subidosMap.get(c.subidoPorId) ?? 0) + 1);
  }
  const cargaReclutador: Ranking[] = [...subidosMap.entries()]
    .map(([id, valor]) => ({ nombre: nombreDe.get(id) ?? "—", valor }))
    .sort((a, b) => b.valor - a.valor);

  // ── Carga y desempeño por jefatura ──
  const jefMap = new Map<string, { pend: number; aprob: number; rech: number }>();
  for (const c of candidatos) {
    if (!c.revisorId) continue;
    const j = jefMap.get(c.revisorId) ?? { pend: 0, aprob: 0, rech: 0 };
    if (c.estadoRevision === "EN_REVISION") j.pend++;
    else if (c.estadoRevision === "APROBADO") j.aprob++;
    else if (c.estadoRevision === "RECHAZADO") j.rech++;
    jefMap.set(c.revisorId, j);
  }
  const cargaJefatura: Ranking[] = [...jefMap.entries()]
    .map(([id, j]) => ({
      nombre: nombreDe.get(id) ?? "—",
      valor: j.pend,
      detalle: `${j.pend} pendientes · ${j.aprob + j.rech} resueltas`,
    }))
    .sort((a, b) => b.valor - a.valor);
  const aprobPorJefatura: Ranking[] = [...jefMap.entries()]
    .filter(([, j]) => j.aprob + j.rech > 0)
    .map(([id, j]) => ({
      nombre: nombreDe.get(id) ?? "—",
      valor: Math.round((100 * j.aprob) / (j.aprob + j.rech)),
      detalle: `${j.aprob}/${j.aprob + j.rech} aprobados`,
    }))
    .sort((a, b) => b.valor - a.valor);

  return {
    dias,
    vacAbiertas,
    vacPausadas,
    vacCerradas,
    demandaArea,
    embudo: { enAnalisis, enRevision, aprobados, rechazados, total: totalCand },
    tasaEnvio,
    tasaAprobacion,
    aging,
    cvAnalizados,
    tiempoAnalisis,
    errores,
    enCola,
    pctError,
    distrib,
    cumplimientoProm,
    cumplAprob: cumplAprob != null ? Math.round(cumplAprob) : null,
    cumplRech: cumplRech != null ? Math.round(cumplRech) : null,
    tiempoDecision,
    cargaReclutador,
    cargaJefatura,
    aprobPorJefatura,
  };
}

export type Metricas = Awaited<ReturnType<typeof calcularMetricas>>;
