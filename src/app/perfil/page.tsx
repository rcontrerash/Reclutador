"use client";

import { useActionState } from "react";
import { cambiarMiClave } from "@/app/actions";

export default function PerfilPage() {
  const [msg, formAction, pending] = useActionState(cambiarMiClave, undefined);
  const ok = msg?.startsWith("✔");

  return (
    <div>
      <p className="eyebrow">Mi perfil</p>
      <h1>Cambiar mi contraseña</h1>
      <p className="muted">Actualiza tu contraseña de acceso al portal.</p>

      <form action={formAction} className="card" style={{ maxWidth: 420, marginTop: 16 }}>
        <div className="field">
          <label htmlFor="actual">Contraseña actual</label>
          <input id="actual" name="actual" type="password" autoComplete="current-password" required />
        </div>
        <div className="field">
          <label htmlFor="nueva">Nueva contraseña</label>
          <input id="nueva" name="nueva" type="password" autoComplete="new-password" minLength={6} required />
        </div>
        <div className="field">
          <label htmlFor="confirmar">Confirmar nueva contraseña</label>
          <input id="confirmar" name="confirmar" type="password" autoComplete="new-password" minLength={6} required />
        </div>
        {msg && (
          <p style={{ color: ok ? "var(--good)" : "var(--crit)", fontSize: 14, margin: "0 0 12px" }}>{msg}</p>
        )}
        <button type="submit" className="btn" disabled={pending}>
          {pending ? "Guardando…" : "Cambiar contraseña"}
        </button>
      </form>
    </div>
  );
}
