# 04 · Vista Remitente (Rosa) + Telemetría + Accesibilidad

**Dueño:** Dev 1 · **Archivos:** `src/components/sender/` (hoy `SenderView.tsx`), `src/hooks/useTelemetry.ts` · **Depende de:** [01](01-contratos.md), store de [02](02-motor.md)

Pantalla izquierda de la demo: la app de Belo de Rosa (62 años, Lima). La demo se cuenta **desde aquí**, como pide el reto.

## Regla de renderizado

- **`assessment.level`** controla solo el **estilo**: color, ícono, banner de severidad y explicación.
- **`transfer.state`** (o `pendingAssessment.initialState` antes de crear el resguardo) controla el **componente y las acciones** que se muestran:
  - Al pulsar «Enviar», `startSend()` ejecuta `assess()`. Si `initialState !== 'EN_RESGUARDO_LLAVE'`, el store crea el `Transfer` de inmediato (`activeTransfer`).
  - Solo cuando `activeTransfer === null && pendingAssessment?.initialState === 'EN_RESGUARDO_LLAVE'`, se muestra el formulario de Pregunta Llave; al confirmarlo, la vista llama a `confirmKeyQuestion({ question, answer, holdHours })` del store (que ejecuta `createTransfer()`). Una vez creado `activeTransfer`, **siempre** manda `transfer.state`.

Ejemplo: un envío ROJO con motivo «Pago a alguien nuevo» tiene `initialState = 'EN_RESGUARDO_VENTANA'`, por lo que crea el `Transfer` en `EN_RESGUARDO_VENTANA`. Se ve con estilo rojo, pero con los controles de ventana reversible, **nunca** con el formulario de Pregunta Llave.

## Pantallas

1. **Inicio:** saldo, contactos frecuentes, botón «Enviar» y toggle **Modo Accesible**.
2. **Formulario de envío:** belotag, monto y motivo (`Familia o amigo` / `Pago a alguien nuevo`). Al escribir o pegar el belotag aparece la **ficha del destinatario**: nombre enmascarado, antigüedad de la cuenta y el `publicHint` de reputación si existe.
3. **Resultado según `transfer.state`:**

