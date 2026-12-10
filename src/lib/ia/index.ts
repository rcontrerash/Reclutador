import type { ProveedorIA } from "./types";
import { ClaudeCliProvider } from "./claudeCliProvider";
import { CodexCliProvider } from "./codexCliProvider";

export * from "./types";

// Fábrica agnóstica: elige el proveedor según IA_PROVIDER.
// Añadir un proveedor de API (claude-api / openai-api) es solo un case más:
// el resto de la aplicación no cambia.
export function obtenerProveedor(nombre?: string): ProveedorIA {
  const clave = (nombre ?? process.env.IA_PROVIDER ?? "claude-cli").toLowerCase();
  switch (clave) {
    case "claude-cli":
      return new ClaudeCliProvider();
    case "codex-cli":
      return new CodexCliProvider();
    // case "claude-api": return new ClaudeApiProvider();   // futuro
    // case "openai-api": return new OpenAiApiProvider();    // futuro
    default:
      throw new Error(
        `IA_PROVIDER desconocido: '${clave}'. Usa 'claude-cli' o 'codex-cli'.`,
      );
  }
}
