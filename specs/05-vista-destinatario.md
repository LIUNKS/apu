# 05 · Vista Destinatario + Toolbar de demo

**Dueño:** Dev 2 · **Archivos:** `src/components/receiver/`, `src/components/DemoToolbar.tsx` · **Depende de:** [01](01-contratos.md), store de [02](02-motor.md)

Pantalla derecha de la demo. Según el escenario, quien cobra es Carlos real, un freelancer o un estafador. Es **apoyo** de la historia de Rosa: debe entenderse en un vistazo.

## Vista Destinatario

| Estado del transfer | Qué ve el receptor |
|---|---|
| `ACREDITADO` | «Recibiste $X de Rosa». |
| `EN_RESGUARDO_VENTANA` | **«En verificación — aún no acreditado»** con cuenta atrás. Sin ningún indicio de que el pago ya está hecho (evita estafas con capturas falsas). |
| `EN_RESGUARDO_LLAVE` | «Rosa te envió $X. Para cobrarlo, responde su pregunta.» Muestra la pregunta, un input (máx. 40 caracteres) y los **intentos restantes (2)**. Nunca muestra la respuesta ni pistas. |
| `PENDIENTE_CONFIRMACION_REMITENTE` | «Tu respuesta está siendo confirmada por Rosa.» |
| `NO_COMPLETADO` | «Este envío no se completó.» Sin decir si la respuesta estaba cerca. |
| Cuenta marcada por reportes | Banner discreto con el botón **«Esto es un error»** (apelación). |

Reglas:
- Cada respuesta pasa por `submitAnswer` del store; la vista no decide nada.
- Tras un intento fallido, el mensaje es el mismo para `WRONG` y `REJECTED_INPUT`: «Respuesta no válida. Te queda 1 intento.»

## Toolbar de demo (`DemoToolbar.tsx`)

Barra superior discreta, solo visible en modo demo (`?demo=1`):

- **Presets** de los 4 escenarios de [07](07-escenarios-y-seed.md): cargan cuentas, dispositivos, reportes y el `deviceId` activo.
- **«Simular vencimiento»:** adelanta el reloj del motor hasta el próximo vencimiento (ventana, plazo de la llave o enfriamiento).
- **Reset en 1 clic:** vuelve al estado inicial del seed.
- **Abrir/cerrar Vista Motor APU** (panel de [06](06-vista-motor.md)).
- Atajos de teclado `1`–`4` para los presets y `R` para reset (útil en el pitch en vivo).

## Criterios de aceptación

- [ ] En ÁMBAR, el receptor no ve nada que se parezca a un comprobante de pago.
- [ ] El receptor nunca ve la respuesta esperada ni recibe pistas tras fallar.
- [ ] Reset deja el estado exactamente igual al seed (test del store).
- [ ] Cada preset deja la demo lista en < 1 s.
