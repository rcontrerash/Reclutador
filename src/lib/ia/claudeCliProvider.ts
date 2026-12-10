import { Informe, type PerfilVacante, type ProveedorIA, type ResultadoIA } from "./types";
import { construirPromptCompleto } from "./prompt";
import { runCli, extraerJson } from "./cliUtils";

// Proveedor que usa Claude Code (CLI) ya logueado con la suscripción.
// No guarda credenciales: el propio CLI mantiene su sesión OAuth.
//
// Invocación en modo headless:
//   claude -p --output-format json --model <modelo>   (prompt por stdin)
//
// La salida --output-format json es un sobre con metadatos; el texto del
// modelo viene en el campo `result`, y dentro esperamos nuestro JSON.
export class ClaudeCliProvider implements ProveedorIA {
  readonly nombre = "claude-cli";
  private readonly cmd: string;
  private readonly modelo: string;
  private readonly timeoutMs: number;

  constructor(opts?: { cmd?: string; modelo?: string; timeoutMs?: number }) {
    this.cmd = opts?.cmd ?? process.env.CLAUDE_CLI_PATH ?? "claude";
    this.modelo = opts?.modelo ?? process.env.CLAUDE_MODEL ?? "sonnet";
    this.timeoutMs =
      opts?.timeoutMs ?? Number(process.env.IA_TIMEOUT_SECONDS ?? 180) * 1000;
  }

  async analizar(perfil: PerfilVacante, textoCv: string): Promise<ResultadoIA> {
    const prompt = construirPromptCompleto(perfil, textoCv);
    const args = ["-p", "--output-format", "json", "--model", this.modelo];

    const { stdout, stderr, code } = await runCli(this.cmd, args, prompt, this.timeoutMs);
    if (code !== 0) {
      throw new Error(
        `Claude CLI terminó con código ${code}. ¿Está instalado y con sesión iniciada ` +
          `(ejecuta 'claude' una vez para loguearte)? Detalle: ${stderr.trim() || "(sin stderr)"}`,
      );
    }

    // Sobre de --output-format json: { type:"result", result:"...", usage:{...}, total_cost_usd, ... }
    let texto = stdout;
    let tokensIn: number | undefined;
    let tokensOut: number | undefined;
    let costoEstimado: number | undefined;
    try {
      const sobre = JSON.parse(stdout);
      if (sobre && typeof sobre.result === "string") texto = sobre.result;
      tokensIn = sobre?.usage?.input_tokens ?? undefined;
      tokensOut = sobre?.usage?.output_tokens ?? undefined;
      costoEstimado = sobre?.total_cost_usd ?? undefined;
    } catch {
      // Si no vino como sobre JSON, trabajamos con el stdout crudo.
    }

    const jsonStr = extraerJson(texto);
    const informe = Informe.parse(JSON.parse(jsonStr));

    return {
      informe,
      proveedor: this.nombre,
      modelo: this.modelo,
      tokensIn,
      tokensOut,
      costoEstimado,
      rawText: texto,
    };
  }
}
