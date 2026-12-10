import { spawn } from "node:child_process";

export interface RunCliResult {
  stdout: string;
  stderr: string;
  code: number | null;
}

// Ejecuta un comando pasándole `input` por stdin, con timeout.
export function runCli(
  cmd: string,
  args: string[],
  input: string,
  timeoutMs: number,
): Promise<RunCliResult> {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, {
      // En Windows los CLIs suelen ser .cmd/.ps1 → shell:true los resuelve.
      shell: process.platform === "win32",
      windowsHide: true,
    });

    let stdout = "";
    let stderr = "";
    let settled = false;

    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      child.kill("SIGKILL");
      reject(new Error(`El CLI '${cmd}' superó el tiempo límite (${timeoutMs} ms).`));
    }, timeoutMs);

    child.stdout.on("data", (d) => (stdout += d.toString()));
    child.stderr.on("data", (d) => (stderr += d.toString()));

    child.on("error", (err) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      reject(new Error(`No se pudo ejecutar '${cmd}': ${err.message}`));
    });

    child.on("close", (code) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve({ stdout, stderr, code });
    });

    // Enviamos el prompt por stdin (evita límites de longitud de argumentos).
    child.stdin.write(input);
    child.stdin.end();
  });
}

// Extrae el primer objeto JSON balanceado de un texto que puede traer ruido.
export function extraerJson(texto: string): string {
  const inicio = texto.indexOf("{");
  if (inicio === -1) throw new Error("La respuesta no contiene JSON.");

  let profundidad = 0;
  let enString = false;
  let escape = false;

  for (let i = inicio; i < texto.length; i++) {
    const c = texto[i];
    if (escape) {
      escape = false;
      continue;
    }
    if (c === "\\") {
      escape = true;
      continue;
    }
    if (c === '"') enString = !enString;
    if (enString) continue;
    if (c === "{") profundidad++;
    else if (c === "}") {
      profundidad--;
      if (profundidad === 0) return texto.slice(inicio, i + 1);
    }
  }
  throw new Error("No se encontró un objeto JSON completo en la respuesta.");
}
