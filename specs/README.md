# APU — Specs del prototipo

> **APU, el guardián invisible de la plata.**
> «Para tu familia, camino libre. Para el estafador, una montaña.»

Specs técnicos derivados del **Plan Consolidado del Equipo** (Notion, versión final) y corregidos según la revisión técnica del equipo. Reto Belo · *Plata sin fronteras* · pista **Seguridad sin fricción**. Entrega: **martes 1 de diciembre** (pitch + demo + repositorio público).

## Qué construimos

Una capa antifraude **pre-confirmación** que se integra en el flujo de envío de Belo:

- **Cero fricción** para envíos legítimos (~91%).
- **Política determinística y auditable** decide el nivel de riesgo (`VERDE`, `AMBAR`, `ROJO`, `CRITICO_ATO`).
- La **fricción se traslada al estafador** (Pregunta Llave, ventana reversible, enfriamiento).
- **Ninguna IA mueve ni libera dinero.** Groq solo redacta explicaciones y detecta similitud semántica; la autorización final siempre es humana o una coincidencia exacta preautorizada por el remitente.

## Índice

| # | Spec | Dueño | Archivos |
|---|---|---|---|
| 01 | [Contratos compartidos](01-contratos.md) | Todos (lo cierra Johann) | `src/shared/contracts.ts`, `src/shared/inputGuard.ts`, `src/shared/explain.ts` |
| 02 | [Motor portable](02-motor.md) | Johann | `src/engine/` (salvo `seed.ts` y `metrics.json`), `src/store/useDemoStore.ts` |
| 03 | [Adaptador IA (ai-guard)](03-ai-guard.md) | Ander | `api/ai-guard.ts`, `.env.example` |
| 04 | [Vista Remitente + Telemetría + Accesibilidad](04-vista-remitente.md) | Pablo | `src/components/sender/`, `src/hooks/useTelemetry.ts`, `src/index.css` |
| 05 | [Vista Destinatario + Toolbar de demo](05-vista-destinatario.md) | Gonzalo | `src/components/receiver/`, `src/components/DemoToolbar.tsx` |
| 06 | [Panel Vista Motor APU](06-vista-motor.md) | Ander | `src/components/monitor/` |
| 07 | [Escenarios, seed y métricas sintéticas](07-escenarios-y-seed.md) | Gonzalo | `src/engine/seed.ts`, `src/engine/metrics.json`, `scripts/simulate.ts` |
| 08 | [Distribución del equipo (4 integrantes)](08-distribucion-equipo.md) | Todo el equipo | Reglas de ramas, fases y propiedad de archivos |
| 09 | [Checklist de cierre, QA y release](09-cierre-y-qa.md) | Todo el equipo | Pendientes de código, QA manual, Vercel y release a `main` |
| 10 | [Modo contraste «Sin APU vs. Con APU»](10-modo-sin-apu.md) | Propuesto | `src/store/useDemoStore.ts`, `DemoToolbar.tsx`, `SenderView.tsx`, `ScoreSection.tsx` |
| 11 | [Rediseño sereno de `CRITICO_ATO` y Círculo de Confianza](11-mejora-critico-ato.md) | Propuesto | `SenderView.tsx`, `ReceiverView.tsx`, `TrustCircleAlertCard.tsx`, `App.tsx` |
| 12 | [Aprobación desde el celular habitual](12-aprobacion-celular-habitual.md) | Propuesto | `ledger.ts`, `index.ts`, `useDemoStore.ts`, `TrustCircleAlertCard.tsx`, `SenderView.tsx` |
| 13 | [Círculo de Confianza opcional](13-circulo-confianza-opcional.md) | Implementado | `useDemoStore.ts`, `SenderView.tsx` |

**Regla de oro para trabajar en paralelo:** cada dev solo toca sus archivos. Lo compartido vive en `src/shared/`; cualquier cambio ahí se avisa al equipo antes de hacer merge.

## Base existente en `main`

La base del proyecto ya está subida (Vite, TypeScript, Tailwind, shadcn/ui, Vercel, layout de doble pantalla, tema accesible y drawer del monitor). Sus stubs se **completan** según estos specs, sin renombrar archivos:

| Archivo en `main` | Qué cambia |
|---|---|
| `src/shared/contracts.ts` | Se reemplaza completo por la versión de [01](01-contratos.md). |
| `src/engine/riskEngine.ts` | Pasa a ser la fachada de `assess()` ([02](02-motor.md)). |
| `src/engine/ledger.ts`, `graphStore.ts` | Se implementan según [02](02-motor.md). |
| `src/engine/seed.ts` | Sus ids y etiquetas de escenarios no coinciden con el plan; se reemplaza según [07](07-escenarios-y-seed.md). |
| `src/store/useDemoStore.ts` | Se amplía con el mundo, el reloj de demo y las acciones del motor. |
| `src/hooks/useTelemetry.ts` | Se reemplaza por el `TelemetrySnapshot` de [01](01-contratos.md). |
| `api/ai-guard.ts` | El placeholder se implementa según [03](03-ai-guard.md). |
| `.env.example` | Se añade `GROQ_MODEL` (hoy `openai/gpt-oss-20b`; Groq apagó `llama-3.1-8b-instant` el 16/08/2026). |
| `package.json` | Se añaden `vitest`, `zod`, `tsx` y los scripts `test` y `simulate`. |
| `tsconfig.json` | Se añade `"scripts"` en `"include"` para validar `scripts/simulate.ts` en `npm run typecheck`. |
| `README.md` (raíz) | Se crea (dueño Ander) explicando cómo levantar la demo (`npx vercel dev`) y correr `npm run simulate`. |

