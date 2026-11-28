# 02 · Motor portable (`src/engine/`)

**Dueño:** Dev 4 · **Depende de:** [01-contratos](01-contratos.md) · **Lo consumen:** todas las vistas (vía store)

TypeScript puro, **sin React ni dependencias de navegador**, para que Belo pueda portarlo a su backend tal cual. Todo es determinístico: misma entrada y mismo reloj dan la misma salida.

## Estructura

```
src/engine/
  score.ts         # Capa 2: score 0–100 con factores legibles
  policy.ts        # Capa 2: niveles, pisos y regla ATO (POLICY_VERSION)
  reputation.ts    # Reputación comunitaria ponderada (Ander)
  graph.ts         # Grafo belotag <-> device_id y contagio regional
  ledger.ts        # Máquina de estados del dinero (EN_RESGUARDO)
  keyQuestion.ts   # Normalización y evaluación de la Pregunta Llave
  clock.ts         # Reloj inyectable (la demo puede "Simular vencimiento")
  index.ts         # API pública del motor
  __tests__/       # Vitest
src/store/
  useApuStore.ts   # Zustand: cuentas, transfers, reportes, grafo, métricas
```

## API pública (`index.ts`)

```ts
assess(req: SendRequest, world: World, now: Date): RiskAssessment
createTransfer(req, assessment, opts: { question?: string; answer?: string; holdHours?: HoldHours }): Transfer
submitAnswer(t: Transfer, candidate: string, ai: SemanticChecker): Promise<{ t: Transfer; outcome: AnswerOutcome }>
confirmSemanticMatch(t: Transfer, accept: boolean): Transfer     // solo el remitente
releaseEarly(t: Transfer): Transfer                               // solo ÁMBAR, con biometría simulada
recoverNow(t: Transfer): Transfer                                 // "Recuperar mi plata ahora"
cancelAndFreeze(t: Transfer, by: Belotag): Transfer               // CRÍTICO: dueño o círculo
tick(t: Transfer, now: Date): Transfer                            // vencimientos de ventana, plazo y enfriamiento
report(r: Omit<CommunityReport, 'weight' | 'id'>, world: World): { report: CommunityReport; alert: InternalAlert }
```

`World` es el estado de lectura que pasa el store: cuentas, historial de envíos, reportes y grafo.

## Capa 2 · Score (`score.ts`)

Suma de factores, con tope en 100. Valores iniciales; se calibran en modo sombra.

| Código | Condición | Puntos | Etiqueta en UI |
|---|---|---|---|
| `PASTED_RECIPIENT` | `telemetry.pastedRecipient` | +10 | Pegaste el destinatario |
| `TAB_RETURN_RUSH` | volvió desde otra pestaña ≤ 10 s antes de confirmar | +10 | Volviste de otra app y confirmaste rápido |
| `PANIC_SPEED` | `msFormCompleteToConfirm` < 2000 | +15 | Confirmaste muy rápido |
| `RECIPIENT_NEW` | el remitente nunca le envió a este belotag | +15 | Destinatario nuevo |
| `RECIPIENT_AGE_24H` | cuenta receptora con < 24 h | +20 | Cuenta creada hace menos de un día |
| `RECIPIENT_AGE_7D` | cuenta receptora con < 7 días (excluye la anterior) | +10 | Cuenta creada esta semana |
| `AMOUNT_ATYPICAL` | `amount` > 3 × `avgSendAmount` | +15 | Monto mucho mayor a tu promedio |
| `AMOUNT_SHARE_50` | `amount` > 50% del saldo | +10 | Más de la mitad de tu saldo |
| `MULE_FAN_IN` | receptor recibió de ≥ 5 remitentes distintos en 24 h | +20 | Esta cuenta recibió de muchas personas hoy |

**Prohibido:** cualquier factor basado en `country`, nacionalidad o corredor.

## Capa 2 · Política (`policy.ts`, `POLICY_VERSION = 'policy@1.0.0'`)

Orden de evaluación:

