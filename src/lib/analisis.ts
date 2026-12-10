import { db } from "./db";
import { obtenerProveedor, type PerfilVacante } from "./ia";

// Procesa un análisis: carga datos, invoca la IA y persiste el informe.
// Es idempotente por estado: solo actúa si aún no está LISTO.
export async function procesarAnalisis(analisisId: string): Promise<void> {
  const analisis = await db.analisis.findUnique({
    where: { id: analisisId },
    include: { candidato: { include: { vacante: true } } },
  });
  if (!analisis) return;
  if (analisis.estado === "LISTO") return;

  await db.analisis.update({
    where: { id: analisisId },
    data: { estado: "ANALIZANDO", iniciadoEn: new Date() },
  });

  try {
    const { candidato } = analisis;
    const { vacante } = candidato;

    const perfil: PerfilVacante = {
      cargo: vacante.cargo,
      perfil: [vacante.disciplina, vacante.seniority, vacante.proyecto]
        .filter(Boolean)
        .join(" · "),
      excluyentes: vacante.excluyentes,
      deseables: vacante.deseables,
      software: vacante.software,
      industrias: vacante.industrias,
    };

    const proveedor = obtenerProveedor();
    const res = await proveedor.analizar(perfil, candidato.textoExtraido);

    // Actualiza el nombre del candidato si la IA lo extrajo y estaba vacío.
    if (
      res.informe.nombre &&
      res.informe.nombre !== "No indicado" &&
      (candidato.nombre === "(sin nombre)" || !candidato.nombre)
    ) {
      await db.candidato.update({
        where: { id: candidato.id },
        data: { nombre: res.informe.nombre },
      });
    }

    await db.analisis.update({
      where: { id: analisisId },
      data: {
        estado: "LISTO",
        proveedorIa: res.proveedor,
        modelo: res.modelo,
        resultadoJson: res.informe as object,
        tokensIn: res.tokensIn,
        tokensOut: res.tokensOut,
        costoEstimado: res.costoEstimado,
        error: null,
        finalizadoEn: new Date(),
      },
    });
  } catch (err) {
    const mensaje = err instanceof Error ? err.message : String(err);
    await db.analisis.update({
      where: { id: analisisId },
      data: { estado: "ERROR", error: mensaje, finalizadoEn: new Date() },
    });
  }
}
