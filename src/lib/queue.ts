import { db } from "./db";
import { procesarAnalisis } from "./analisis";

// Cola en proceso, serializada. Con motor CLI sobre UNA suscripción
// compartida, la concurrencia debe ser baja (por defecto 1) para no
// chocar con los límites del plan. Los análisis se procesan de a uno.
//
// Se mantiene como singleton en globalThis para sobrevivir al hot-reload
// de Next en desarrollo.

const CONCURRENCIA = Math.max(1, Number(process.env.QUEUE_CONCURRENCY ?? 1));

interface EstadoCola {
  pendientes: string[]; // ids de Analisis EN_COLA
  activos: number;
  recuperado: boolean;
}

const g = globalThis as unknown as { __colaAnalisis?: EstadoCola };
const cola: EstadoCola =
  g.__colaAnalisis ?? (g.__colaAnalisis = { pendientes: [], activos: 0, recuperado: false });

// Encola un análisis y dispara el procesamiento.
export function encolar(analisisId: string): void {
  if (!cola.pendientes.includes(analisisId)) cola.pendientes.push(analisisId);
  drenar();
}

function drenar(): void {
  while (cola.activos < CONCURRENCIA && cola.pendientes.length > 0) {
    const id = cola.pendientes.shift()!;
    cola.activos++;
    procesarAnalisis(id)
      .catch(() => {
        /* procesarAnalisis ya persiste el estado ERROR */
      })
      .finally(() => {
        cola.activos--;
        drenar();
      });
  }
}

// Al arrancar el servidor: reencola lo que quedó EN_COLA y reinicia lo que
// quedó ANALIZANDO (procesos cortados por un reinicio).
export async function recuperarPendientes(): Promise<void> {
  if (cola.recuperado) return;
  cola.recuperado = true;

  await db.analisis.updateMany({
    where: { estado: "ANALIZANDO" },
    data: { estado: "EN_COLA" },
  });
  const pendientes = await db.analisis.findMany({
    where: { estado: "EN_COLA" },
    select: { id: true },
    orderBy: { encoladoEn: "asc" },
  });
  for (const p of pendientes) encolar(p.id);
}

export function estadoCola(): { pendientes: number; activos: number; concurrencia: number } {
  return {
    pendientes: cola.pendientes.length,
    activos: cola.activos,
    concurrencia: CONCURRENCIA,
  };
}
