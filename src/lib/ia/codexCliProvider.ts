import { Informe, type PerfilVacante, type ProveedorIA, type ResultadoIA } from "./types";
import { construirPromptCompleto } from "./prompt";
import { runCli, extraerJson } from "./cliUtils";

// Proveedor que usa Codex CLI (OpenAI) ya logueado con la suscripción.
// Modo no-interactivo:  codex exec  (prompt por stdin)
//
// Codex imprime el mensaje final en stdout; extraemos de ahí nuestro JSON.
// Se mantiene como alternativa intercambiable al proveedor de Claude.
export class CodexCliProvider implements ProveedorIA {
  readonly nombre = "codex-cli";
  private readonly cmd: string;
  private readonly timeoutMs: number;

  constructor(opts?: { cmd?: string; timeoutMs?: number }) {
    this.cmd = opts?.cmd ?? process.env.CODEX_CLI_PATH ?? "codex";
    this.timeoutMs =
      opts?.timeoutMs ?? Number(process.env.IA_TIMEOUT_SECONDS ?? 180) * 1000;
  }

  async analizar(perfil: PerfilVacante, textoCv: string): Promise<ResultadoIA> {
    const prompt = construirPromptCompleto(perfil, textoCv);
    // 'exec' = modo no-interactivo; el prompt va por stdin.
    const args = ["exec", "--skip-git-repo-check"];

    const { stdout, stderr, code } = await runCli(this.cmd, args, prompt, this.timeoutMs);
    if (code !== 0) {
      throw new Error(
        `Codex CLI terminó con código ${code}. ¿Está instalado y logueado ` +
          `(ejecuta 'codex' una vez)? Detalle: ${stderr.trim() || "(sin stderr)"}`,
      );
    }

    const jsonStr = extraerJson(stdout);
    const informe = Informe.parse(JSON.parse(jsonStr));

    return {
      informe,
      proveedor: this.nombre,
      rawText: stdout,
    };
  }
}
