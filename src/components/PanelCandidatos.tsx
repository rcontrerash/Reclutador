"use client";

import { useEffect, useState, useRef } from "react";
import Link from "next/link";

interface CandidatoUI {
  id: string;
  nombre: string;
  archivoNombre: string | null;
  estado: string;
  puntaje?: number | null;
}

function clasePuntaje(p: number): string {
  return p >= 75 ? "ok" : p >= 50 ? "gap" : "flag";
}

const ESTADOS: Record<string, { txt: string; cls: string }> = {
  EN_COLA: { txt: "En cola", cls: "neutral" },
  ANALIZANDO: { txt: "Analizando…", cls: "gap" },
  LISTO: { txt: "Listo", cls: "ok" },
  ERROR: { txt: "Error", cls: "flag" },
  SIN_ANALISIS: { txt: "Sin análisis", cls: "neutral" },
};

export default function PanelCandidatos({
  vacanteId,
  inicial,
  puedeEditar = true,
}: {
  vacanteId: string;
  inicial: CandidatoUI[];
  puedeEditar?: boolean;
}) {
  const [candidatos, setCandidatos] = useState<CandidatoUI[]>(inicial);
  const [subiendo, setSubiendo] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  // Polling del estado mientras haya análisis en curso.
  useEffect(() => {
    const enCurso = candidatos.some((c) => c.estado === "EN_COLA" || c.estado === "ANALIZANDO");
    if (!enCurso) return;
    const t = setInterval(async () => {
      const actualizados = await Promise.all(
        candidatos.map(async (c) => {
          if (c.estado === "LISTO" || c.estado === "ERROR") return c;
          try {
            const r = await fetch(`/api/candidatos/${c.id}`, { cache: "no-store" });
            const d = await r.json();
            return { ...c, nombre: d.nombre ?? c.nombre, estado: d.estado ?? c.estado, puntaje: d.puntaje ?? c.puntaje };
          } catch {
            return c;
          }
        }),
      );
      setCandidatos(actualizados);
    }, 2500);
    return () => clearInterval(t);
  }, [candidatos]);

  async function subir(e: React.FormEvent) {
    e.preventDefault();
    const files = Array.from(fileRef.current?.files ?? []);
    if (!files.length) return;
    if (files.length > 10) {
      setError("Máximo 10 CV a la vez.");
      return;
    }
    setSubiendo(true);
    setError(null);
    const errores: string[] = [];
    for (const file of files) {
      try {
        const fd = new FormData();
        fd.append("vacanteId", vacanteId);
        fd.append("archivo", file);
        const r = await fetch("/api/candidatos/upload", { method: "POST", body: fd });
        const d = await r.json();
        if (!r.ok) throw new Error(d.error ?? "No se pudo subir.");
        setCandidatos((prev) => [
          { id: d.candidatoId, nombre: "(analizando…)", archivoNombre: file.name, estado: "EN_COLA", puntaje: null },
          ...prev,
        ]);
      } catch (err) {
        errores.push(`${file.name}: ${err instanceof Error ? err.message : String(err)}`);
      }
    }
    if (errores.length) setError(errores.join(" · "));
    if (fileRef.current) fileRef.current.value = "";
    setSubiendo(false);
  }

  return (
    <div>
      {puedeEditar && (
      <form onSubmit={subir} className="card" style={{ marginBottom: 16 }}>
        <label htmlFor="cv">Cargar CV (PDF, DOCX o TXT) — hasta 10 a la vez</label>
        <div className="row">
          <input ref={fileRef} id="cv" name="cv" type="file" multiple accept=".pdf,.docx,.txt,.md" style={{ maxWidth: 380 }} />
          <button type="submit" className="btn" disabled={subiendo}>
            {subiendo ? "Subiendo…" : "Analizar CV(s)"}
          </button>
        </div>
        {error && <p style={{ color: "var(--crit)", marginTop: 10, marginBottom: 0 }}>{error}</p>}
      </form>
      )}

      {candidatos.length === 0 ? (
        <div className="card empty">Aún no hay candidatos. Carga el primer CV.</div>
      ) : (
        <div className="table-scroll card" style={{ padding: 0 }}>
          <table>
            <thead>
              <tr>
                <th>Candidato</th>
                <th>Cumplimiento</th>
                <th>Archivo</th>
                <th>Estado</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {candidatos.map((c) => {
                const e = ESTADOS[c.estado] ?? ESTADOS.SIN_ANALISIS;
                return (
                  <tr key={c.id}>
                    <td><strong>{c.nombre}</strong></td>
                    <td>
                      {typeof c.puntaje === "number" ? (
                        <span className={`chip ${clasePuntaje(c.puntaje)}`} style={{ fontSize: 12 }}>{c.puntaje}%</span>
                      ) : (
                        <span className="muted">—</span>
                      )}
                    </td>
                    <td className="muted">{c.archivoNombre ?? "—"}</td>
                    <td><span className={`chip ${e.cls}`}><span className="dot" />{e.txt}</span></td>
                    <td>
                      {c.estado === "LISTO" ? (
                        <Link href={`/candidatos/${c.id}`}>Ver informe →</Link>
                      ) : (
                        <span className="muted">—</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
