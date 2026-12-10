// Se ejecuta una vez al arrancar el servidor Next (Node runtime).
// Reencola los análisis que quedaron pendientes tras un reinicio.
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { recuperarPendientes } = await import("./lib/queue");
    await recuperarPendientes().catch((e) =>
      console.error("[cola] recuperarPendientes falló:", e),
    );
  }
}
