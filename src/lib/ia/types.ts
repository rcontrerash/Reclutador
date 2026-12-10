import { z } from "zod";

// ─────────────────────────────────────────────────────────────
// Esquema del INFORME DE EVIDENCIA que la IA debe devolver.
// Basado en el esquema ya validado del flujo n8n original,
// ampliado con "vacios_informacion" y "preguntas_validacion".
//
// Principio rector: describe la EVIDENCIA, nunca decide por el
// reclutador. Todos los estados califican la información, no a la
// persona.
// ─────────────────────────────────────────────────────────────

export const EstadoRequisito = z.enum(["Cumple", "No cumple", "No indicado"]);

export const EvaluacionRequisito = z.object({
  requisito: z.string(),
  // De qué lista proviene el requisito. Opcional para compatibilidad con
  // análisis antiguos; en análisis nuevos la IA siempre lo indica.
  tipo: z.enum(["excluyente", "deseable"]).optional(),
  estado: EstadoRequisito,
  // Evidencia textual literal citada del CV (o "No indicado").
  evidencia: z.string(),
});

export const VacioInformacion = z.object({
  // p.ej. "experiencia_no_cuantificada", "periodo_sin_explicar",
  //       "competencia_sin_evidencia", "certificacion_sin_fecha",
  //       "proyecto_sin_rol", "discrepancia_fechas"
  tipo: z.string(),
  detalle: z.string(),
});

export const PreguntaValidacion = z.object({
  // "experiencia" | "conocimiento_tecnico" | "resolucion_problemas" | "experiencia_declarada"
  bloque: z.string(),
  pregunta: z.string(),
  objetivo: z.string(),
  evidencia_a_buscar: z.string(),
  senal_alerta: z.string(),
});

export const Informe = z.object({
  nombre: z.string(),
  email: z.string(),
  telefono: z.string(),
  anios_experiencia_relevante: z.number(),
  resumen: z.string(),
  cumple_excluyentes: z.enum(["Si", "No", "Revisar"]),
  evaluacion_requisitos: z.array(EvaluacionRequisito),
  fortalezas: z.string(),
  brechas: z.string(),
  vacios_informacion: z.array(VacioInformacion),
  preguntas_validacion: z.array(PreguntaValidacion),
  prioridad_sugerida: z.enum(["Alta", "Media", "Baja"]),
});

export type Informe = z.infer<typeof Informe>;
export type EvaluacionRequisito = z.infer<typeof EvaluacionRequisito>;

// ─────────────────────────────────────────────────────────────
// Contrato agnóstico de proveedor de IA.
// Toda implementación (CLI o API) recibe el mismo prompt y
// devuelve el mismo resultado estructurado.
// ─────────────────────────────────────────────────────────────

export interface PerfilVacante {
  cargo: string;
  perfil: string; // misión / descripción del cargo
  excluyentes: string;
  deseables: string;
  software?: string;
  industrias?: string;
}

export interface ResultadoIA {
  informe: Informe;
  proveedor: string;
  modelo?: string;
  tokensIn?: number;
  tokensOut?: number;
  costoEstimado?: number;
  rawText: string; // texto crudo devuelto (para auditoría / depuración)
}

export interface ProveedorIA {
  readonly nombre: string;
  analizar(perfil: PerfilVacante, textoCv: string): Promise<ResultadoIA>;
}
