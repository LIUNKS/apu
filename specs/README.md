# APU — Specs del prototipo

> **APU, el guardián invisible de la plata.**
> «Para tu familia, camino libre. Para el estafador, una montaña.»

Specs técnicos derivados del **Plan Consolidado del Equipo** (Notion, versión final). Reto Belo · *Plata sin fronteras* · pista **Seguridad sin fricción**. Entrega: **martes 1 de diciembre** (pitch + demo + repositorio público).

## Qué construimos

Una capa antifraude **pre-confirmación** que se integra en el flujo de envío de Belo:

- **Cero fricción** para envíos legítimos (~91%).
- **Política determinística y auditable** decide el nivel de riesgo (VERDE, ÁMBAR, ROJO, CRÍTICO_ATO).
- La **fricción se traslada al estafador** (Pregunta Llave, ventana reversible, enfriamiento).
- **Ninguna IA mueve ni libera dinero.** Groq solo redacta explicaciones y detecta similitud semántica; la autorización final siempre es humana o una coincidencia exacta preautorizada por el remitente.

## Índice

| # | Spec | Dueño | Carpeta / archivos |
|---|---|---|---|
| 01 | [Contratos compartidos](01-contratos.md) | Todos (lo cierra Dev 4) | `src/shared/contracts.ts` |
| 02 | [Motor portable](02-motor.md) | Dev 4 | `src/engine/`, `src/store/` |
| 03 | [Adaptador IA (ai-guard)](03-ai-guard.md) | Dev 5 | `api/ai-guard.ts` |
| 04 | [Vista Remitente + Telemetría + Accesibilidad](04-vista-remitente.md) | Dev 1 | `src/components/sender/`, `src/hooks/useTelemetry.ts` |
| 05 | [Vista Destinatario + Toolbar de demo](05-vista-destinatario.md) | Dev 2 | `src/components/receiver/`, `src/components/DemoToolbar.tsx` |
| 06 | [Panel Vista Motor APU](06-vista-motor.md) | Dev 3 | `src/components/monitor/` |
| 07 | [Escenarios, seed y métricas sintéticas](07-escenarios-y-seed.md) | Dev 5 | `src/seed/`, `scripts/simulate.ts` |

**Regla de oro para trabajar en paralelo:** cada dev solo toca su carpeta. Lo compartido vive en `src/shared/contracts.ts`; cualquier cambio ahí se avisa al equipo antes de hacer merge.

## Principios no negociables

1. **La IA nunca decide ni mueve dinero.** Solo la política fija (`src/engine/policy.ts`) asigna niveles. Solo el remitente (o una coincidencia exacta que él preautorizó) acredita fondos en ROJO.
2. **El dinero en resguardo nunca sale.** Hasta acreditarse, el envío está *pendiente*. Si no se completa, la plata **sigue en el saldo de Rosa**. En textos de UI y pitch evitamos decir que «rebota» o «se devuelve»: decimos «el envío no se completó».
3. **El paso del tiempo nunca acredita en ROJO.** Vencer el plazo siempre devuelve la plata al saldo disponible.
4. **Sin datos reales.** Todo es sintético. Las métricas se calculan con código (`scripts/simulate.ts`), no se escriben a mano.
5. **Sin sesgo por origen.** El motor no usa nacionalidad, etnia, país ni corredor migratorio como señal.
6. **Privacidad.** No se leen chats. La respuesta de la Pregunta Llave se muestra enmascarada (`•••`) y nunca se registra en logs.
7. **Accesibilidad (WCAG 2.2 AA)** en la vista de Rosa, con alertas habladas solo en niveles de riesgo y sin leer saldos en voz alta.

## Glosario

| Término | Significado |
|---|---|
| **Remitente** | Quien envía (Rosa). |
| **Receptor / cobrador** | Quien recibe. En la demo puede ser Carlos real, un freelancer o un estafador. |
| **belotag** | Usuario de Belo (`@carlos.madrid`). |
| **device_id** | Identificador simulado del dispositivo que usa cada cuenta. |
| **Pregunta Llave** | Pregunta que el remitente escribe y que solo el familiar real sabría responder. |
| **EN_RESGUARDO** | Estado en que la plata está retenida por Belo: no está disponible para el remitente ni acreditada al receptor. |
| **ATO** | *Account takeover*, robo de cuenta. |
| **Círculo de Confianza** | 1 o 2 contactos (Carlos) que reciben alertas críticas y pueden cancelar o congelar en un toque. |
| **Mula** | Cuenta que recibe plata de muchas víctimas y la saca rápido. |

## Stack

TypeScript en todo · React + Vite + Tailwind + shadcn/ui · Zustand (estado en memoria) · React Flow (`@xyflow/react`) · Vercel (estáticos + Serverless Function `/api/ai-guard`) · Groq mediante el SDK de OpenAI · Web Speech API (`speechSynthesis`).

Fuera de alcance (decidido en el plan): entrenamiento de modelos ML, visión por computadora, chat «¿Esto es estafa?», Twilio, Supabase, Postgres, lectura de chats, detección de llamadas activas y comandos de voz.

## Propuestas abiertas (no incluidas en el plan; el equipo decide)

- Pregunta de contexto «¿Alguien te está pidiendo este envío por teléfono o por chat ahora mismo?» en ÁMBAR y ROJO. La destacó Belo en la sesión de preparación y cubre estafas de falso soporte, donde la Pregunta Llave no aplica.
- Palabra de familia configurada de antemano al agregar un contacto frecuente.
- Textos en portugués (Brasil).
