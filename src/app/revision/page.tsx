import Link from "next/link";
import { db } from "@/lib/db";
import { getUsuarioActual } from "@/lib/auth";
import type { Prisma } from "@prisma/client";

export const dynamic = "force-dynamic";

const ESTADO: Record<string, { txt: string; cls: string }> = {
  EN_REVISION: { txt: "En revisión", cls: "gap" },
  APROBADO: { txt: "Aprobado", cls: "ok" },
  RECHAZADO: { txt: "Rechazado", cls: "flag" },
  EN_ANALISIS: { txt: "En análisis", cls: "neutral" },
};

export default async function RevisionPage() {
  const usuario = await getUsuarioActual();
  if (!usuario) return null;

  // Filtro según rol.
  let where: Prisma.CandidatoWhereInput;
  let subtitulo: string;
  if (usuario.rol === "JEFATURA") {
    where = { revisorId: usuario.id, estadoRevision: { not: "EN_ANALISIS" } };
    subtitulo = "Candidatos que te han enviado a revisar.";
  } else if (usuario.rol === "RECLUTADOR") {
    where = { enviadoPorId: usuario.id };
    subtitulo = "Candidatos que enviaste a revisión y su estado.";
  } else {
    where = { estadoRevision: { not: "EN_ANALISIS" } };
    subtitulo = "Todas las revisiones del sistema.";
  }

  const candidatos = await db.candidato.findMany({
    where,
    orderBy: [{ enviadoEn: "desc" }],
    include: {
      vacante: { select: { cargo: true } },
      revisor: { select: { nombre: true } },
      enviadoPor: { select: { nombre: true } },
    },
  });

  const pendientes = candidatos.filter((c) => c.estadoRevision === "EN_REVISION");
  const resueltos = candidatos.filter((c) => c.estadoRevision !== "EN_REVISION");

  return (
    <div>
      <p className="eyebrow">Revisión</p>
      <h1>Bandeja de revisión</h1>
      <p className="muted">{subtitulo}</p>

      <h2>Pendientes ({pendientes.length})</h2>
      <Tabla filas={pendientes} rol={usuario.rol} />

      <h2>Resueltos ({resueltos.length})</h2>
      <Tabla filas={resueltos} rol={usuario.rol} />
    </div>
  );
}

function Tabla({
  filas,
  rol,
}: {
  filas: {
    id: string;
    nombre: string;
    estadoRevision: string;
    vacante: { cargo: string };
    revisor: { nombre: string } | null;
    enviadoPor: { nombre: string } | null;
  }[];
  rol: string;
}) {
  if (filas.length === 0) {
    return <div className="card empty" style={{ marginBottom: 8 }}>Nada por aquí.</div>;
  }
  return (
    <div className="table-scroll card" style={{ padding: 0, marginBottom: 8 }}>
      <table>
        <thead>
          <tr>
            <th>Candidato</th>
            <th>Cargo</th>
            <th>{rol === "JEFATURA" ? "Enviado por" : "Revisor"}</th>
            <th>Estado</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {filas.map((c) => {
            const e = ESTADO[c.estadoRevision] ?? ESTADO.EN_ANALISIS;
            return (
              <tr key={c.id}>
                <td><strong>{c.nombre}</strong></td>
                <td className="muted">{c.vacante.cargo}</td>
                <td className="muted">
                  {rol === "JEFATURA" ? c.enviadoPor?.nombre ?? "—" : c.revisor?.nombre ?? "—"}
                </td>
                <td><span className={`chip ${e.cls}`}><span className="dot" />{e.txt}</span></td>
                <td><Link href={`/candidatos/${c.id}`}>Abrir →</Link></td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
