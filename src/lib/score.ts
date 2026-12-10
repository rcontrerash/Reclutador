import type { Informe } from "./ia/types";

// Cálculo determinístico del % de cumplimiento a partir de la evaluación
// requisito-por-requisito de la IA. Transparente y reproducible: la IA juzga
// cada requisito (Cumple/No cumple/No indicado); el peso y la fórmula son fijos.

const PESO_EXCLUYENTE = 3;
const PESO_DESEABLE = 1;

export interface Puntaje {
  porcentaje: number; // 0-100 (cumplimiento evidenciado ponderado)
  nivel: "alto" | "medio" | "bajo";
  exclTotal: number;
  exclCumple: number;
  exclNoCumple: number;
  exclNoIndicado: number;
  desTotal: number;
  desCumple: number;
  hayExcluyenteNoCumplido: boolean;
}

type EvalItem = Informe["evaluacion_requisitos"][number];

function esExcluyente(r: EvalItem): boolean {
  // Si no viene 'tipo' (análisis antiguos), se trata como excluyente.
  return r.tipo ? r.tipo === "excluyente" : true;
}

export function calcularPuntaje(informe: Pick<Informe, "evaluacion_requisitos">): Puntaje {
  let num = 0;
  let den = 0;
  let exclTotal = 0,
    exclCumple = 0,
    exclNoCumple = 0,
    exclNoIndicado = 0,
    desTotal = 0,
    desCumple = 0;

  for (const r of informe.evaluacion_requisitos) {
    const excl = esExcluyente(r);
    const peso = excl ? PESO_EXCLUYENTE : PESO_DESEABLE;
    const cumple = r.estado === "Cumple";
    den += peso;
    if (cumple) num += peso;

    if (excl) {
      exclTotal++;
      if (r.estado === "Cumple") exclCumple++;
      else if (r.estado === "No cumple") exclNoCumple++;
      else exclNoIndicado++;
    } else {
      desTotal++;
      if (cumple) desCumple++;
    }
  }

  const porcentaje = den > 0 ? Math.round((100 * num) / den) : 0;
  const hayExcluyenteNoCumplido = exclNoCumple > 0;

  let nivel: Puntaje["nivel"];
  if (hayExcluyenteNoCumplido || porcentaje < 50) nivel = "bajo";
  else if (porcentaje >= 75) nivel = "alto";
  else nivel = "medio";

  return {
    porcentaje,
    nivel,
    exclTotal,
    exclCumple,
    exclNoCumple,
    exclNoIndicado,
    desTotal,
    desCumple,
    hayExcluyenteNoCumplido,
  };
}

export const CLASE_NIVEL: Record<Puntaje["nivel"], string> = {
  alto: "ok",
  medio: "gap",
  bajo: "flag",
};
