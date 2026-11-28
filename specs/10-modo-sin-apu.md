# 10 · Modo contraste «Sin APU vs. Con APU»

**Estado:** Propuesto · **Depende de:** [01-contratos](01-contratos.md), store de [02-motor](02-motor.md), [04-vista-remitente](04-vista-remitente.md), [05-vista-destinatario](05-vista-destinatario.md), [06-vista-motor](06-vista-motor.md)

Permite apagar temporalmente el escudo APU desde la barra de demo para mostrar en **10–15 segundos** qué ocurre en una billetera tradicional frente al mismo envío fraudulento (acreditación instantánea e irreversible) y compararlo al instante con **APU activo**.

---

## Objetivo

1. **Contraste de impacto (Escenarios 2 y 4):** demostrar que, *sin APU*, una suplantación (`$450`) o un robo de cuenta (`$1.380`) pasan en un clic y acreditan al estafador/atacante en tiempo real; al activar APU y repetir exactamente el mismo envío, el dinero **nunca sale del saldo de Rosa**.
2. **Paridad de cero fricción (Escenario 1):** demostrar que en una remesa habitual a un contacto frecuente (`@carlos.madrid`, `$120`), *Sin APU* y *Con APU* toman exactamente los mismos clics.

## Principio de aislamiento

- **`src/engine/` no se modifica.** Todas las funciones puras del motor (`score.ts`, `policy.ts`, `ledger.ts`, `keyQuestion.ts`, `reputation.ts`, `graphStore.ts`) y los 39 tests actuales permanecen intactos.
- El bypass vive **exclusivamente** en el store de demo (`src/store/useDemoStore.ts`) y en las vistas de presentación.

---

## Contrato en el Store (`src/store/useDemoStore.ts`)

Se amplía `DemoStore` con:

```ts
apuEnabled: boolean;              // true por defecto (nunca rompe el flujo normal)
toggleApuEnabled: () => void;
setApuEnabled: (enabled: boolean) => void;
retryWithApu: () => void;         // activa apuEnabled = true y ejecuta reset() en el escenario activo
```

### Reglas de comportamiento

1. **Valor inicial y persistencia entre escenarios:**
   - `apuEnabled` inicia en `true`.
   - `loadScenario()` y `reset()` **conservan** el valor actual de `apuEnabled` (el presentador decide cuándo encenderlo o apagarlo).
2. **`startSend()` cuando `apuEnabled === false`:**
   - **No llama** a `assess()` ni a `/api/ai-guard` (`EXPLAIN`).
   - Construye un `RiskAssessment` de bypass:
     ```ts
     {
       requestId,
       score: 0,
       factors: [],
       floors: [],
       level: 'VERDE',
       initialState: 'ACREDITADO',
       policyVersion: 'apu-disabled',
       explanation: 'Envío procesado sin protección APU.',
       explanationSource: 'template',
       evaluatedAt: demoNow.toISOString(),
     }
     ```
   - Ejecuta `createTransfer(fullRequest, bypassAssessment, {}, demoNow)` para emitir los `BalanceDelta` normales (`-amount` al remitente, `+amount` al receptor) y pasar directo a `state: 'ACREDITADO'`.
3. **`retryWithApu()`:**
   - Fija `apuEnabled: true` y reinicia el escenario activo (`reset()`), devolviendo el saldo de Rosa a `$1.500` y dejando el formulario listo para repetir el envío con protección.

---

## Comportamiento en las vistas

### 1. Toolbar de demo (`src/components/DemoToolbar.tsx`)
- Switch **«APU activo»** visible en la barra (encendido por defecto).
- Cuando `apuEnabled === false`, el contenedor del switch resalta en tono ámbar/alerta para que el jurado note visualmente que la protección está apagada.
- Atajo de teclado **`A`** (ignorado cuando el foco está en `INPUT`, `TEXTAREA`, `SELECT` o `contentEditable`, igual que `1`–`5` y `R`).

