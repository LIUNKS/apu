# 12 · Aprobación desde el celular habitual

**Estado:** Propuesto · **Autor:** Ander · **Depende de:** [01-contratos](01-contratos.md), [02-motor](02-motor.md), [05-vista-destinatario](05-vista-destinatario.md), [11-mejora-critico-ato](11-mejora-critico-ato.md)

Cuando alguien envía desde un **celular que la cuenta no conoce**, el envío no sale hasta que la dueña lo **apruebe desde su celular habitual**. Si fue ella, aprueba y pasa al instante; si no, pulsa «No fui yo» y se congela. Si nadie responde, no se envía.

---

## Problema

Hoy un dispositivo nuevo lleva a `CRITICO_ATO` → `ENFRIAMIENTO_ATO` (30 min) y, al vencer, a `NO_COMPLETADO`. Eso frena bien al ladrón, pero deja **sin salida a la dueña real**:

1. Rosa estrena celular, inicia sesión (en una billetera digital basta con eso) y le envía $120 a Carlos.
2. Queda 30 min en espera y el envío **no se completa**.
3. Si lo repite, el celular sigue siendo «nuevo»: vuelve a pasar lo mismo.

## Idea

El celular habitual funciona como **llave**. Quien solo tiene la clave de Rosa (credenciales robadas) no tiene su celular, así que no puede aprobar.

| Quién envía | Qué pasa |
|---|---|
| **Ladrón** con la clave de Rosa, desde su celular | Envío retenido · a Rosa le llega «¿Fuiste tú?» a su celular habitual → **No fui yo** → `CANCELADO_CONGELADO`. Sin respuesta → `NO_COMPLETADO`. La plata nunca sale. |
| **Rosa** desde su celular nuevo | Envío retenido · aprueba desde su celular habitual → `ACREDITADO` al instante y el celular nuevo queda **registrado**: su próximo envío ya no se retiene. |
| **Rosa sin acceso a su celular habitual** (se lo robaron o lo perdió) | **Fuera de APU.** La pantalla indica contactar a soporte, que verifica identidad (KYC) y bloquea o recupera la cuenta. APU no ofrece un atajo, porque cualquier atajo lo usaría también el ladrón. |

**Reglas que no cambian:** el tiempo nunca acredita; la IA no participa; el Círculo de Confianza puede **cancelar** pero **no aprobar** (evita que el estafador presione a un familiar para aprobar).

---

## Motor (`src/engine/`)

### Política (`policy.ts`)
Sin cambios: `deviceId` fuera de `account.devices` (o monto > 90% del saldo) → `CRITICO_ATO` → `ENFRIAMIENTO_ATO`.

### Nueva función (`ledger.ts`, exportada en `index.ts`)

```ts
approveFromUsualDevice(
  t: Transfer,
  senderAccount: Account,
  deviceId: DeviceId,
  now: Date,
): LedgerResult & { registerDevice?: DeviceId }
```

- Exige `t.state === 'ENFRIAMIENTO_ATO'`; si no, lanza error.
- Exige `deviceId === senderAccount.usualDevice`; si no, lanza `Error('Solo el celular habitual puede aprobar')`. Así el celular nuevo (o el del ladrón) **nunca** se aprueba a sí mismo.
- Si `now >= cooldownEndsAt`, aplica el vencimiento (`NO_COMPLETADO`) en lugar de aprobar.
- Transición `ENFRIAMIENTO_ATO → ACREDITADO`, `by: 'sender'`, delta `+amount` al receptor (el remitente ya se debitó al crear el envío).
- Devuelve `registerDevice: t.request.telemetry.deviceId` para que el store lo agregue a `account.devices`.

### Invariante del spec 02 que se ajusta

> ~~Desde `ENFRIAMIENTO_ATO` no existe transición a `ACREDITADO`.~~
> Desde `ENFRIAMIENTO_ATO` solo se llega a `ACREDITADO` con `approveFromUsualDevice` desde el `usualDevice` del remitente. Nunca por tiempo, por «liberar ahora», por el Círculo de Confianza ni por la IA.

### Contrato (`src/shared/contracts.ts`)
Sin tipos nuevos. Si el equipo prefiere distinguir el caso en el historial, se puede añadir `'usual-device'` a `TransitionActor` (cambio chico, lo aplica Johann).

---

## Store (`src/store/useDemoStore.ts`)

```ts
approveFromUsualDevice: () => void;
```

Llama al motor con `senderAccount.usualDevice` y `demoNow`, aplica los deltas y, si viene `registerDevice`, lo agrega a `world.accounts[from].devices` (y una arista en el grafo).

## Vistas

### Tarjeta externa (`TrustCircleAlertCard.tsx`, spec 11)
Se separa en dos tarjetas fuera del teléfono del atacante:

1. **«Celular habitual de Rosa»** (nueva, arriba):
   - *«Intento de enviar **$1.380** a `@retiro.rapido` desde un celular nuevo. ¿Fuiste tú?»*
   - **[Sí, fui yo]** (petróleo, con huella simulada) → `approveFromUsualDevice()`.
   - **[No fui yo · Congelar]** (rojo sólido) → `cancelAndFreeze('@rosa.lima', 'dev-rosa-phone')`.
2. **«Círculo de Confianza · Carlos»** (la de hoy): solo **[Cancelar y congelar]**.

### Teléfono que envía (`SenderView.tsx`)
En `ENFRIAMIENTO_ATO`, la tarjeta del spec 11 cambia su texto a:
- Título: *«Esperando tu aprobación»*
- *«Aprueba este envío desde tu celular habitual. Si no fuiste tú, no hagas nada: en 30 min se cancela y tu plata sigue en tu saldo.»*
- Pie: *«¿No tienes tu celular habitual? Contacta a soporte.»*
- Sigue sin botones para aprobar desde aquí.

---

## Demo

- **Escenario 4 (ladrón):** igual que hoy; en la tarjeta del celular habitual, Rosa pulsa **No fui yo** (o Carlos cancela).
- **Escenario 4b · «Celular nuevo» (opcional):** Rosa desde `dev-rosa-nuevo` envía **$120** a `@carlos.madrid` → retenido → **Sí, fui yo** → `ACREDITADO` y el celular queda registrado. Requiere añadir `'e4b-celular-nuevo'` a `DemoScenarioId` y su preset en `seed.ts`.

Frase para el pitch: *«Tu clave sola no mueve tu plata: hace falta tu celular. Si eras tú con un celular nuevo, lo apruebas en un toque.»*

---

## Criterios de aceptación

- [ ] `approveFromUsualDevice` desde `usualDevice` → `ACREDITADO` con delta `+amount` al receptor y `registerDevice` = el celular nuevo.
- [ ] Desde cualquier otro `deviceId` (incluido el celular nuevo) lanza error y el estado no cambia.
- [ ] El Círculo de Confianza no puede aprobar; solo `cancelAndFreeze`.
- [ ] Tras aprobar, un segundo envío desde el mismo celular nuevo ya no cae en `CRITICO_ATO` por dispositivo.
- [ ] Vencido el enfriamiento, aprobar no acredita: pasa a `NO_COMPLETADO`.
- [ ] El escenario 4 actual y los tests existentes siguen en verde.
