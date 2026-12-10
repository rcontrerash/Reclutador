import { redirect } from "next/navigation";
import { getUsuarioActual } from "@/lib/auth";
import { estadoCuentaClaude, consumoPlataforma } from "@/lib/claudeAccount";
import { desconectarClaude } from "@/app/actions";
import { Tile, TileGrid, Panel } from "@/components/dash";

export const dynamic = "force-dynamic";

export default async function CuentaPage() {
  const usuario = await getUsuarioActual();
  if (!usuario) redirect("/login");
  if (usuario.rol !== "ADMIN") redirect("/dashboard");

  const [cuenta, consumo] = await Promise.all([estadoCuentaClaude(), consumoPlataforma()]);

  return (
    <div>
      <p className="eyebrow">Administración</p>
      <h1>Cuenta de Claude (motor de IA)</h1>
      <p className="muted">La suscripción conectada en el servidor es el motor que analiza los CV.</p>

      <div className="card" style={{ marginTop: 16 }}>
        <div className="spread" style={{ marginBottom: 12 }}>
          <strong style={{ fontSize: 15 }}>Cuenta conectada</strong>
          <span className={`chip ${cuenta.loggedIn ? "ok" : "flag"}`}>
            <span className="dot" />{cuenta.loggedIn ? "Conectada" : "Sin conexión"}
          </span>
        </div>
        {cuenta.loggedIn ? (
          <table style={{ width: "auto" }}>
            <tbody>
              <tr><td className="muted">Correo</td><td><strong>{cuenta.email ?? "—"}</strong></td></tr>
              <tr><td className="muted">Organización</td><td>{cuenta.orgName ?? "—"}</td></tr>
              <tr><td className="muted">Plan</td><td>{cuenta.subscriptionType ?? "—"}</td></tr>
              <tr><td className="muted">Método</td><td>{cuenta.authMethod ?? "—"}</td></tr>
            </tbody>
          </table>
        ) : (
          <p style={{ color: "var(--crit)" }}>No hay una cuenta de Claude conectada. Los análisis fallarán hasta reconectar. {cuenta.error && <span className="muted">({cuenta.error})</span>}</p>
        )}

        {cuenta.loggedIn && (
          <form action={desconectarClaude} style={{ marginTop: 14 }}>
            <button type="submit" className="btn" style={{ background: "var(--crit)" }}>
              Desconectar esta cuenta
            </button>
            <span className="muted" style={{ fontSize: 12, marginLeft: 10 }}>
              ⚠ Detiene los análisis hasta reconectar en el servidor.
            </span>
          </form>
        )}
      </div>

      <div className="card" style={{ marginTop: 14, borderLeft: "3px solid var(--accent)" }}>
        <strong style={{ fontSize: 14, display: "block", marginBottom: 6 }}>Conectar otra cuenta</strong>
        <p className="muted" style={{ fontSize: 13, marginTop: 0 }}>
          Por seguridad, el inicio de sesión requiere un navegador en el servidor. En la VM, con el servicio activo, ejecuta:
        </p>
        <pre style={{ background: "var(--surface-2)", padding: "10px 12px", borderRadius: 8, fontSize: 13, overflowX: "auto" }}>
          claude auth logout{"\n"}claude auth login --email nueva-cuenta@tuempresa.cl</pre>
        <p className="muted" style={{ fontSize: 12, marginBottom: 0 }}>
          Sigue el enlace del navegador para autorizar. Al terminar, esta página mostrará la nueva cuenta.
        </p>
      </div>

      <h2>Consumo de la plataforma</h2>
      <p className="muted" style={{ fontSize: 13, marginTop: -8 }}>
        Uso propio del portal (análisis, tokens y costo estimado). <strong>No</strong> es el % de límite oficial de la
        suscripción — ese solo se ve en la app de Claude; el CLI no lo expone a terceros.
      </p>
      <div className="two-col">
        <Panel titulo="Últimas 5 horas">
          <TileGrid>
            <Tile label="Análisis" valor={consumo.h5.count} />
            <Tile label="Tokens" valor={consumo.h5.tokens.toLocaleString("es-CL")} />
            <Tile label="Costo est. (ref.)" valor={`US$${consumo.h5.costo.toFixed(2)}`} />
          </TileGrid>
        </Panel>
        <Panel titulo="Últimos 7 días">
          <TileGrid>
            <Tile label="Análisis" valor={consumo.d7.count} />
            <Tile label="Tokens" valor={consumo.d7.tokens.toLocaleString("es-CL")} />
            <Tile label="Costo est. (ref.)" valor={`US$${consumo.d7.costo.toFixed(2)}`} />
          </TileGrid>
        </Panel>
      </div>
    </div>
  );
}
