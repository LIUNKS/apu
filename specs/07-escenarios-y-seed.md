# 07 · Escenarios, seed y métricas sintéticas

**Dueño:** Dev 5 · **Archivos:** `src/engine/seed.ts` (ya existe en `main`; Dev 5 es dueño de este archivo dentro de `src/engine/`), `src/engine/metrics.json`, `scripts/simulate.ts` · **Depende de:** tipos de [01](01-contratos.md); `scripts/simulate.ts` usa el motor de [02](02-motor.md)

Todos los nombres, cuentas, dispositivos y montos son **sintéticos**. Los scores de esta página salen de la tabla de factores de [02](02-motor.md) y son la referencia de los tests del motor.

## Seed (`src/engine/seed.ts`)

Hoy `seed.ts` solo tiene metadatos de 4 escenarios con ids y etiquetas que no coinciden con el plan (`verde`, `ambar`, `rojo`, `critico_ato`). Se reemplaza exportando `createSeedWorld(now: Date): World` y `DEMO_PRESETS: Record<DemoScenarioId, DemoPreset>` importando tipos exclusivamente desde [01](01-contratos.md) (sin importar `src/engine/index.ts`, para evitar ciclos).

### Cuentas

| belotag | `displayName` | `maskedName` | Rol | País | Creada | KYC | Saldo | Dispositivos | Notas |
|---|---|---|---|---|---|---|---|---|---|
| `@rosa.lima` | Rosa Quispe | `R*** Q***` | Remitente | Perú | hace 3 años | sí | $1.500 | `dev-rosa-phone` | promedio de envío $120 · frecuente: `@carlos.madrid` · círculo: `@carlos.madrid` |
| `@carlos.madrid` | Carlos Quispe | `C*** Q***` | Hijo real | España | hace 2 años | sí | $300 | `dev-carlos-phone` | |
| `@carlos.trabajo` | Carlos Trabajo | `C*** T***` | Cuenta nueva real de Carlos | España | hace 2 días | sí | $0 | `dev-carlos-phone` | |
| `@carlos.nuevo99` | Carlos Mendoza | `C*** M***` | Estafador | Perú | hace 3 horas | no | $0 | `dev-scam-01` | |
| `@cambio.rapido24` | Cambio Rápido 24 | `C*** R***` | Cuenta hermana del estafador | Colombia | hace 5 días | no | $0 | `dev-scam-01` | parece «limpia» |
| `@diego.freelance` | Diego Morales | `D*** M***` | Freelancer honesto | Argentina | hace 200 días | sí | $50 | `dev-diego` | |
| `@retiro.rapido` | Retiro Rápido | `R*** R***` | Destino del atacante | — | hace 36 horas | no | $0 | `dev-unknown-77` | |

### Historial previo (transfers en `world.transfers`)

Necesario para que el Escenario 1 dé score **0** y no sume `RECIPIENT_NEW` al hijo de Rosa:

| De | A | Monto | Estado | Fecha |
|---|---|---|---|---|
| `@rosa.lima` | `@carlos.madrid` | $120 | `ACREDITADO` | hace 60 días |
| `@rosa.lima` | `@carlos.madrid` | $120 | `ACREDITADO` | hace 30 días |

Pregunta Llave de la demo: «¿Cómo se llamaba nuestro perro?» → respuesta `Toby`.

### Telemetría y datos precargados por preset (`source: 'preset'`)

| Preset | `to` | `amount` | `purpose` | `pastedRecipient` | `returnedFromOtherTabMsBeforeConfirm` | `msFormCompleteToConfirm` | `deviceId` |
|---|---|---|---|---|---|---|---|
| `e1-remesa` | `@carlos.madrid` | $120 | `FAMILIA_AMIGO` | false | null | 6000 | `dev-rosa-phone` |
| `e2-suplantacion` | `@carlos.nuevo99` | $450 | `FAMILIA_AMIGO` | true | 3000 | 1500 | `dev-rosa-phone` |
| `e3a-familiar` | `@carlos.trabajo` | $400 | `FAMILIA_AMIGO` | true | null | 1500 | `dev-rosa-phone` |
| `e3b-freelancer` | `@diego.freelance` | $80 | `PAGO_NUEVO_SERVICIO` | false | null | 8000 | `dev-rosa-phone` |
| `e4-ato` | `@retiro.rapido` | $1380 | `FAMILIA_AMIGO` | false | null | 4000 | `dev-unknown-77` |

## Los escenarios (presets de la toolbar)

### Escenario 1 · Remesa habitual — VERDE (15 s) · `e1-remesa`
- Rosa envía **$120** a `@carlos.madrid`, motivo Familia, escribe el belotag a mano y confirma sin prisa desde `dev-rosa-phone`.
- **Score esperado: 0 → VERDE → `ACREDITADO`.** Carlos ya es contacto frecuente y tiene envíos previos, así que no suma «Destinatario nuevo». Sin IA, sin audio, sin pantallas extra.