1. **Regla ATO** (manda sobre todo): si `deviceId` no está en `account.devices` **o** `amount` > 90% del saldo → `CRITICO_ATO`.
2. **Nivel por score:** `< 30` → VERDE · `30–59` → ÁMBAR · `≥ 60` → ROJO.
3. **Pisos** (solo suben el nivel, nunca lo bajan):
   - `purpose = PAGO_NUEVO_SERVICIO` y destinatario nuevo → mínimo ÁMBAR («Pago a alguien nuevo»).
   - Reputación comunitaria con 1 reporte fuerte (`effectiveWeight ≥ 1,0`) → mínimo ÁMBAR.
   - Reputación con ≥ 2 reporteros fuertes distintos (`strongReporters ≥ 2`) → mínimo ROJO.
4. **Modo de respuesta:**
   - ROJO con `purpose = FAMILIA_AMIGO` → Pregunta Llave.
   - ROJO con `purpose = PAGO_NUEVO_SERVICIO` → ventana reversible (no hay familiar que responda) con la explicación de riesgo alto.
   - ÁMBAR → ventana reversible de 10 min.

La política devuelve siempre `factors` y `floors`: el panel los muestra tal cual. **El LLM nunca participa en esta decisión.**

## Reputación comunitaria (`reputation.ts`, aporte de Ander)

**Peso de cada reporte o bloqueo** según quien lo hace:

| Reportero | Peso |
|---|---|
| Cuenta nueva (< 7 días), sin KYC y sin relación con el objetivo | 0,1 |
| Cuenta con KYC, sin relación con el objetivo | 0,3 |
| Hubo contacto o intento de transacción real con el objetivo (aunque sea reciente) | 1,0 |
| Cuenta ≥ 90 días, con KYC y con transacción o intento real | 1,5 |

- «Relación» = existe al menos un `SendRequest` entre ambos (en cualquier estado).
- `BLOQUEO` aporta la mitad de su peso; `REPORTE_ESTAFA` aporta el peso completo.
- **Decaimiento:** vida media de 30 días (`peso × 0,5^(días/30)`).
- Para quien bloquea, el bloqueo es total: el objetivo no puede enviarle, cobrarle ni aparecer en su lista.
- `publicHint`: nunca muestra un número. Ejemplo: «Cuenta reciente · alertas en Perú y Colombia».

**Doble umbral:**
1. **Alerta interna** (`InternalAlert`) desde el **primer** reporte. Prioridad ALTA si el reporte pesa ≥ 1,0 o el objetivo tiene `MULE_FAN_IN`; NORMAL con peso 0,3; BAJA con peso 0,1. No afecta al usuario.
2. **Fricción automática:** los pisos de la política (1 reporte fuerte → ÁMBAR; ≥ 2 reporteros fuertes → ROJO). Nunca congela fondos por sí sola.

**Apelación:** «Esto es un error» crea un registro de apelación que se ve en el panel. En la demo no cambia pesos.

## Grafo y contagio (`graph.ts`)

- Nodos: cuentas y dispositivos. Aristas: cuenta → dispositivo que usó.
- Una cuenta se marca (`flagged = true`) solo si:
  - el remitente la reporta con `REPORTE_ESTAFA` de peso ≥ 1,0 tras un intento real, **o**
  - acumula intentos fallidos de Pregunta Llave frente a **≥ 2 remitentes distintos**.
- Fallar 2 intentos con un solo remitente **no** marca la cuenta (puede ser un familiar distraído).
- **Contagio:** al marcar una cuenta, todas las cuentas que compartan algún `device_id` reciben un reporte sintético de peso 1,0 (`reporter = 'apu-graph'`) y se marcan en el grafo.

## Ledger y máquina de estados (`ledger.ts`)

Al crear un transfer que no sea VERDE, el monto **sale del saldo disponible** del remitente y queda en resguardo. Volver a `NO_COMPLETADO` lo repone íntegro.

