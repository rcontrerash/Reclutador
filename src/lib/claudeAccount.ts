import { db } from "./db";
import { runCli } from "./ia/cliUtils";

const CMD = () => process.env.CLAUDE_CLI_PATH ?? "claude";
const TIMEOUT = 20000;

export interface EstadoCuenta {
  loggedIn: boolean;
  email?: string;
  orgName?: string;
  subscriptionType?: string;
  authMethod?: string;
  error?: string;
}

// Consulta la cuenta de Claude conectada en el servidor (claude auth status).
export async function estadoCuentaClaude(): Promise<EstadoCuenta> {
  try {
    const { stdout, code } = await runCli(CMD(), ["auth", "status"], "", TIMEOUT);
    const ini = stdout.indexOf("{");
    if (ini !== -1) {
      const j = JSON.parse(stdout.slice(ini));
      return {
        loggedIn: !!j.loggedIn,
        email: j.email,
        orgName: j.orgName,
        subscriptionType: j.subscriptionType,
        authMethod: j.authMethod,
      };
    }
    return { loggedIn: false, error: code === 0 ? "Respuesta no reconocida." : "No hay sesión activa." };
  } catch (e) {
    return { loggedIn: false, error: e instanceof Error ? e.message : String(e) };
  }
}

// Desconecta la cuenta (claude auth logout). Solo debe llamarse desde una acción admin.
export async function desconectarCuentaClaude(): Promise<{ ok: boolean; detalle: string }> {
  try {
    const { stdout, stderr, code } = await runCli(CMD(), ["auth", "logout"], "", TIMEOUT);
    return { ok: code === 0, detalle: (stdout || stderr || "").trim() || "Sesión cerrada." };
  } catch (e) {
    return { ok: false, detalle: e instanceof Error ? e.message : String(e) };
  }
}

// Consumo propio de la plataforma en ventanas de 5 h y 7 días.
// (NO es el % de límite oficial de la suscripción — ese no lo expone el CLI.)
export interface Consumo {
  count: number;
  tokens: number;
  costo: number;
}
export async function consumoPlataforma(): Promise<{ h5: Consumo; d7: Consumo }> {
  const ahora = Date.now();
  const desde5h = new Date(ahora - 5 * 3600 * 1000);
  const desde7d = new Date(ahora - 7 * 86400 * 1000);

  const [r5, r7] = await Promise.all([
    db.analisis.findMany({ where: { finalizadoEn: { gte: desde5h } }, select: { tokensIn: true, tokensOut: true, costoEstimado: true } }),
    db.analisis.findMany({ where: { finalizadoEn: { gte: desde7d } }, select: { tokensIn: true, tokensOut: true, costoEstimado: true } }),
  ]);

  const agg = (rows: { tokensIn: number | null; tokensOut: number | null; costoEstimado: number | null }[]): Consumo => ({
    count: rows.length,
    tokens: rows.reduce((a, r) => a + (r.tokensIn ?? 0) + (r.tokensOut ?? 0), 0),
    costo: rows.reduce((a, r) => a + (r.costoEstimado ?? 0), 0),
  });

  return { h5: agg(r5), d7: agg(r7) };
}
