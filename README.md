# Asistente de Reclutamiento Técnico

Plataforma web interna que analiza CV **contra el perfil de un cargo** y entrega
**evidencia documentada, vacíos de información y preguntas de validación** para la
entrevista. La IA **asiste**; el reclutador **decide**.

Motor de IA **agnóstico**: arranca usando **Claude Code / Codex CLI ya logueados
con la suscripción** (sin comprar API, una sola cuenta de organización). El día que
haga falta escalar, se cambia a la API sin reescribir la app.

---

> ⚠️ **Advertencia (vibecoding).** Este proyecto fue desarrollado mayormente mediante
> *vibecoding* (programación asistida por IA). Se publica **tal cual**, con fines de
> referencia y aprendizaje, **sin garantías** de ningún tipo. No ha pasado una
> auditoría de seguridad formal: **revísalo y pruébalo antes de usarlo en producción**.
> Trata datos personales (CVs), así que valida el cumplimiento normativo que te aplique
> (en Chile, Ley 19.628 / 21.719) antes de desplegarlo.

---

## Capturas

> Las capturas son de referencia; nombres y correos de candidatos/usuarios están
> ocultos y los datos son de demostración.

**Vacantes y perfil del cargo**

| Lista de cargos | Detalle de vacante |
|---|---|
| ![Vacantes](capturas/01-vacantes.png) | ![Detalle de vacante](capturas/02-vacante-detalle.png) |

**Informe del candidato (evidencia, no decisión)**

| Resumen y % de cumplimiento | Evidencia por requisito |
|---|---|
| ![Informe · resumen](capturas/03-informe-resumen.png) | ![Informe · evidencia](capturas/04-informe-evidencia.png) |

| Fortalezas, brechas y vacíos | Preguntas de validación |
|---|---|
| ![Informe · brechas](capturas/05-informe-brechas-vacios.png) | ![Informe · preguntas](capturas/06-informe-preguntas.png) |

**Gestión**

| Historial | Cuenta de IA | Usuarios |
|---|---|---|
| ![Historial](capturas/07-historial.png) | ![Cuenta de IA](capturas/08-cuenta-ia.png) | ![Usuarios](capturas/09-usuarios.png) |

---

## Requisitos

- **Node.js 20+** (probado con 24)
- **PostgreSQL** accesible (local o servidor interno)
- **Claude Code** (`claude`) **o Codex CLI** (`codex`) instalado y **con sesión
  iniciada** en la máquina/servidor que corre la app
  - Verifica con: `claude` (haz login una vez) — luego `claude -p "hola"` debe responder

## Puesta en marcha

```bash
# 1. Dependencias
npm install

# 2. Configuración
cp .env.example .env      # ajusta DATABASE_URL, IA_PROVIDER, CLAUDE_MODEL…

# 3. Base de datos (crea las tablas)
npm run db:push

# 4. (Opcional) Importar los descriptores de ejemplo como vacantes borrador
npm run seed:descriptores

# 5. Levantar
npm run dev               # http://localhost:3000
```

### PostgreSQL rápido con Docker

```bash
docker run --name reclutador-db -e POSTGRES_PASSWORD=reclutador \
  -e POSTGRES_DB=reclutador -p 5432:5432 -d postgres:16
```

## Flujo

1. **Vacantes → Nueva vacante**: define cargo, excluyentes y deseables.
2. En la vacante, **carga un CV** (PDF/DOCX/TXT). Se extrae el texto y se **encola** el análisis.
3. La cola procesa **de a uno** (una suscripción compartida) invocando el CLI.
4. Cuando queda **Listo**, abre **Ver informe →**: tabla de evidencia por requisito,
   vacíos de información y preguntas de validación para la entrevista.

## Arquitectura

```
Navegador (red interna)
      │
      ▼
Next.js (App Router)  ── PostgreSQL (Prisma)
      │
      ├─ /api/candidatos/upload  → extrae texto, guarda CV, encola análisis
      ├─ cola en proceso (QUEUE_CONCURRENCY=1)
      └─ capa IA agnóstica
             ├─ ClaudeCliProvider → spawn `claude -p --output-format json`
             └─ CodexCliProvider  → spawn `codex exec`
```

Piezas clave:

