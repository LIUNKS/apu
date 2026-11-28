# 13 · Círculo de Confianza opcional

**Estado:** Implementado · **Autor:** Ander · **Depende de:** [01-contratos](01-contratos.md), [02-motor](02-motor.md), [11-mejora-critico-ato](11-mejora-critico-ato.md), [12-aprobacion-celular-habitual](12-aprobacion-celular-habitual.md)

El Círculo de Confianza pasa a ser **una opción que la persona activa o desactiva**. Es muy útil para adultos mayores (Rosa elige a su hijo Carlos), pero no todos lo quieren: una persona joven e independiente puede preferir que nadie más reciba sus alertas.

---

## Qué es (recordatorio)

1 o 2 personas de confianza que **reciben avisos** cuando hay un envío sospechoso (celular nuevo, vaciar la cuenta) y pueden **cancelar y congelar**. **Nunca pueden aprobar ni mover la plata**: así un estafador no puede presionarlas para aprobar.

## Comportamiento

| Círculo | Envío retenido por celular nuevo o monto > 90% |
|---|---|
| **Activado** (por defecto en la demo) | Aviso al celular habitual de Rosa (**Sí, fui yo / No fui yo**) **y** a Carlos (**Cancelar y congelar**). |
| **Desactivado** | Solo el aviso al celular habitual de Rosa. Nadie más recibe alertas ni puede congelar. |

- El círculo **no cambia el nivel de riesgo** ni la política: solo decide **quién más** recibe la alerta. La protección principal (retención + aprobación desde el celular habitual, spec 12) sigue igual.
- Se apoya en el contrato existente: `Account.trustCircle` ya admite de 0 a 2 personas. Desactivado = lista vacía. **`src/engine/` no cambia**: `cancelAndFreeze` ya rechaza a quien no está en el círculo.

## Store (`src/store/useDemoStore.ts`)

```ts
trustCircleEnabled: boolean;                 // true por defecto
setTrustCircleEnabled: (enabled: boolean) => void;
```

- Activado → `trustCircle` de Rosa = el del seed (`['@carlos.madrid']`). Desactivado → `[]`.
- `loadScenario()` y `reset()` **conservan** la preferencia (es un ajuste de la cuenta, no del escenario).

## Vistas

- **Pantalla de inicio de Rosa (`SenderView.tsx`):** fila de ajuste «Círculo de Confianza» con interruptor y una línea de ayuda:
  - Activado: *«Carlos (Madrid) recibe tus alertas y puede frenar un envío sospechoso. Nunca puede aprobar ni mover tu plata.»*
  - Desactivado: *«Desactivado: solo tú recibes las alertas. Recomendado para adultos mayores.»*
- **Alertas externas (`TrustCircleAlertCard.tsx`):** la tarjeta de Carlos solo aparece si el círculo tiene a alguien (ya era así).

## En producción

Al activarlo, la persona invitada acepta desde su propia cuenta (doble consentimiento), y la dueña puede quitarla cuando quiera. Para cuentas de personas mayores, Belo podría **sugerirlo** al abrir la cuenta, nunca imponerlo.

## Criterios de aceptación

- [x] Por defecto activado; el mundo inicial es idéntico al seed.
- [x] Desactivado: `trustCircle` vacío, conservado tras `reset()` y `loadScenario()`.
- [x] Desactivado: Carlos no puede congelar; Rosa sí, desde su celular habitual.
- [x] El nivel de riesgo no cambia con o sin círculo.
- [x] `src/engine/` sin cambios (solo tests nuevos).