| Estado | Qué ve Rosa |
|---|---|
| `ACREDITADO` (VERDE) | «Enviado» en un toque. Sin pantallas extra, sin audio, sin IA. |
| `ACREDITADO` (desde resguardo) | «Listo, Carlos ya recibió tus $X». |
| `EN_RESGUARDO_VENTANA` | Tarjeta con el estilo de su nivel, la explicación en 1 frase y la cuenta atrás de 10 min. Botones: «Liberar ahora» (biometría simulada) y «Recuperar mi plata ahora». |
| `EN_RESGUARDO_LLAVE` (antes de crearlo · `pendingAssessment.initialState`) | Explicación en 1 frase y los 3 factores principales. Formulario de Pregunta Llave (pregunta + respuesta) y **selector de plazo** (1 h · 6 h · 12 h · **24 h por defecto**). Al confirmar llama `confirmKeyQuestion(...)` del store. Aviso fijo: *«Nunca digas esta respuesta por llamada ni por chat. Si realmente es tu familiar, ya la sabe.»* |
| `EN_RESGUARDO_LLAVE` (creado) | La respuesta se muestra como `••••`. Plazo restante. Solo existe «Recuperar mi plata ahora»; **no hay «Liberar ahora»**. |
| `PENDIENTE_CONFIRMACION_REMITENTE` | Tarjeta «Confirma el cobro»: la pregunta, lo que escribió el receptor («Tobi») y dos botones: «Sí, acreditar» / «No es correcto». |
| `ENFRIAMIENTO_ATO` | Ver [Escenario 4](#escenario-4-robo-de-cuenta). |
| `NO_COMPLETADO` | «Tu envío no se completó. Tus $X siguen en tu saldo.» y botón **«Reportar estafa»**. |
| `CANCELADO_CONGELADO` | «Operación cancelada por seguridad. Tu saldo está intacto.» |

Lenguaje: frases cortas, sin culpar («Detuvimos este envío por tu seguridad»), siempre con el porqué en una frase. Nunca decir «rebotó» ni «se devolvió»: la plata nunca salió.

## Pregunta de contexto (ÁMBAR y ROJO)

Check breve dentro de la tarjeta de riesgo, antes de las acciones:

> **¿Alguien te está pidiendo este envío por teléfono o por chat ahora mismo?** [ Sí ] [ No ]

- **Sí:** aparece *«Belo nunca te pide mover tu plata. Cuelga y llama a tu familiar al número de siempre.»* (se lee en voz alta en Modo Accesible).
- **No:** sigue el flujo normal.
- **No cambia la máquina de estados ni el score.** Responder «No» nunca quita protecciones. Cubre estafas de falso soporte, donde la Pregunta Llave no aplica.

## Escenario 4: robo de cuenta

En `ENFRIAMIENTO_ATO` la pantalla izquierda representa la **sesión comprometida** que opera el atacante desde `dev-unknown-77`:

- Tarjeta bloqueada: «Operación retenida por verificación de seguridad (30 min).» **Sin botones** de liberar ni de cancelar: el atacante no puede hacer nada.
- Superpuesta, una **tarjeta flotante de notificación simulada**, claramente etiquetada *«Notificación simulada · Alerta enviada a Carlos (Madrid) y al dispositivo habitual de Rosa»*, con el botón **«Cancelar y congelar»**, que ejecuta `cancelAndFreeze('@carlos.madrid')` del store (el store inyecta `senderAccount` y `demoNow`).
- Tras cancelar, la tarjeta flotante muestra «Operación cancelada. El saldo de Rosa está intacto.»

## Telemetría (`useTelemetry.ts`)

Hoy existe en `main` con otro formato (`hesitationMs`, `pasteDetected`); se reemplaza para devolver el `TelemetrySnapshot` de [01](01-contratos.md) al pulsar «Enviar».

| Campo | Cómo se mide |
|---|---|
| `pastedRecipient` | evento `paste` en el input de belotag |
| `returnedFromOtherTabMsBeforeConfirm` | último `visibilitychange` a `visible` antes de confirmar; ms hasta el clic. `null` si no hubo |
| `msFormCompleteToConfirm` | ms entre el momento en que belotag y monto son válidos y el clic en «Enviar» |
| `deviceId` | el del preset activo (lo fija la toolbar de demo) |
| `source` | `'live'` si se midió; `'preset'` si la toolbar tiene activa la telemetría del escenario |

Si la toolbar tiene activa la **telemetría del escenario** ([05](05-vista-destinatario.md)), el hook devuelve los valores del preset en lugar de los medidos. Así el presentador puede hablar antes de pulsar «Enviar» sin que cambie el nivel.

Sin permisos del sistema, sin leer el portapapeles (solo se detecta el evento) y sin datos fuera de la app.

## Modo Accesible (WCAG 2.2 AA, aporte de Pablo)

- Toggle visible en el inicio (ya existe en `main`); se recuerda en `localStorage` (con `try/catch`).
- Activado: botones de al menos 48 × 48 px, contraste ≥ 7:1 en alertas, tipografía base 20 px y textos más simples.
- **Alertas habladas** con `window.speechSynthesis` **solo** en ÁMBAR, ROJO y CRÍTICO: voz calmada (`rate 0.9`), español, leyendo la explicación y el aviso de no compartir la respuesta. **Nunca se leen saldos ni montos en VERDE.**
- Cada alerta hablada tiene también un indicador visual (ícono + texto) para personas con discapacidad auditiva.
- En todos los modos: foco visible, navegación por teclado, `aria-live="assertive"` en las alertas de riesgo y sin depender solo del color (ícono + texto por nivel).
- Si `speechSynthesis` no existe, la app funciona igual sin audio.

## Criterios de aceptación

- [ ] Escenario 1 completo en ≤ 2 clics, sin audio ni pantallas extra.
- [ ] Un envío ROJO de servicio nunca muestra el formulario de Pregunta Llave.
- [ ] En `EN_RESGUARDO_LLAVE` es imposible acreditar desde esta vista salvo con «Sí, acreditar» tras una coincidencia semántica.
- [ ] La respuesta de la Pregunta Llave nunca aparece en claro después de crear el resguardo (siempre `••••`).
- [ ] En el Escenario 4, la sesión del atacante no tiene ningún botón y solo la tarjeta del Círculo de Confianza puede cancelar.
- [ ] Con el Modo Accesible activo, la alerta ROJA se lee en voz alta una sola vez y puede repetirse con un botón.
- [ ] Revisión con axe DevTools sin errores críticos en las pantallas de riesgo.
