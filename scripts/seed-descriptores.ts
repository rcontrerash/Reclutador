/**
 * Importa los descriptores de cargo (carpeta "1. Descriptores de cargo")
 * como borradores de vacante (estado PAUSADA), agrupados por área.
 *
 * Es un punto de partida: el reclutador luego afina requisitos excluyentes
 * y deseables antes de abrir la vacante. No inventa requisitos.
 *
 *   npm run seed:descriptores
 */
import { readdir, readFile, stat } from "node:fs/promises";
import { join } from "node:path";
import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();
const RAIZ = join(process.cwd(), "1. Descriptores de cargo");

// Extrae el nombre del cargo desde la línea "Nombre: XXX" o el primer título.
function extraerCargo(md: string, fallback: string): string {
  const m = md.match(/Nombre:\s*\**\s*([^\n*]+)/i);
  if (m) return titulo(m[1].trim());
  const h = md.match(/^#+\s*(.+)$/m);
  if (h) return titulo(h[1].trim());
  return fallback;
}
function extraerMision(md: string): string {
  const m = md.match(/MISI[ÓO]N DEL CARGO\.?\s*([\s\S]*?)(?:\n#|\n\*\*[A-Z])/i);
  return m ? m[1].replace(/\s+/g, " ").trim().slice(0, 400) : "";
}
function titulo(s: string): string {
  return s
    .toLowerCase()
    .replace(/\b\p{L}/gu, (c) => c.toUpperCase())
    .trim();
}

async function main() {
  let areas: string[];
  try {
    areas = (await readdir(RAIZ, { withFileTypes: true }))
      .filter((d) => d.isDirectory())
      .map((d) => d.name);
  } catch {
    console.error(`No se encontró la carpeta:\n  ${RAIZ}`);
    process.exit(1);
  }

  let creadas = 0;
  for (const area of areas) {
    const dir = join(RAIZ, area);
    const archivos = (await readdir(dir)).filter((f) => f.toLowerCase().endsWith(".md"));
    for (const archivo of archivos) {
      const ruta = join(dir, archivo);
      if (!(await stat(ruta)).isFile()) continue;
      const md = await readFile(ruta, "utf8");
      const cargo = extraerCargo(md, archivo.replace(/\.md$/i, ""));
      const mision = extraerMision(md);

      const ya = await db.vacante.findFirst({ where: { cargo, area } });
      if (ya) continue;

      await db.vacante.create({
        data: {
          cargo,
          area,
          disciplina: mision || null,
          estado: "PAUSADA",
          descriptorRef: join("1. Descriptores de cargo", area, archivo),
        },
      });
      creadas++;
    }
  }
  console.log(`Listo. ${creadas} vacantes borrador creadas desde los descriptores.`);
  await db.$disconnect();
}

main().catch(async (e) => {
  console.error(e);
  await db.$disconnect();
  process.exit(1);
});