## Cómo levantarlo

- **Recomendado:** `npx vercel dev` → levanta Vite y `/api/ai-guard`.
- `npm run dev` → solo Vite. `/api/*` no existe, pero la app **no se rompe**: usa las plantillas de explicación y el fallback de similitud del cliente.
- `npm test` → tests del motor. `npm run simulate` → regenera `src/engine/metrics.json`.

## Principios no negociables

1. **La IA nunca decide ni mueve dinero.** Solo la política fija (`src/engine/policy.ts`) asigna niveles. Solo el remitente (o una coincidencia exacta que él preautorizó) acredita fondos en la Pregunta Llave.
2. **El dinero en resguardo nunca sale.** Hasta acreditarse, el envío está *pendiente*. Si no se completa, la plata **sigue en el saldo de Rosa**. En textos de UI y pitch evitamos decir que «rebota» o «se devuelve»: decimos «el envío no se completó».
3. **El paso del tiempo nunca acredita en la Pregunta Llave ni en CRÍTICO.** Vencer el plazo siempre libera el resguardo y la plata sigue en el saldo disponible.
4. **Reloj inyectado.** Toda función del motor recibe `now`; nada en `src/engine/` lee el reloj del sistema.
5. **Sin datos reales.** Todo es sintético. Las métricas se calculan con código (`scripts/simulate.ts`), no se escriben a mano.
6. **Sin sesgo por origen.** El motor no usa nacionalidad, etnia, país ni corredor migratorio como señal.
7. **Privacidad.** No se leen chats. La respuesta de la Pregunta Llave se muestra como `••••` y nunca se registra en logs.
8. **Accesibilidad (WCAG 2.2 AA)** en la vista de Rosa, con alertas habladas solo en niveles de riesgo y sin leer saldos en voz alta.

## Glosario

| Término | Significado |
|---|---|
| **Remitente** | Quien envía (Rosa). |
| **Receptor / cobrador** | Quien recibe. En la demo puede ser Carlos real, un freelancer, un estafador o el destino de un atacante. |
| **belotag** | Usuario de Belo (`@carlos.madrid`). |
| **device_id** | Identificador simulado del dispositivo que usa cada cuenta. |
| **Pregunta Llave** | Pregunta que el remitente escribe y que solo el familiar real sabría responder. |
| **EN_RESGUARDO (ventana / llave)** | Estados `EN_RESGUARDO_VENTANA` y `EN_RESGUARDO_LLAVE` en que la plata está retenida por Belo: no está disponible para el remitente ni acreditada al receptor. |
| **ATO** | *Account takeover*, robo de cuenta. |
| **Círculo de Confianza** | 1 o 2 contactos (Carlos) que reciben alertas críticas y pueden cancelar o congelar en un toque. |
| **Mula** | Cuenta que recibe plata de muchas víctimas y la saca rápido. |

## Stack

TypeScript en todo · React + Vite + Tailwind + shadcn/ui · Zustand (estado en memoria) · React Flow (`@xyflow/react`) · Vercel (estáticos + Serverless Function `/api/ai-guard`) · Groq mediante el SDK de OpenAI · Web Speech API (`speechSynthesis`) · Vitest · zod.

Fuera de alcance (decidido en el plan): entrenamiento de modelos ML, visión por computadora, chat «¿Esto es estafa?», Twilio, Supabase, Postgres, lectura de chats, detección de llamadas activas y comandos de voz.

## Propuestas abiertas

| Propuesta | Decisión | Por qué |
|---|---|---|
| Pregunta de contexto «¿Alguien te está pidiendo este envío por teléfono o por chat ahora mismo?» | **Incluida (versión ligera)** en ÁMBAR y ROJO, ver [04](04-vista-remitente.md#pregunta-de-contexto-ámbar-y-rojo) | ~10 min de trabajo, no toca la máquina de estados, cubre estafas de falso soporte y conecta con lo que destacó Belo en la sesión de preparación. |
| Palabra de familia preconfigurada | Fuera del MVP; se menciona como evolución | Requiere configurar contactos y no mejora la demo de 3 minutos. |
| Textos en portugués (Brasil) | Fuera del MVP; se menciona como expansión regional | Duplica textos en 48 horas; encaja en el pitch junto con Pix y MED. |