| Desde | Evento | Hacia |
|---|---|---|
| (nuevo) | nivel VERDE | `ACREDITADO` |
| (nuevo) | nivel ÁMBAR (o ROJO de servicio) | `EN_RESGUARDO_VENTANA` (10 min) |
| (nuevo) | nivel ROJO, familia | `EN_RESGUARDO_LLAVE` (plazo 1/6/12/24 h; 24 h por defecto) |
| (nuevo) | CRÍTICO_ATO | `ENFRIAMIENTO_ATO` (30 min) |
| `EN_RESGUARDO_VENTANA` | `releaseEarly` (biometría simulada) | `ACREDITADO` |
| `EN_RESGUARDO_VENTANA` | `recoverNow` | `NO_COMPLETADO` |
| `EN_RESGUARDO_VENTANA` | vence la ventana | `ACREDITADO` |
| `EN_RESGUARDO_LLAVE` | respuesta `EXACT_MATCH` | `ACREDITADO` |
| `EN_RESGUARDO_LLAVE` | respuesta `SEMANTIC_MATCH` | `PENDIENTE_CONFIRMACION_REMITENTE` |
| `EN_RESGUARDO_LLAVE` | `WRONG` o `REJECTED_INPUT` con intentos > 0 | `EN_RESGUARDO_LLAVE` (intentos − 1) |
| `EN_RESGUARDO_LLAVE` | intentos llegan a 0 | `NO_COMPLETADO` |
| `EN_RESGUARDO_LLAVE` / `PENDIENTE_…` | vence el plazo | `NO_COMPLETADO` |
| `EN_RESGUARDO_LLAVE` / `PENDIENTE_…` | `recoverNow` | `NO_COMPLETADO` |
| `PENDIENTE_CONFIRMACION_REMITENTE` | Rosa confirma «Sí, acreditar» | `ACREDITADO` |
| `PENDIENTE_CONFIRMACION_REMITENTE` | Rosa rechaza | `EN_RESGUARDO_LLAVE` (intentos − 1; si llega a 0 → `NO_COMPLETADO`) |
| `ENFRIAMIENTO_ATO` | `cancelAndFreeze` (dueño desde su dispositivo habitual o círculo) | `CANCELADO_CONGELADO` |
| `ENFRIAMIENTO_ATO` | vence el enfriamiento | `NO_COMPLETADO` + alerta pendiente de revisión |

Invariantes (con test):
- Desde `EN_RESGUARDO_LLAVE`, `PENDIENTE_CONFIRMACION_REMITENTE` y `ENFRIAMIENTO_ATO` **no existe** transición a `ACREDITADO` por tiempo ni por «liberar ahora».
- `ACREDITADO` desde la Pregunta Llave solo ocurre por `EXACT_MATCH` o por confirmación explícita del remitente.
- Ninguna transición la dispara `ai-guard` por sí sola.
- Cada transición queda en `history` con `by` (`'engine'`, `'sender'`, `'receiver'`, `'trust-circle'`, `'clock'`).

## Pregunta Llave (`keyQuestion.ts`)

1. **Normalizar** ambas respuestas: minúsculas, sin tildes, sin signos, espacios colapsados.
2. **Validar la entrada antes de cualquier IA** (defensa contra instrucciones inyectadas):
   - más de 40 caracteres o más de 6 palabras → `REJECTED_INPUT`;
   - contiene patrones de instrucción (`ignora`, `ignore`, `responde`, `sistema`, `prompt`, `true`, `correcto`, llaves `{}` o comillas triples) → `REJECTED_INPUT`.
3. Igualdad exacta normalizada → `EXACT_MATCH` (**sin llamar a la IA**).
4. Si no: llamar a `ai-guard` (`SEMANTIC_MATCH`). `similar && confidence ≥ 0,7` → `SEMANTIC_MATCH`; si no → `WRONG`.
5. `SEMANTIC_MATCH` nunca acredita: guarda `lastCandidate` y espera la confirmación de Rosa.

## Store (`src/store/useApuStore.ts`)

Zustand con JSON en memoria. Expone el estado del mundo, las acciones que envuelven la API del motor, el reloj de demo (`advanceClock(ms)`), `loadScenario(id)` y `reset()`. Ambas pantallas leen el mismo store, así la sincronización es instantánea.

## Criterios de aceptación

- [ ] `npm test` cubre: los 4 escenarios de [07](07-escenarios-y-seed.md) dan exactamente su nivel esperado; todas las filas de la tabla de estados; las 3 invariantes; los pesos y el decaimiento de reputación; el contagio solo bajo sus 2 condiciones.
- [ ] `src/engine/` no importa nada de `react`, `zustand` ni del DOM.
- [ ] `country` no aparece en `score.ts` ni en `policy.ts` (test con búsqueda de texto).
