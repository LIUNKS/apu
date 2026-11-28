# 05 · Vista Destinatario + Toolbar de demo

**Dueño:** Dev 2 · **Archivos:** `src/components/receiver/` (hoy `ReceiverView.tsx`), `src/components/DemoToolbar.tsx` · **Depende de:** [01](01-contratos.md), store de [02](02-motor.md), presets de [07](07-escenarios-y-seed.md)

Pantalla derecha de la demo. Según el escenario, quien cobra es Carlos real, un freelancer, un estafador o el destino de un atacante. Es **apoyo** de la historia de Rosa: debe entenderse en un vistazo.

## Vista Destinatario

| Estado del transfer | Qué ve el receptor |
|---|---|
| `ACREDITADO` | «Recibiste $X de Rosa». |
| `EN_RESGUARDO_VENTANA` | **«En verificación — aún no acreditado»** con cuenta atrás. Sin ningún indicio de que el pago ya está hecho (evita estafas con capturas falsas). |
| `EN_RESGUARDO_LLAVE` | «Rosa te envió $X. Para cobrarlo, responde su pregunta.» Muestra la pregunta, un input (máx. 40 caracteres) y los **intentos restantes**. Nunca muestra la respuesta ni pistas. |
| `PENDIENTE_CONFIRMACION_REMITENTE` | «Tu respuesta está siendo confirmada por Rosa.» El input queda deshabilitado (no se puede responder de nuevo mientras tanto). |
| `ENFRIAMIENTO_ATO` | «Operación retenida por verificación de seguridad — aún no acreditado.» |
| `NO_COMPLETADO` | «Este envío no se completó.» Sin decir si la respuesta estaba cerca. |
| `CANCELADO_CONGELADO` | «Operación cancelada por seguridad.» |
| Cuenta marcada por reportes | Banner discreto con el botón **«Esto es un error»**, que llama a `submitAppeal(target)` del store (el store inyecta `demoNow`) y muestra «Recibimos tu apelación». |

Reglas:
- Cada respuesta pasa por `submitAnswer` del store; la vista no decide nada.
- Tras un intento fallido, el mensaje es el mismo para `WRONG` y `REJECTED_INPUT`: «Respuesta no válida. Te queda 1 intento.»

## Toolbar de demo (`DemoToolbar.tsx`)

Ya existe en `main`; se amplía. **Visible por defecto**, para que el jurado la vea al abrir la URL raíz de Vercel. Solo se oculta con `?demo=0` (útil para grabar una toma limpia).

- **Presets** de los escenarios de [07](07-escenarios-y-seed.md), uno por `DemoScenarioId`: llaman `loadScenario(id)`, que reinicia `world` al seed limpio y precarga cuentas, dispositivos, formulario y el `deviceId` activo.
  - Los ids y etiquetas actuales de `src/engine/seed.ts` (`verde`, `ambar`, `rojo`, `critico_ato`, con el Escenario 2 como ámbar) **no coinciden con el plan** y se reemplazan por los de [01](01-contratos.md).
- **Telemetría del escenario** (interruptor, activo por defecto en `e2-suplantacion` y `e3a-familiar`): el envío usa la telemetría precargada del preset (`source: 'preset'`) en lugar de la medida. Así, si el presentador se detiene a explicar antes de pulsar «Enviar», el score no cae de ROJO a ÁMBAR. Con el interruptor apagado se usa la captura real.
- **«Simular vencimiento»:** adelanta el reloj del store hasta el próximo vencimiento (ventana, plazo de la llave o enfriamiento).
- **Reset en 1 clic:** vuelve al estado inicial del seed.
- **Abrir/cerrar Vista Motor APU** (panel de [06](06-vista-motor.md)).
- Atajos de teclado `1`–`5` para los presets (en el orden E1, E2, E3a, E3b, E4) y `R` para reset.

## Criterios de aceptación

- [ ] Al abrir la URL raíz sin parámetros, la toolbar se ve.
- [ ] En ÁMBAR y en `ENFRIAMIENTO_ATO`, el receptor no ve nada que se parezca a un comprobante de pago.
- [ ] El receptor nunca ve la respuesta esperada ni recibe pistas tras fallar.
- [ ] Con la telemetría del escenario activa, el preset `e3a-familiar` da ROJO aunque se espere 10 s antes de pulsar «Enviar».
- [ ] «Esto es un error» crea un `Appeal` visible en el panel.
- [ ] Reset deja el estado exactamente igual al seed (test del store).
- [ ] Cada preset deja la demo lista en < 1 s.
