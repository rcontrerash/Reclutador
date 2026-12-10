import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { getUsuarioActual } from "@/lib/auth";
import {
  crearUsuario,
  cambiarClaveUsuario,
  alternarActivoUsuario,
  eliminarUsuario,
} from "@/app/actions";

export const dynamic = "force-dynamic";

const ROL_TXT: Record<string, string> = {
  ADMIN: "Administrador",
  RECLUTADOR: "Reclutador (RR.HH.)",
  JEFATURA: "Jefatura (Gerente/Subgerente)",
};

export default async function UsuariosPage() {
  const usuario = await getUsuarioActual();
  if (!usuario) redirect("/login");
  if (usuario.rol !== "ADMIN") redirect("/vacantes");

  const usuarios = await db.usuario.findMany({ orderBy: { creadoEn: "asc" } });

  return (
    <div>
      <p className="eyebrow">Administración</p>
      <h1>Usuarios</h1>
      <p className="muted">Da de alta reclutadores y jefaturas, y gestiona sus cuentas.</p>

      <h2>Nuevo usuario</h2>
      <form action={crearUsuario} className="card">
        <div className="two-col">
          <div className="field">
            <label htmlFor="nombre">Nombre</label>
            <input id="nombre" name="nombre" required placeholder="Nombre y apellido" />
          </div>
          <div className="field">
            <label htmlFor="email">Correo</label>
            <input id="email" name="email" type="email" required placeholder="persona@tuempresa.cl" />
          </div>
        </div>
        <div className="two-col">
          <div className="field">
            <label htmlFor="rol">Rol</label>
            <select id="rol" name="rol" defaultValue="RECLUTADOR">
              <option value="RECLUTADOR">Reclutador (RR.HH.)</option>
              <option value="JEFATURA">Jefatura (Gerente/Subgerente)</option>
              <option value="ADMIN">Administrador</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="clave">Contraseña inicial</label>
            <input id="clave" name="clave" type="text" required minLength={6} placeholder="mín. 6 caracteres" />
          </div>
        </div>
        <button type="submit" className="btn">Crear usuario</button>
      </form>

      <h2>Usuarios ({usuarios.length})</h2>
      <div className="table-scroll card" style={{ padding: 0 }}>
        <table>
          <thead>
            <tr>
              <th>Nombre</th>
              <th>Rol</th>
              <th>Estado</th>
              <th>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {usuarios.map((u) => {
              const esYo = u.id === usuario.id;
              return (
                <tr key={u.id}>
                  <td>
                    <strong>{u.nombre}</strong>
                    <span className="muted" style={{ display: "block", fontSize: 12 }}>{u.email}</span>
                  </td>
                  <td>{ROL_TXT[u.rol] ?? u.rol}</td>
                  <td>
                    <span className={`chip ${u.activo ? "ok" : "flag"}`}>
                      <span className="dot" />{u.activo ? "Activo" : "Inactivo"}
                    </span>
                  </td>
                  <td>
                    <div style={{ display: "flex", flexDirection: "column", gap: 8, minWidth: 240 }}>
                      {/* Cambiar contraseña */}
                      <form action={cambiarClaveUsuario} className="row" style={{ gap: 6 }}>
                        <input type="hidden" name="usuarioId" value={u.id} />
                        <input name="nueva" type="text" placeholder="nueva contraseña" minLength={6} required
                          style={{ padding: "5px 8px", fontSize: 13 }} />
                        <button type="submit" className="btn ghost" style={{ padding: "5px 10px", fontSize: 13 }}>
                          Cambiar clave
                        </button>
                      </form>
                      {/* Activar/Desactivar + Eliminar (no sobre uno mismo) */}
                      {!esYo && (
                        <div className="row" style={{ gap: 6 }}>
                          <form action={alternarActivoUsuario}>
                            <input type="hidden" name="usuarioId" value={u.id} />
                            <button type="submit" className="btn ghost" style={{ padding: "5px 10px", fontSize: 13 }}>
                              {u.activo ? "Desactivar" : "Activar"}
                            </button>
                          </form>
                          <form action={eliminarUsuario}>
                            <input type="hidden" name="usuarioId" value={u.id} />
                            <button type="submit" className="btn ghost"
                              style={{ padding: "5px 10px", fontSize: 13, color: "var(--crit)", borderColor: "var(--crit)" }}>
                              Eliminar
                            </button>
                          </form>
                        </div>
                      )}
                      {esYo && <span className="muted" style={{ fontSize: 12 }}>(tu cuenta)</span>}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
