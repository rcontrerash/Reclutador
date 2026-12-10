import { db } from "./db";
import { Informe } from "./ia/types";
import { calcularPuntaje } from "./score";
import type { Prisma, EstadoRevision, Contratacion } from "@prisma/client";

export interface FiltrosHistorial {
  estado?: string;
  contratacion?: string;
  area?: string;
  vacanteId?: string;
}

export interface FilaHistorial {
  id: string;
  candidato: string;
  cargo: string;
  area: string;
  puntaje: number | null;
  estadoRevision: string;
  contratacion: string;
  revisor: string;
  subidoEn: Date;
  enviadoEn: Date | null;
  revisadoEn: Date | null;
  contratadoEn: Date | null;
}

const ESTADOS = ["EN_ANALISIS", "EN_REVISION", "APROBADO", "RECHAZADO"];
const CONTRAT = ["PENDIENTE", "CONTRATADO", "NO_CONTRATADO"];

export async function consultarHistorial(f: FiltrosHistorial): Promise<FilaHistorial[]> {
  const where: Prisma.CandidatoWhereInput = {};
  if (f.estado && ESTADOS.includes(f.estado)) where.estadoRevision = f.estado as EstadoRevision;
  if (f.contratacion && CONTRAT.includes(f.contratacion)) where.contratacion = f.contratacion as Contratacion;
  if (f.vacanteId) where.vacanteId = f.vacanteId;
  if (f.area) where.vacante = { area: f.area };

  const cands = await db.candidato.findMany({
    where,
    orderBy: { creadoEn: "desc" },
    include: {
      vacante: { select: { cargo: true, area: true } },
      revisor: { select: { nombre: true } },
      analisis: { take: 1, orderBy: { encoladoEn: "desc" }, select: { estado: true, resultadoJson: true } },
    },
  });

  return cands.map((c) => {
    const a = c.analisis[0];
    let puntaje: number | null = null;
    if (a?.estado === "LISTO" && a.resultadoJson) {
      const p = Informe.safeParse(a.resultadoJson);
      if (p.success) puntaje = calcularPuntaje(p.data).porcentaje;
    }
    return {
      id: c.id,
      candidato: c.nombre,
      cargo: c.vacante.cargo,
      area: c.vacante.area ?? "",
      puntaje,
      estadoRevision: c.estadoRevision,
      contratacion: c.contratacion,
      revisor: c.revisor?.nombre ?? "",
      subidoEn: c.creadoEn,
      enviadoEn: c.enviadoEn,
      revisadoEn: c.revisadoEn,
      contratadoEn: c.contratadoEn,
    };
  });
}

export async function areasDisponibles(): Promise<string[]> {
  const vs = await db.vacante.findMany({
    where: { area: { not: null } },
    select: { area: true },
    distinct: ["area"],
  });
  return vs.map((v) => v.area!).filter(Boolean).sort();
}

export const LABEL_ESTADO: Record<string, string> = {
  EN_ANALISIS: "En análisis",
  EN_REVISION: "En revisión",
  APROBADO: "Aprobado",
  RECHAZADO: "Rechazado",
};
export const LABEL_CONTRAT: Record<string, string> = {
  PENDIENTE: "Pendiente",
  CONTRATADO: "Contratado",
  NO_CONTRATADO: "No contratado",
};

export function fechaCorta(d: Date | null): string {
  return d ? d.toLocaleDateString("es-CL", { year: "2-digit", month: "2-digit", day: "2-digit" }) : "";
}
