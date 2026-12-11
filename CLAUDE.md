# CLAUDE.md — Asistente de Reclutamiento Técnico

Guía para trabajar en este proyecto. Léela antes de hacer cambios.

## Qué es

Plataforma web interna que **analiza CV contra el perfil de un cargo** y entrega
**evidencia documentada, vacíos de información, preguntas de validación y un % de
cumplimiento**. Principio rector: **la IA asiste, el reclutador decide** — nunca
"elige" ni "descarta" candidatos (transparencia + defensa ante procesos laborales).
Idioma de la UI y del dominio: **español**.

## Stack

- **Next.js 15 (App Router) + React 19 + TypeScript**
- **PostgreSQL + Prisma** (`prisma/schema.prisma`)
- **Motor IA agnóstico vía CLI**: invoca **Claude Code** (`claude -p --output-format json`)
  usando la suscripción logueada en el servidor. Intercambiable por Codex o API.
- Auth propia: **bcryptjs** (hash) + **jose** (JWT en cookie httpOnly `sesion`).
- **nodemailer** (correo SMTP), **unpdf** (extracción PDF), **mammoth** (DOCX), **zod**.

## Comandos

```bash
npm run dev              # desarrollo (localhost:3000)
npm run build            # compilar producción
npm run start            # servir (usa -H 0.0.0.0 para la red)
npx prisma db push       # aplicar el esquema a la BD (con el servicio detenido)
npx prisma generate      # regenerar el cliente Prisma (con el servicio detenido)
npm run seed:descriptores        # importar los descriptores de ejemplo como vacantes borrador
node --env-file=.env scripts/crear-admin.mjs <email> <clave> "<nombre>" ADMIN
```

## Arquitectura y archivos clave

- `src/lib/ia/` — capa de IA agnóstica. `types.ts` (esquema Zod del informe +
  interfaz `ProveedorIA`), `prompt.ts` (system + user prompt), `claudeCliProvider.ts`
  (spawn del CLI, parseo JSON), `index.ts` (fábrica por `IA_PROVIDER`).
- `src/lib/queue.ts` — cola en proceso, **serializada** (`QUEUE_CONCURRENCY=1`, una
  suscripción compartida). `src/lib/analisis.ts` — orquesta un análisis y lo persiste.
- `src/lib/score.ts` — `calcularPuntaje()`: % de cumplimiento **determinístico** (no
  lo inventa la IA) desde `evaluacion_requisitos`. Excluyente peso 3, deseable 1.
- `src/lib/extract.ts` — texto de PDF (unpdf) / DOCX / TXT. No hay OCR: los escaneados
  fallan de forma controlada.
- `src/lib/auth.ts` — sesión, `getUsuarioActual()`, `exigir(roles)`. `src/middleware.ts`
  protege todo salvo `/login`.
- `src/lib/metrics.ts` — agregaciones del dashboard. `src/lib/historial.ts` — consulta
  del historial (+ export CSV en `/api/historial/csv`). `src/lib/claudeAccount.ts` —
  estado/logout de la cuenta Claude y consumo propio.
- Páginas: `/login`, `/dashboard`, `/vacantes`, `/vacantes/[id]`, `/vacantes/nueva`,
  `/candidatos/[id]` (informe), `/revision`, `/historial`, `/perfil`, `/admin/usuarios`,
  `/admin/cuenta`.

## Modelo de datos (resumen)

- **Usuario** (rol ADMIN/RECLUTADOR/JEFATURA, activo).
- **Vacante** (cargo, área, requisitos excluyentes/deseables, estado ABIERTA/PAUSADA/CERRADA).
- **Candidato** (CV extraído, `estadoRevision` EN_ANALISIS→EN_REVISION→APROBADO/RECHAZADO,
  `contratacion` PENDIENTE/CONTRATADO/NO_CONTRATADO, `subidoPor`/`enviadoPor`/`revisor`).
- **Analisis** (estado, `resultadoJson` = informe, tokens/costo por corrida).

## Roles y flujo

RR.HH. crea vacante → carga CV (hasta 10 a la vez) → se analiza → revisa el informe y
**envía a revisión** a una jefatura (correo) → la jefatura **aprueba/rechaza** con
comentario (correo de vuelta) → RR.HH. marca **resultado de contratación**. Todo queda
en `/historial` (exportable a CSV).

## Despliegue (servidor interno Windows)

Pensado para correr en un servidor interno Windows. Una forma habitual es ejecutarlo
como **servicio** (p. ej. con NSSM) bajo una cuenta que tenga la sesión de `claude`
iniciada. Al actualizar, **detén el servicio antes** de `prisma generate` / `npm run
build` (si no, EPERM por archivos bloqueados). Receta genérica:

```powershell
cd <carpeta-del-servicio>
<nssm> stop <NombreServicio>         # SIEMPRE detener antes de generate/build (bloqueos de archivo)
# actualiza el código (git pull, o descomprime tu paquete)
npm install                          # solo si cambiaron dependencias
npx prisma generate && npx prisma db push   # solo si cambió el esquema
npm run build
<nssm> start <NombreServicio>
```

## Convenciones y gotchas

- **`prisma generate` y `npm run build` requieren el servicio detenido** (si no, EPERM
  por archivos bloqueados).
- **El score se calcula en código**, no lo pide a la IA (transparencia). La IA etiqueta
  cada requisito con `tipo` (excluyente/deseable).
- Cada llamada a `claude -p` arrastra **~30k tokens** del system prompt de Claude Code;
  con suscripción es plano (no factura por token). El % de límite 5h/semanal **no** lo
  expone el CLI a terceros — solo se muestra "consumo propio".
- **Nunca commitear** `.env` ni `storage/` (CVs = datos personales; Ley 19.628/21.719).
- Repo **público**: `https://github.com/rcontrerash/Reclutador`. Sin claves ni datos
  corporativos: credenciales, correos y descriptores son solo ejemplos. Antes de
  commitear, verifica que no entren datos reales (correos, IPs internas, CVs).
- Al agregar un proveedor de IA por API, solo se añade un `case` en `src/lib/ia/index.ts`.

## Pendiente / roadmap

Generador de perfil de cargo conversacional (Mód. 7), entrevista técnica estructurada
(Mód. 6), visión de Claude para CV escaneados, login mejorado.
