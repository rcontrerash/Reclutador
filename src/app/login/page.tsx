"use client";

import { useActionState } from "react";
import { iniciarSesion } from "@/app/auth-actions";

export default function LoginPage() {
  const [error, formAction, pending] = useActionState(iniciarSesion, undefined);

  return (
    <div style={{ minHeight: "70vh", display: "grid", placeItems: "center" }}>
      <div className="card" style={{ width: 360, maxWidth: "90vw" }}>
        <p className="eyebrow">Reclutamiento Técnico</p>
        <h1 style={{ fontSize: 22, marginBottom: 4 }}>Ingresar</h1>
        <p className="muted" style={{ fontSize: 14, marginTop: 0 }}>Acceso al portal.</p>

        <form action={formAction} style={{ marginTop: 16 }}>
          <div className="field">
            <label htmlFor="email">Correo</label>
            <input id="email" name="email" type="email" autoComplete="username" required />
          </div>
          <div className="field">
            <label htmlFor="clave">Contraseña</label>
            <input id="clave" name="clave" type="password" autoComplete="current-password" required />
          </div>
          {error && (
            <p style={{ color: "var(--crit)", fontSize: 14, margin: "0 0 12px" }}>{error}</p>
          )}
          <button type="submit" className="btn" style={{ width: "100%" }} disabled={pending}>
            {pending ? "Ingresando…" : "Ingresar"}
          </button>
        </form>
      </div>
    </div>
  );
}
