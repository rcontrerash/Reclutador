import type { PerfilVacante } from "./types";

// Instrucción de sistema — reutiliza y amplía la del flujo n8n original.
export const SYSTEM_PROMPT = [
  "Eres un asistente de selección de personal para el área de RR.HH.",
  "Tu rol es ASISTIR a un reclutador humano, NO decidir ni descartar candidatos.",
  "Analizas un CV frente a los requisitos de un cargo y devuelves SIEMPRE un único objeto JSON válido, sin ningún texto antes ni después.",
  "Reglas estrictas:",
  "(1) No inventes datos. Si algo no aparece en el CV, usa \"No indicado\".",
  "(2) Para cada requisito cita la evidencia textual LITERAL del CV entre comillas.",
  "(3) No infieras género, edad ni nacionalidad, y no penalices vacíos laborales.",
  "(4) Las discrepancias (p.ej. fechas que no cuadran con los años declarados) NO son acusaciones: conviértelas en un vacío de información y una pregunta de validación.",
  "(5) 'cumple_excluyentes' = 'Revisar' cuando falte información para determinarlo con certeza.",
].join("\n");

// Construye el prompt de usuario con el perfil + el CV y el contrato de salida JSON.
export function construirPrompt(perfil: PerfilVacante, textoCv: string): string {
  return [
    "PERFIL DEL CARGO:",
    `Cargo: ${perfil.cargo}`,
    perfil.perfil || "",
    "",
    "REQUISITOS EXCLUYENTES (obligatorios):",
    perfil.excluyentes || "(no especificados)",
    "",
    "REQUISITOS DESEABLES (suman, no obligan):",
    perfil.deseables || "(no especificados)",
    "",
    perfil.software ? `SOFTWARE / HERRAMIENTAS RELEVANTES:\n${perfil.software}\n` : "",
    perfil.industrias ? `EXPERIENCIA INDUSTRIAL RELEVANTE:\n${perfil.industrias}\n` : "",
    "Devuelve un JSON con EXACTAMENTE estas claves:",
    "  nombre (string), email (string), telefono (string),",
    "  anios_experiencia_relevante (number),",
    "  resumen (string de 4-5 líneas),",
    "  cumple_excluyentes (\"Si\" | \"No\" | \"Revisar\"),",
    "  evaluacion_requisitos (array de {requisito, tipo:\"excluyente\"|\"deseable\", estado:\"Cumple\"|\"No cumple\"|\"No indicado\", evidencia})",
    "     — incluye TODOS los requisitos, con 'tipo' según la lista de la que provienen (excluyente vs deseable),",
    "  fortalezas (string), brechas (string),",
    "  vacios_informacion (array de {tipo, detalle}) — información faltante o no verificable,",
    "  preguntas_validacion (array de {bloque, pregunta, objetivo, evidencia_a_buscar, senal_alerta})",
    "     — preguntas específicas de entrevista para validar lo declarado; bloque ∈",
    "       {experiencia, conocimiento_tecnico, resolucion_problemas, experiencia_declarada},",
    "  prioridad_sugerida (\"Alta\" | \"Media\" | \"Baja\").",
    "",
    "CV DEL CANDIDATO:",
    textoCv,
  ]
    .filter((l) => l !== "")
    .join("\n");
}

// Prompt completo (system + user) para CLIs que reciben un solo texto.
export function construirPromptCompleto(perfil: PerfilVacante, textoCv: string): string {
  return `${SYSTEM_PROMPT}\n\n${construirPrompt(perfil, textoCv)}`;
}
