import { mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";

const STORAGE_DIR = resolve(process.env.STORAGE_DIR ?? "./storage");
const CV_DIR = join(STORAGE_DIR, "cv");

// Guarda el CV subido en STORAGE_DIR/cv y devuelve la ruta relativa.
export async function guardarCv(
  buffer: Buffer,
  nombreArchivo: string,
  candidatoId: string,
): Promise<string> {
  await mkdir(CV_DIR, { recursive: true });
  const seguro = nombreArchivo.replace(/[^a-zA-Z0-9._-]/g, "_");
  const nombre = `${candidatoId}__${seguro}`;
  const ruta = join(CV_DIR, nombre);
  await writeFile(ruta, buffer);
  return join("cv", nombre); // ruta relativa a STORAGE_DIR
}
