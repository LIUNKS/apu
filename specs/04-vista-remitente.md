# 04 · Vista Remitente (Rosa) + Telemetría + Accesibilidad

**Dueño:** Dev 1 · **Carpetas:** `src/components/sender/`, `src/hooks/useTelemetry.ts` · **Depende de:** [01](01-contratos.md), store de [02](02-motor.md)

Pantalla izquierda de la demo: la app de Belo de Rosa (62 años, Lima). La demo se cuenta **desde aquí**, como pide el reto.

## Pantallas

1. **Inicio:** saldo, contactos frecuentes, botón «Enviar» y toggle **Modo Accesible**.
2. **Formulario de envío:** belotag, monto y motivo (`Familia o amigo` / `Pago a alguien nuevo`). Al escribir o pegar el belotag aparece la **ficha del destinatario**: nombre enmascarado, antigüedad de la cuenta y el `publicHint` de reputación si existe.
3. **Resultado según nivel:**

| Nivel | Qué ve Rosa |
|---|---|
| VERDE | «Enviado» en un toque. Sin pantallas extra, sin audio, sin IA. |
| ÁMBAR | Tarjeta ámbar con la explicación en 1 frase y la cuenta atrás de 10 min. Botones: «Liberar ahora» (biometría simulada) y «Recuperar mi plata ahora». |
| ROJO | Tarjeta roja con la explicación en 1 frase y los 3 factores principales. Formulario de Pregunta Llave (pregunta + respuesta) y **selector de plazo** (1 h · 6 h · 12 h · **24 h por defecto**). Aviso fijo: *«Nunca digas esta respuesta por llamada ni por chat. Si realmente es tu familiar, ya la sabe.»* Tras crear el resguardo, la respuesta se muestra como `•••`. Solo existe «Recuperar mi plata ahora»; **no hay «Liberar ahora»**. |
| ROJO, coincidencia semántica | Tarjeta «Confirma el cobro»: muestra la pregunta, lo que escribió el receptor («Tobi») y dos botones: «Sí, acreditar» / «No es correcto». |
| CRÍTICO_ATO | Pantalla de bloqueo: enfriamiento de 30 min, sin ninguna liberación posible. Aviso al dispositivo habitual, al correo y al Círculo de Confianza. Botón «Cancelar y congelar». |
| No completado | «Tu envío no se completó. Tus $450 siguen en tu saldo.» y botón **«Reportar estafa»**. |

Lenguaje: frases cortas, sin culpar («Detuvimos este envío por tu seguridad»), siempre con el porqué en una frase.

## Telemetría (`useTelemetry.ts`)

Devuelve un `TelemetrySnapshot` al pulsar «Enviar».

| Campo | Cómo se mide |
|---|---|
| `pastedRecipient` | evento `paste` en el input de belotag |
| `returnedFromOtherTabMsBeforeConfirm` | último `visibilitychange` a `visible` antes de confirmar; ms hasta el clic. `null` si no hubo |
| `msFormCompleteToConfirm` | ms entre el momento en que belotag y monto son válidos y el clic en «Enviar» |
| `deviceId` | el del preset activo (lo fija la toolbar de demo) |

Sin permisos del sistema, sin leer el portapapeles (solo se detecta el evento) y sin datos fuera de la app.

## Modo Accesible (WCAG 2.2 AA, aporte de Pablo)

- Toggle visible en el inicio; se recuerda en `localStorage` (con `try/catch`).
- Activado: botones de al menos 48 × 48 px, contraste ≥ 7:1 en alertas, tipografía base 20 px y textos más simples.
- **Alertas habladas** con `window.speechSynthesis` **solo** en ÁMBAR, ROJO y CRÍTICO: voz calmada (`rate 0.9`), español, leyendo la explicación y el aviso de no compartir la respuesta. **Nunca se leen saldos ni montos en VERDE.**
- Cada alerta hablada tiene también un indicador visual (ícono + texto) para personas con discapacidad auditiva.
- En todos los modos: foco visible, navegación por teclado, `aria-live="assertive"` en las alertas de riesgo y sin depender solo del color (ícono + texto por nivel).
- Si `speechSynthesis` no existe, la app funciona igual sin audio.

## Criterios de aceptación

- [ ] Escenario 1 completo en ≤ 2 clics, sin audio ni pantallas extra.
- [ ] En ROJO es imposible acreditar desde esta vista salvo con «Sí, acreditar» tras una coincidencia semántica.
- [ ] La respuesta de la Pregunta Llave nunca aparece en claro después de crear el resguardo.
- [ ] Con el Modo Accesible activo, la alerta ROJA se lee en voz alta una sola vez y puede repetirse con un botón.
- [ ] Revisión con axe DevTools sin errores críticos en las 4 pantallas de riesgo.