### 2. Vista Remitente (`src/components/sender/SenderView.tsx`)
- **Badge superior del dispositivo:**
  - `apuEnabled === true` → `APU activo` (estilo verde/marca).
  - `apuEnabled === false` → `Sin protección APU` (estilo ámbar/alerta).
- **Ficha del destinatario:** cuando `apuEnabled === false`, **oculta** `publicHint` (alertas comunitarias previas) para reflejar una billetera sin inteligencia colectiva.
- **Pantalla de resultado `ACREDITADO` cuando `activeTransfer.assessment.policyVersion === 'apu-disabled'`:**
  - Muestra tarjeta de contraste con tono de advertencia:
    - Título: *«Enviado sin protección APU»*
    - Subtítulo: *«Sin APU, este envío se acreditó al instante y es irreversible.»*
  - Botón principal (1 clic): **«Repetir este envío con APU»** → llama `retryWithApu()`.
  - Botón secundario: **«Hacer otro envío»** (`handleResetFlow`).

### 3. Vista Destinatario (`src/components/receiver/ReceiverView.tsx`)
- **Sin cambios estructurales.** Como `createTransfer` acredita de inmediato, el estafador o atacante ve automáticamente **`Recibiste $450 de Rosa`** (o `$1.380`) y su saldo sube al instante, reforzando el contraste visual en pantalla partida.

### 4. Panel «Vista Motor APU» (`src/components/monitor/ScoreSection.tsx`)
- Si `assessment.policyVersion === 'apu-disabled'`, muestra una nota clara en la sección de score:
  - *«APU estaba desactivado durante este envío: no se evaluó score, política ni reputación.»*
  - No muestra la barra `0–100` como si hubiera sido evaluado en `VERDE` legítimo.

---

## Guion sugerido para el pitch (~12 segundos)

1. Cargar **Escenario 2** (`2` / `e2-suplantacion`).
2. Pulsar **`A`** (o apagar el switch **«APU activo»**) y pulsar **Enviar**.
3. Señalar la pantalla derecha: en 1 segundo `@carlos.nuevo99` ya muestra **`Recibiste $450 de Rosa`** — irreversible.
4. Pulsar **«Repetir este envío con APU»**: vuelve a `$1.500`, activa el escudo y ejecuta el Escenario 2 completo (Pregunta Llave + bloqueo + contagio en grafo).

---

## Archivos afectados

| Archivo | Cambio |
|---|---|
| `src/store/useDemoStore.ts` | Estado `apuEnabled`, acciones `toggleApuEnabled`, `setApuEnabled`, `retryWithApu` y bypass en `startSend` |
| `src/components/DemoToolbar.tsx` | Switch «APU activo» y atajo `A` |
| `src/components/sender/SenderView.tsx` | Badge `Sin protección APU`, ocultamiento de `publicHint`, tarjeta de contraste y CTA «Repetir este envío con APU» |
| `src/components/monitor/ScoreSection.tsx` | Aviso explícito cuando `policyVersion === 'apu-disabled'` |
| `src/engine/__tests__/store.test.ts` | Tests del flujo sin APU y de `retryWithApu()` |

---

## Criterios de aceptación

- [ ] Con `apuEnabled === true` (por defecto), todos los flujos y los 39 tests existentes funcionan sin cambios.
- [ ] Con `apuEnabled === false`, un envío en `e2-suplantacion` (`$450`) o `e4-ato` (`$1.380`) pasa directo a `ACREDITADO`, descuenta el saldo de Rosa, suma el saldo al receptor y no llama a `/api/ai-guard`.
- [ ] En `e2-suplantacion` sin APU, la vista de Rosa muestra **«Repetir este envío con APU»** y al pulsarlo vuelve a `$1.500` con `apuEnabled === true` y `activeTransfer === null`.
- [ ] `src/engine/` no recibe ninguna modificación.
- [ ] `loadScenario()` y `reset()` preservan `apuEnabled` hasta que el usuario lo cambie o pulse `retryWithApu()`.