| Archivo | Rol |
|---|---|
| `src/lib/ia/types.ts` | Esquema del informe (Zod) + contrato `ProveedorIA` |
| `src/lib/ia/prompt.ts` | Prompt de sistema y usuario (reusa el del flujo n8n) |
| `src/lib/ia/claudeCliProvider.ts` | Invoca Claude Code por stdin, parsea JSON |
| `src/lib/ia/codexCliProvider.ts` | Invoca Codex CLI (alternativa) |
| `src/lib/ia/index.ts` | Fábrica agnóstica (elige por `IA_PROVIDER`) |
| `src/lib/queue.ts` | Cola serializada + recuperación al reinicio |
| `src/lib/analisis.ts` | Orquesta un análisis y persiste el informe |
| `src/lib/extract.ts` | Extrae texto de PDF/DOCX/TXT |

## Notas importantes

- **Sin credenciales guardadas**: la app **no** almacena usuario/clave. Usa la sesión
  OAuth que ya mantiene el CLI. Si la sesión expira, hay que re-loguear el CLI en el servidor.
- **Límites de la suscripción**: el tope de uso es de la cuenta (compartida por el equipo).
  Para volumen alto/concurrente conviene migrar a API — solo se agrega un proveedor en `src/lib/ia`.
- **Datos personales**: los CV contienen datos personales (Ley 19.628 / 21.719). Se guardan
  en `./storage` (fuera del repo). Define retención y consentimiento antes de producción.

## Usuarios, roles y correo

**Roles:** `ADMIN` (gestiona usuarios), `RECLUTADOR` (RR.HH.: vacantes, análisis, envía a
revisión), `JEFATURA` (gerente/subgerente: aprueba/rechaza con comentario).

**Primer administrador** (crea el resto desde el portal, en /admin/usuarios):
```bash
node --env-file=.env scripts/crear-admin.mjs admin@tuempresa.cl "ClaveSegura" "Administrador" ADMIN
```

**Flujo de revisión:** RR.HH. analiza un CV → si califica, "Enviar a revisión" eligiendo una
jefatura → la jefatura recibe correo con enlace al informe → aprueba/rechaza con comentario en el
portal → RR.HH. recibe correo con la decisión.

**Correo (SMTP):** configura `SMTP_*` en `.env` con una cuenta de servicio dedicada (p.ej. Gmail con
"contraseña de aplicación"). Si `SMTP_HOST` queda vacío, el sistema funciona igual pero no envía
correos (los registra como pendientes en el log). Requiere también `AUTH_SECRET` (cadena aleatoria)
y `APP_URL` (para los enlaces de los correos).

## Despliegue en servidor interno (Windows)

Esta app **no usa XAMPP** (no es PHP/Apache/MySQL). En el equipo destino instala:

1. **Node.js LTS 20+** — https://nodejs.org (instalador Windows).
2. **PostgreSQL 16** — https://www.postgresql.org/download/windows/
   - Durante la instalación define una contraseña para el usuario `postgres` y deja el puerto `5432`.
   - Abre **pgAdmin** o **SQL Shell (psql)** y crea la base: `CREATE DATABASE reclutador;`
3. **Claude Code CLI** y **login** una vez en ese equipo:
   ```powershell
   claude            # sigue el login del navegador
   claude -p "hola"  # debe responder → sesión lista
   ```

Luego, con el proyecto copiado en el equipo:

```powershell
npm install
# Ajusta .env → DATABASE_URL="postgresql://postgres:TU_CLAVE@localhost:5432/reclutador?schema=public"
npm run db:push
npm run seed:descriptores   # opcional
npm run build
npm run start               # http://localhost:3000
```

### Acceso desde otros equipos de la red (LAN)

```powershell
# Escuchar en todas las interfaces:
npx next start -H 0.0.0.0 -p 3000
# Abrir el puerto en el Firewall de Windows (una vez, como administrador):
New-NetFirewallRule -DisplayName "Reclutador 3000" -Direction Inbound -LocalPort 3000 -Protocol TCP -Action Allow
```

El resto del equipo entra a `http://IP-DEL-SERVIDOR:3000`.

> Para que arranque solo y se reinicie con el equipo, usa un gestor de procesos
> (p.ej. **pm2** con `pm2-windows-startup`, o **NSSM** como servicio de Windows).

## Pendiente (fases siguientes)

- Login y roles (admin / reclutador / jefatura)
- Generador de perfil de cargo conversacional (Mód. 7)
- Entrevista completa e informe consolidado exportable a PDF (Mód. 4/6)
- Proveedores de API (`claude-api`, `openai-api`) y panel de métricas de costo
