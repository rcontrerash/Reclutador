import Link from "next/link";
import { db } from "@/lib/db";
import type { Prisma } from "@prisma/client";

export const dynamic = "force-dynamic";

const ESTADO_CHIP: Record<string, { txt: string; cls: string }> = {
  ABIERTA: { txt: "Abierta", cls: "ok" },
  PAUSADA: { txt: "Pausada", cls: "gap" },
  CERRADA: { txt: "Cerrada", cls: "neutral" },
};

const FILTROS = [
  { key: "abiertas", txt: "Abiertas" },
  { key: "pausadas", txt: "Pausadas" },
  { key: "cerradas", txt: "Cerradas" },
  { key: "todas", txt: "Todas" },
];

function whereDe(filtro: string): Prisma.VacanteWhereInput {
  switch (filtro) {
    case "pausadas":
      return { estado: "PAUSADA" };
    case "cerradas":
      return { estado: "CERRADA" };
    case "todas":
      return {};
    default:
      return { estado: "ABIERTA" };
  }
}

export default async function VacantesPage({
  searchParams,
}: {
  searchParams: Promise<{ estado?: string }>;
}) {
  const { estado } = await searchParams;
  const filtro = FILTROS.some((f) => f.key === estado) ? estado! : "abiertas";

  const vacantes = await db.vacante.findMany({
    where: whereDe(filtro),
    orderBy: { creadoEn: "desc" },
    include: { _count: { select: { candidatos: true } } },
  });

  return (
    <div>
      <div className="spread">
        <div>
          <p className="eyebrow">Vacantes</p>
          <h1>Cargos</h1>
          <p className="muted">Crea una vacante, define su perfil y carga los CV a analizar.</p>
        </div>
        <Link href="/vacantes/nueva" className="btn">+ Nueva vacante</Link>
      </div>

      {/* Filtros por estado */}
      <div className="row" style={{ gap: 8, marginTop: 16 }}>
        {FILTROS.map((f) => (
          <Link
            key={f.key}
            href={`/vacantes?estado=${f.key}`}
            className={`btn ghost`}
            style={
              f.key === filtro
                ? { background: "var(--accent-soft)", borderColor: "var(--accent)", color: "var(--accent)" }
                : undefined
            }
          >
            {f.txt}
          </Link>
        ))}
      </div>

      {vacantes.length === 0 ? (
        <div className="card empty" style={{ marginTop: 20 }}>
          No hay vacantes {filtro !== "todas" ? `(${filtro})` : ""}.{" "}
          <Link href="/vacantes/nueva">Crea una</Link>.
        </div>
      ) : (
        <div className="grid" style={{ marginTop: 16 }}>
          {vacantes.map((v) => {
            const e = ESTADO_CHIP[v.estado] ?? ESTADO_CHIP.ABIERTA;
            return (
              <Link key={v.id} href={`/vacantes/${v.id}`} className="card spread" style={{ color: "inherit" }}>
                <div>
                  <div className="row" style={{ gap: 10 }}>
                    <strong style={{ fontSize: 16 }}>{v.cargo}</strong>
                    <span className={`chip ${e.cls}`}>{e.txt}</span>
                  </div>
                  <div className="muted" style={{ fontSize: 13, marginTop: 2 }}>
                    {[v.area, v.disciplina, v.seniority].filter(Boolean).join(" · ") || "Sin clasificar"}
                  </div>
                </div>
                <span className="chip neutral">
                  {v._count.candidatos} {v._count.candidatos === 1 ? "candidato" : "candidatos"}
                </span>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