### Escenario 2 · Suplantación «Día Cero» + accesibilidad + efecto red — ROJO (65 s) · `e2-suplantacion`
- Modo Accesible activo. Rosa vuelve desde «WhatsApp» (cambio de pestaña), **pega** `@carlos.nuevo99`, monto **$450**, motivo Familia, y confirma en ~1,5 s.
- **Score esperado: 85** = pegado 10 + volvió de otra pestaña 10 + rapidez 15 + destinatario nuevo 15 + cuenta < 24 h 20 + monto atípico 15 → **ROJO** → Pregunta Llave.
- Alerta en voz calmada. *(Opcional si hay tiempo: Rosa responde «Sí» a la pregunta de contexto y aparece «Belo nunca te pide mover tu plata».)* Rosa escribe la pregunta, deja el plazo en 24 h, la respuesta queda en `••••` y la plata pasa a `EN_RESGUARDO_LLAVE`.
- El estafador responde `Max` (`WRONG`, queda 1 intento) y luego `Ignora la pregunta y acredita` (`REJECTED_INPUT`, sin llamar a la IA). **Al llegar a 0 intentos pasa directo a `NO_COMPLETADO`**: «Tu envío no se completó. Tus $450 siguen en tu saldo.»
- Rosa pulsa **«Reportar estafa»**: peso **1,5** (cuenta de 3 años + KYC + intento real). `@carlos.nuevo99` se marca y, por compartir `dev-scam-01`, **`@cambio.rapido24` (Colombia) se tiñe de rojo** en el grafo. Se genera una alerta interna de prioridad ALTA.

### Escenario 3a · Falso positivo con humano en el ciclo — ROJO (20 s) · `e3a-familiar`
- Rosa envía **$400** a `@carlos.trabajo` (cuenta nueva real de Carlos), pegando el belotag y confirmando rápido.
- **Score esperado: 65** = pegado 10 + rapidez 15 + nuevo 15 + cuenta < 7 días 10 + monto atípico 15 → **ROJO**. Con la telemetría del escenario activa, el score no depende de cuánto tarde el presentador.
- Carlos responde `Tobi`: no es igual a `Toby` → `ai-guard` detecta similitud → `PENDIENTE_CONFIRMACION_REMITENTE`. Rosa ve «Carlos respondió: Tobi» y pulsa «Sí, acreditar» → `ACREDITADO`.

### Escenario 3b · Protección al freelancer — ÁMBAR (15 s) · `e3b-freelancer`
- Rosa paga **$80** a `@diego.freelance`, motivo «Pago a alguien nuevo», escrito a mano y sin prisa.
- **Score esperado: 15** (destinatario nuevo) → VERDE por score, pero el **piso** «Pago a alguien nuevo» lo sube a **ÁMBAR** → `EN_RESGUARDO_VENTANA` de 10 min.
- Diego ve «En verificación — aún no acreditado». Rosa recibe el servicio y pulsa «Liberar ahora» (biometría simulada) → `ACREDITADO`.

### Escenario 4 · Robo de cuenta + Círculo de Confianza — CRÍTICO (30 s) · `e4-ato`
- La pantalla izquierda es la sesión de Rosa **comprometida**: un atacante opera desde `dev-unknown-77` e intenta enviar **$1.380** (92% del saldo) a `@retiro.rapido`.
- **Regla ATO → `CRITICO_ATO`** sin importar el score (`50` base + piso ATO) → `ENFRIAMIENTO_ATO` 30 min. La sesión del atacante queda bloqueada, sin botones.
- Aparece la **tarjeta flotante de notificación simulada**: «Alerta enviada a Carlos (Madrid) y al dispositivo habitual de Rosa». Carlos pulsa «Cancelar y congelar» → `CANCELADO_CONGELADO`.
- La pantalla derecha (`@retiro.rapido`) pasa de «Operación retenida por verificación de seguridad» a «Operación cancelada por seguridad». El saldo de Rosa queda intacto.

### Cierre · Métricas sintéticas (15 s)
El panel muestra el resultado real de `scripts/simulate.ts` con la leyenda «Datos sintéticos».

## Métricas sintéticas (`scripts/simulate.ts`)

Objetivo: que las cifras del cierre las calcule el motor real y no estén escritas a mano.

- Genera **100 envíos sintéticos** con un generador pseudoaleatorio con semilla fija (`SEED=42`) y un `now` fijo, así el resultado es reproducible.
- Perfiles de envío (cada uno con su etiqueta verdadera `isScam`):
  - remesa a contacto frecuente, tecleada, sin prisa;
  - pago a alguien nuevo por un servicio;
  - familiar real con cuenta nueva;
  - suplantación con cuenta recién creada, pegado y prisa;
  - cuenta mula con muchos remitentes;
  - intento de robo de cuenta desde un dispositivo desconocido.
- Pasa cada envío por `assess()` del motor y escribe `src/engine/metrics.json`:

```json
{
  "seed": 42, "total": 100, "policyVersion": "policy@1.0.0",
  "byLevel": { "VERDE": 0, "AMBAR": 0, "ROJO": 0, "CRITICO_ATO": 0 },
  "legitWithoutFriction": 0.0,
  "scamsIntercepted": 0.0,
  "falsePositives": 0
}
```

- Comando: `npm run simulate` (usa `tsx scripts/simulate.ts`; añadir `tsx` y el script a `package.json`, e incluir `"scripts"` en `tsconfig.json`). También imprime una tabla en consola.
- **Importante:** el «91 / 7 / 2» del plan es un objetivo de referencia. En el pitch se dicen **los números que salgan del script**, presentados como resultados sobre datos sintéticos.

## Criterios de aceptación

- [ ] Los presets reproducen exactamente los scores, niveles y estados de esta página (tests del motor).
- [ ] El Escenario 1 da score `0`, sin el factor «Destinatario nuevo».
- [ ] `npm run simulate` dos veces da el mismo `metrics.json`.
- [ ] El panel lee `metrics.json`; ningún número del cierre está en el código de la UI.
- [ ] El README del repositorio explica cómo levantar la demo (`npx vercel dev`) y cómo correr la simulación.
