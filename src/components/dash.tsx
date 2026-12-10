import type { Ranking } from "@/lib/metrics";

// Tarjeta-KPI (número titular, sin gráfico).
export function Tile({
  label,
  valor,
  sub,
  color,
}: {
  label: string;
  valor: string | number;
  sub?: string;
  color?: string;
}) {
  return (
    <div className="card" style={{ padding: "16px 18px" }}>
      <div className="muted" style={{ fontSize: 12 }}>{label}</div>
      <div style={{ fontSize: 30, fontWeight: 800, lineHeight: 1.15, color: color ?? "var(--ink)", fontVariantNumeric: "tabular-nums" }}>
        {valor}
      </div>
      {sub && <div className="muted" style={{ fontSize: 12, marginTop: 2 }}>{sub}</div>}
    </div>
  );
}

// Lista de barras horizontales de un solo tono (magnitud). Valor a la derecha.
export function BarList({
  items,
  max,
  unidad = "",
  color = "var(--accent)",
  vacio = "Sin datos aún.",
}: {
  items: Ranking[];
  max?: number;
  unidad?: string;
  color?: string;
  vacio?: string;
}) {
  if (!items.length) return <p className="muted" style={{ fontSize: 13, margin: 0 }}>{vacio}</p>;
  const tope = max ?? Math.max(...items.map((i) => i.valor), 1);
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      {items.map((it, i) => (
        <div key={i} title={`${it.nombre}: ${it.valor}${unidad}`}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", fontSize: 13, marginBottom: 3, gap: 8 }}>
            <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
              {it.nombre}
              {it.detalle && <span className="muted"> · {it.detalle}</span>}
            </span>
            <strong style={{ fontVariantNumeric: "tabular-nums", flex: "none" }}>{it.valor}{unidad}</strong>
          </div>
          <div style={{ height: 8, background: "var(--surface-2)", borderRadius: 5, overflow: "hidden" }}>
            <div style={{ height: 8, width: `${Math.max(2, (it.valor / tope) * 100)}%`, background: color, borderRadius: 5 }} />
          </div>
        </div>
      ))}
    </div>
  );
}

// Contenedor de tarjetas en grilla responsiva.
export function TileGrid({ children }: { children: React.ReactNode }) {
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 12 }}>
      {children}
    </div>
  );
}

// Bloque con título de panel.
export function Panel({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <div className="card">
      <strong style={{ fontSize: 14, display: "block", marginBottom: 12 }}>{titulo}</strong>
      {children}
    </div>
  );
}
