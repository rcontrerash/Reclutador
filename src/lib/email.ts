import nodemailer, { type Transporter } from "nodemailer";

// Envío de correo por SMTP (cuenta de servicio dedicada). Si SMTP_HOST no
// está configurado, no falla: registra la notificación como "pendiente".

let transporter: Transporter | null | undefined;

function getTransport(): Transporter | null {
  if (transporter !== undefined) return transporter;
  if (!process.env.SMTP_HOST) {
    transporter = null;
    return null;
  }
  transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT ?? 587),
    secure: process.env.SMTP_SECURE === "true",
    auth: process.env.SMTP_USER
      ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
      : undefined,
  });
  return transporter;
}

export async function enviarCorreo(opts: {
  to: string;
  subject: string;
  html: string;
}): Promise<{ enviado: boolean }> {
  const t = getTransport();
  if (!t) {
    console.warn(`[email] SMTP no configurado — notificación pendiente: "${opts.subject}" → ${opts.to}`);
    return { enviado: false };
  }
  try {
    await t.sendMail({
      from: process.env.MAIL_FROM ?? process.env.SMTP_USER,
      to: opts.to,
      subject: opts.subject,
      html: opts.html,
    });
    return { enviado: true };
  } catch (e) {
    console.error("[email] error al enviar:", e);
    return { enviado: false };
  }
}

const APP_URL = () => (process.env.APP_URL ?? "http://localhost:3000").replace(/\/$/, "");

function plantilla(titulo: string, cuerpo: string, cta?: { texto: string; url: string }): string {
  return `<div style="font-family:Segoe UI,Arial,sans-serif;max-width:560px;margin:0 auto;color:#16202e">
    <h2 style="color:#1f5fd6;margin:0 0 12px">${titulo}</h2>
    <div style="font-size:15px;line-height:1.6">${cuerpo}</div>
    ${
      cta
        ? `<p style="margin:22px 0"><a href="${cta.url}" style="background:#1f5fd6;color:#fff;text-decoration:none;padding:10px 18px;border-radius:8px;display:inline-block">${cta.texto}</a></p>`
        : ""
    }
    <hr style="border:none;border-top:1px solid #e0e4ea;margin:22px 0">
    <p style="font-size:12px;color:#7a879b">Asistente de Reclutamiento Técnico. Este informe describe evidencia; la decisión es del reclutador y la jefatura.</p>
  </div>`;
}

// A la jefatura: un candidato fue enviado a su revisión.
export async function notificarRevisionAsignada(p: {
  aEmail: string;
  jefaturaNombre: string;
  candidatoNombre: string;
  cargo: string;
  reclutadorNombre: string;
  candidatoId: string;
}) {
  const url = `${APP_URL()}/candidatos/${p.candidatoId}`;
  return enviarCorreo({
    to: p.aEmail,
    subject: `Candidato para revisión: ${p.candidatoNombre} — ${p.cargo}`,
    html: plantilla(
      "Tienes un candidato para revisar",
      `Hola ${p.jefaturaNombre},<br><br><b>${p.reclutadorNombre}</b> (RR.HH.) te envió a revisión al candidato <b>${p.candidatoNombre}</b> para el cargo <b>${p.cargo}</b>.<br><br>Revisa el informe de evidencia y registra tu decisión en el portal.`,
      { texto: "Ver informe en el portal", url },
    ),
  });
}

// A RR.HH.: la jefatura tomó una decisión.
export async function notificarDecision(p: {
  aEmail: string;
  reclutadorNombre: string;
  candidatoNombre: string;
  cargo: string;
  jefaturaNombre: string;
  decision: "APROBADO" | "RECHAZADO";
  comentario: string;
  candidatoId: string;
}) {
  const url = `${APP_URL()}/candidatos/${p.candidatoId}`;
  const etiqueta = p.decision === "APROBADO" ? "APROBÓ" : "RECHAZÓ";
  return enviarCorreo({
    to: p.aEmail,
    subject: `Decisión de revisión (${p.decision}): ${p.candidatoNombre} — ${p.cargo}`,
    html: plantilla(
      `La jefatura ${etiqueta} al candidato`,
      `Hola ${p.reclutadorNombre},<br><br><b>${p.jefaturaNombre}</b> revisó a <b>${p.candidatoNombre}</b> (${p.cargo}) y su decisión fue: <b>${p.decision}</b>.<br><br><b>Comentario:</b><br>${p.comentario || "(sin comentario)"}`,
      { texto: "Ver informe en el portal", url },
    ),
  });
}
