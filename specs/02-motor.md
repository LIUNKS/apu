# 02 · Motor portable (`src/engine/`)

**Dueño:** Dev 4 · **Depende de:** [01-contratos](01-contratos.md) · **Lo consumen:** todas las vistas (vía store)

TypeScript puro, **sin React ni dependencias de navegador**, para que Belo pueda portarlo a su backend tal cual. Todo es determinístico: misma entrada y mismo `now` dan la misma salida.

## Estructura

Los archivos marcados con *(existe)* ya están como stub en `main`; se completan, no se renombran.

```
src/shared/
  inputGuard.ts    # Validador compartido y fallback Levenshtein (ver 01)
  explain.ts       # Plantillas determinísticas compartidas (ver 01)
src/engine/
  riskEngine.ts    # (existe) Fachada de assess(): usa score.ts, policy.ts y shared/explain.ts
  score.ts         # Capa 2: score 0–100 con factores legibles
  policy.ts        # Capa 2: niveles, pisos y regla ATO (POLICY_VERSION)
  reputation.ts    # Reputación comunitaria ponderada (Ander)
  graphStore.ts    # (existe) Grafo belotag <-> device_id y contagio regional
  ledger.ts        # (existe) Máquina de estados del dinero y BalanceDelta
  keyQuestion.ts   # Evaluación de la Pregunta Llave
  appeals.ts       # Apelaciones «Esto es un error»
  seed.ts          # (existe) Datos sintéticos — dueño Dev 5, ver 07
  index.ts         # API pública del motor
  __tests__/       # Vitest
src/store/
  useDemoStore.ts  # (existe) Zustand: mundo, transfers, reportes, grafo, apelaciones, reloj de demo
```

## API pública (`index.ts`)

**Todas** las funciones que crean o modifican entidades con fecha reciben `now: Date`. Ninguna usa el reloj del sistema: así `advanceClock()` y «Simular vencimiento» funcionan igual en tests y en la demo.

```ts
assess(req: SendRequest, world: World, now: Date): RiskAssessment
createTransfer(req: SendRequest, assessment: RiskAssessment,
               opts: { question?: string; answer?: string; holdHours?: HoldHours }, now: Date): LedgerResult
submitAnswer(t: Transfer, candidate: string, ai: SemanticChecker, now: Date):
  Promise<LedgerResult & { outcome: AnswerOutcome }>
confirmSemanticMatch(t: Transfer, accept: boolean, now: Date): LedgerResult  // solo el remitente
releaseEarly(t: Transfer, now: Date): LedgerResult                           // solo ventana reversible, biometría simulada
recoverNow(t: Transfer, now: Date): LedgerResult                             // "Recuperar mi plata ahora"
cancelAndFreeze(t: Transfer, by: Belotag, senderAccount: Account, now: Date, deviceId?: DeviceId): LedgerResult // CRÍTICO: dueño (device habitual) o círculo
tick(t: Transfer, now: Date): LedgerResult                                   // vencimientos de ventana, plazo y enfriamiento
report(input: { reporter: Belotag; target: Belotag; kind: ReportKind }, world: World, now: Date): ReportResult
evaluateGraphFlag(target: Belotag, world: World, now: Date): { contagionReports: CommunityReport[]; flagged: Belotag[] }
submitAppeal(target: Belotag, now: Date, reason?: string, existingCount?: number): Appeal
```

```ts
// World viene de src/shared/contracts.ts (01) para evitar ciclos con seed.ts.
// Definido en src/engine/index.ts:
export type SemanticChecker = (req: Extract<AiGuardRequest, { task: 'SEMANTIC_MATCH' }>) =>
  Promise<Extract<AiGuardResponse, { task: 'SEMANTIC_MATCH' }>>;
```

El `SemanticChecker` lo inyecta el store (llama a `/api/ai-guard` y, si falla la red, usa el fallback de Levenshtein del cliente). Así el motor no conoce HTTP.

## Capa 2 · Score (`score.ts`)

Suma de factores, con tope en 100. Valores iniciales; se calibran en modo sombra.

| Código | Condición | Puntos | Etiqueta en UI |
|---|---|---|---|
| `PASTED_RECIPIENT` | `telemetry.pastedRecipient` | +10 | Pegaste el destinatario |
| `TAB_RETURN_RUSH` | volvió desde otra pestaña ≤ 10 s antes de confirmar | +10 | Volviste de otra app y confirmaste rápido |
| `PANIC_SPEED` | `msFormCompleteToConfirm` < 2000 | +15 | Confirmaste muy rápido |
| `RECIPIENT_NEW` | no existe ningún transfer `ACREDITADO` previo del remitente a este belotag **y** el belotag no está en `frequentContacts` | +15 | Destinatario nuevo |
| `RECIPIENT_AGE_24H` | cuenta receptora con < 24 h | +20 | Cuenta destino creada hace menos de un día |
| `RECIPIENT_AGE_7D` | cuenta receptora con < 7 días (excluye la anterior) | +10 | Cuenta destino creada esta semana |
| `AMOUNT_ATYPICAL` | `amount` > 3 × `avgSendAmount` | +15 | Monto mucho mayor a tu promedio |
| `AMOUNT_SHARE_50` | `amount` > 50% del saldo | +10 | Más de la mitad de tu saldo |
| `MULE_FAN_IN` | receptor recibió de ≥ 5 remitentes distintos en 24 h | +20 | Esta cuenta recibió de muchas personas hoy |

**Prohibido:** cualquier factor basado en `country`, nacionalidad o corredor.

## Capa 2 · Política (`policy.ts`, `POLICY_VERSION = 'policy@1.0.0'`)

Orden de evaluación:

1. **Regla ATO** (manda sobre todo): si `deviceId` no está en `account.devices` **o** `amount` > 90% del saldo → `CRITICO_ATO`, y añade un `LevelFloor` explicativo a `assessment.floors` (p. ej. `{ level: 'CRITICO_ATO', reason: 'Dispositivo no reconocido o monto > 90% del saldo' }`).
2. **Nivel por score:** `< 30` → VERDE · `30–59` → ÁMBAR · `≥ 60` → ROJO.
3. **Pisos** (solo suben el nivel, nunca lo bajan):
   - `purpose = PAGO_NUEVO_SERVICIO` y destinatario nuevo → mínimo ÁMBAR («Pago a alguien nuevo»).
   - Reputación comunitaria con 1 reporte fuerte (`effectiveWeight ≥ 1,0`) → mínimo ÁMBAR.
   - Reputación con ≥ 2 reporteros fuertes distintos (`strongReporters ≥ 2`) → mínimo ROJO.
4. **Modo de respuesta** (calcula `assessment.initialState`, no cambia `level`):
   - `VERDE` → `ACREDITADO`.
   - `AMBAR`, o `ROJO` con `purpose = PAGO_NUEVO_SERVICIO` → `EN_RESGUARDO_VENTANA` (no hay familiar que responda; conserva la explicación de riesgo alto).
   - `ROJO` con `purpose = FAMILIA_AMIGO` → `EN_RESGUARDO_LLAVE` (Pregunta Llave).
   - `CRITICO_ATO` → `ENFRIAMIENTO_ATO`.

La política devuelve siempre `factors`, `floors` e `initialState`: el panel y la vista remitente los usan tal cual sin duplicar reglas. **El LLM nunca participa en esta decisión.**

## Explicación

`assess()` es síncrono y **siempre** devuelve `explanation` al instante llamando a `buildExplanationTemplate(level, factorLabels)` de `src/shared/explain.ts` (`explanationSource: 'template'`), construida con el nivel y las etiquetas de los 3 factores principales (o el motivo de `floors` cuando existe piso/ATO). Así la UI nunca espera a la red.

Después, **solo en ÁMBAR, ROJO y CRÍTICO_ATO**, el store llama en segundo plano a `/api/ai-guard` (`task: 'EXPLAIN'`). Si responde y el `requestId` sigue activo en `activeTransfer` o `pendingAssessment`, reemplaza `explanation` y pone `explanationSource: 'groq'`; si falla o cambió el escenario, se ignora o se queda la plantilla. VERDE nunca llama a la IA.

## Reputación comunitaria (`reputation.ts`, aporte de Ander)

**Peso de cada reporte o bloqueo** según quien lo hace:

| Reportero | Peso |
|---|---|
| Cuenta nueva (< 7 días), sin KYC y sin relación con el objetivo | 0,1 |
| Cuenta con KYC, sin relación con el objetivo | 0,3 |
| Hubo contacto o intento de transacción real con el objetivo (aunque sea reciente) | 1,0 |
| Cuenta ≥ 90 días, con KYC y con transacción o intento real | 1,5 |
| Contagio automático (`reporter = 'apu-graph'`) | 1,0 |

- «Relación» = existe al menos un `Transfer` entre ambos (en cualquier estado).
- `BLOQUEO` aporta la mitad de su peso; `REPORTE_ESTAFA` aporta el peso completo.
- **Decaimiento:** vida media de 30 días (`peso × 0,5^(días/30)`), calculado con el `now` recibido.
- Para quien bloquea, el bloqueo es total: el objetivo no puede enviarle, cobrarle ni aparecer en su lista.
- `publicHint`: nunca muestra un número. Ejemplo: «Cuenta reciente · alertas en Perú y Colombia». Al resolver países de los reporteros, ignora `'apu-graph'` (solo consulta `world.accounts[r.reporter]` cuando `r.reporter !== 'apu-graph'`).
- **IDs determinísticos:** todos los IDs generados en el motor (`CommunityReport`, `InternalAlert`, `Appeal`) se derivan de parámetros de entrada + `now.getTime()` + un índice secuencial (p. ej. `existingCount`), sin `crypto.randomUUID()` ni `Date.now()`.

**Doble umbral:**
1. **Alerta interna** (`InternalAlert`) desde el **primer** reporte. Prioridad ALTA si el reporte pesa ≥ 1,0 o el objetivo tiene `MULE_FAN_IN`; NORMAL con peso 0,3; BAJA con peso 0,1. No afecta al usuario.
2. **Fricción automática:** los pisos de la política (1 reporte fuerte → ÁMBAR; ≥ 2 reporteros fuertes → ROJO). Nunca congela fondos por sí sola.

## Apelaciones (`appeals.ts`)

`submitAppeal(target, now, reason?, existingCount?)` crea un `Appeal` con `status: 'RECIBIDA'` e ID determinístico. El store lo guarda en `world.appeals` y el panel lo lista en la sección de reputación ([06](06-vista-motor.md)). En la demo no cambia pesos ni estados: demuestra que existe la vía de reclamo.

## Grafo y contagio (`graphStore.ts`)

- Nodos: cuentas y dispositivos. Aristas: cuenta → dispositivo que usó.
- Una cuenta se marca (`flagged = true`) solo si:
  - el remitente la reporta con `REPORTE_ESTAFA` de peso ≥ 1,0 tras un intento real, **o**
  - acumula intentos fallidos de Pregunta Llave (`keyQuestion.attemptsLeft < 2`) frente a **≥ 2 remitentes distintos**.
- Fallar 2 intentos con un solo remitente **no** marca la cuenta (puede ser un familiar distraído).
- **Contagio:** al marcar una cuenta, todas las cuentas que compartan algún `device_id` reciben un reporte sintético (`reporter: 'apu-graph'`, `kind: 'REPORTE_ESTAFA'`, peso 1,0) y se marcan.
- `report()` devuelve un `ReportResult` con el reporte, la alerta, los reportes de contagio y la lista de cuentas marcadas.
- `evaluateGraphFlag(target, world, now)` evalúa la segunda condición tras un fallo en `submitAnswer()` y devuelve `{ contagionReports, flagged }`. **Toda la lógica de contagio vive en `graphStore.ts`**; el store solo guarda el resultado.

## Ledger y máquina de estados (`ledger.ts`)

Todas las funciones devuelven `LedgerResult` (`transfer` + `deltas`). **El motor calcula los movimientos de saldo y el store solo los aplica.**

**Movimientos de saldo:**

| Momento | `deltas` |
|---|---|
| `createTransfer` en VERDE | remitente `−amount`, receptor `+amount` |
| `createTransfer` en cualquier otro nivel | remitente `−amount` (queda reservado en resguardo) |
| Paso a `ACREDITADO` desde un resguardo | receptor `+amount` |
| Paso a `NO_COMPLETADO` o `CANCELADO_CONGELADO` | remitente `+amount` (la plata vuelve al saldo disponible, íntegra) |

**Transiciones:**

| Desde | Evento | Hacia |
|---|---|---|
| (nuevo) | nivel VERDE | `ACREDITADO` |
| (nuevo) | nivel ÁMBAR, o ROJO de servicio | `EN_RESGUARDO_VENTANA` (10 min) |
| (nuevo) | nivel ROJO, familia | `EN_RESGUARDO_LLAVE` (plazo 1/6/12/24 h; 24 h por defecto) |
| (nuevo) | `CRITICO_ATO` | `ENFRIAMIENTO_ATO` (30 min) |
| `EN_RESGUARDO_VENTANA` | `releaseEarly` (biometría simulada) | `ACREDITADO` |
| `EN_RESGUARDO_VENTANA` | `recoverNow` | `NO_COMPLETADO` |
| `EN_RESGUARDO_VENTANA` | vence la ventana | `ACREDITADO` |
| `EN_RESGUARDO_LLAVE` | respuesta `EXACT_MATCH` | `ACREDITADO` |
| `EN_RESGUARDO_LLAVE` | respuesta `SEMANTIC_MATCH` | `PENDIENTE_CONFIRMACION_REMITENTE` |
| `EN_RESGUARDO_LLAVE` | `WRONG` o `REJECTED_INPUT` con `attemptsLeft = 2` | `EN_RESGUARDO_LLAVE` con `attemptsLeft = 1` |
| `EN_RESGUARDO_LLAVE` | `WRONG` o `REJECTED_INPUT` con `attemptsLeft = 1` | `NO_COMPLETADO` **en la misma operación** |
| `EN_RESGUARDO_LLAVE` / `PENDIENTE_…` | vence el plazo | `NO_COMPLETADO` |
| `EN_RESGUARDO_LLAVE` / `PENDIENTE_…` | `recoverNow` | `NO_COMPLETADO` |
| `PENDIENTE_CONFIRMACION_REMITENTE` | Rosa confirma «Sí, acreditar» | `ACREDITADO` |
| `PENDIENTE_CONFIRMACION_REMITENTE` | Rosa rechaza con `attemptsLeft = 2` | `EN_RESGUARDO_LLAVE` con `attemptsLeft = 1` |
| `PENDIENTE_CONFIRMACION_REMITENTE` | Rosa rechaza con `attemptsLeft = 1` | `NO_COMPLETADO` |
| `ENFRIAMIENTO_ATO` | `cancelAndFreeze` (dueño desde su dispositivo habitual o círculo) | `CANCELADO_CONGELADO` |
| `ENFRIAMIENTO_ATO` | vence el enfriamiento | `NO_COMPLETADO` + `LedgerResult.alert` pendiente de revisión |

**Guardas del ledger:**
- `createTransfer`: si `assessment.initialState === 'EN_RESGUARDO_LLAVE'`, exige `opts.question?.trim()` y `opts.answer?.trim()` no vacíos (si faltan, lanza error).
- `confirmSemanticMatch(t, accept, now)`: exige `t.state === 'PENDIENTE_CONFIRMACION_REMITENTE'`; si `now.getTime() >= Date.parse(t.keyQuestion.expiresAt)` transita a `NO_COMPLETADO` antes de evaluar.
- `releaseEarly(t, now)`: exige `t.state === 'EN_RESGUARDO_VENTANA'`.
- `recoverNow(t, now)`: solo permitido en `EN_RESGUARDO_VENTANA`, `EN_RESGUARDO_LLAVE` y `PENDIENTE_CONFIRMACION_REMITENTE` (prohibido en `ENFRIAMIENTO_ATO` y estados finales).
- `cancelAndFreeze(t, by, senderAccount, now, deviceId?)`: exige `t.state === 'ENFRIAMIENTO_ATO'`, y solo autoriza si `senderAccount.trustCircle.includes(by)` (`by: 'trust-circle'`) o si `by === t.request.from && deviceId === senderAccount.usualDevice` (`by: 'sender'`); en otro caso lanza error.

**Guardas de `submitAnswer(t, candidate, ai, now)`**, en este orden:
1. Si `t.state !== 'EN_RESGUARDO_LLAVE'` → lanza `Error('Estado inválido para responder')`. Evita un segundo intento mientras Rosa confirma.
2. Si `now.getTime() >= Date.parse(keyQuestion.expiresAt)` → aplica el vencimiento (`NO_COMPLETADO`), devuelve `outcome: 'EXPIRED'` y **no llama a la IA**.
3. Si `isSuspiciousAnswer(candidate)` → `REJECTED_INPUT`, sin llamar a la IA.
4. Si `normalizeAnswer(candidate) === answerNormalized` → `EXACT_MATCH`, sin llamar a la IA.
5. Si no, llama a `ai`: `similar && confidence ≥ 0,7` → `SEMANTIC_MATCH`; si no → `WRONG`.
6. Al fallar: `nextAttempts = attemptsLeft − 1`; si es `0`, pasa directo a `NO_COMPLETADO`. Nunca queda un transfer en `EN_RESGUARDO_LLAVE` con `attemptsLeft = 0`.

`SEMANTIC_MATCH` nunca acredita: guarda `lastCandidate` y espera la confirmación de Rosa.

**Invariantes (con test):**
- Desde `EN_RESGUARDO_LLAVE`, `PENDIENTE_CONFIRMACION_REMITENTE` y `ENFRIAMIENTO_ATO` **no existe** transición a `ACREDITADO` por tiempo ni por «liberar ahora».
- `ACREDITADO` desde la Pregunta Llave solo ocurre por `EXACT_MATCH` o por confirmación explícita del remitente.
- Ninguna transición la dispara `ai-guard` por sí sola.
- `NO_COMPLETADO` y `CANCELADO_CONGELADO` emiten siempre el delta `+amount` completo al remitente: tras cualquiera de los dos, el saldo de Rosa es igual al de antes del envío.
- Cada transición queda en `history` con `at = now`, `by` (`'engine'`, `'sender'`, `'receiver'`, `'trust-circle'`, `'clock'`) y `deltas`.

## Store (`src/store/useDemoStore.ts`)

Ya existe en `main` con el escenario activo, el panel y el modo accesible; se amplía manteniendo `isAccessibleMode` (usado por `src/App.tsx`). Las vistas **nunca** pasan `now`: el store inyecta `demoNow` en todas las llamadas al motor.

```ts
interface DemoStore {
  world: World;
  activeScenario: DemoScenarioId;
  activeTransfer: Transfer | null;
  pendingRequest: SendRequest | null;
  pendingAssessment: RiskAssessment | null; // presente antes de crear Pregunta Llave
  usePresetTelemetry: boolean;
  demoNow: Date;
  lastReportResult: ReportResult | null;
  isMonitorOpen: boolean;
  isAccessibleMode: boolean;

  loadScenario: (id: DemoScenarioId) => void; // reinicia world al seed + precarga preset
  reset: () => void;
  togglePresetTelemetry: () => void;
  toggleMonitor: () => void;
  setMonitorOpen: (open: boolean) => void;
  toggleAccessibleMode: () => void;
  setAccessibleMode: (enabled: boolean) => void;
  startSend: (req: Omit<SendRequest, 'id' | 'createdAt'>) => void;
  confirmKeyQuestion: (opts: { question: string; answer: string; holdHours: HoldHours }) => void;
  submitAnswer: (candidate: string) => Promise<AnswerOutcome>;
  confirmSemanticMatch: (accept: boolean) => void;
  releaseEarly: () => void;
  recoverNow: () => void;
  cancelAndFreeze: (by: Belotag, deviceId?: DeviceId) => void;
  reportScam: (target: Belotag, kind?: ReportKind) => void;
  submitAppeal: (target: Belotag, reason?: string) => void;
  advanceClock: (ms: number) => void;
  simulateNextExpiry: () => void;
}
```

- `startSend` ejecuta `assess(..., demoNow)`. Si `initialState === 'EN_RESGUARDO_LLAVE'`, guarda `pendingRequest` y `pendingAssessment` para que Rosa complete la Pregunta Llave y llame `confirmKeyQuestion` (`createTransfer`); en los demás casos llama `createTransfer` de inmediato.
- La llamada en segundo plano a `EXPLAIN` comprueba que `requestId` siga coincidiendo con `activeTransfer` o `pendingAssessment` antes de actualizar `explanation` (evita condiciones de carrera al cambiar de escenario).
- Tras un fallo en `submitAnswer`, el store invoca `evaluateGraphFlag()` y aplica sus resultados en `world`.

Ambas pantallas leen el mismo store, así la sincronización es instantánea.

## Criterios de aceptación

- [ ] `npm test` cubre: los escenarios de [07](07-escenarios-y-seed.md) dan exactamente su score, nivel y estado; todas las filas de la tabla de transiciones; las guardas de `submitAnswer`; los deltas de saldo; las invariantes; los pesos y el decaimiento; el contagio solo bajo sus 2 condiciones.
- [ ] `src/engine/` no importa nada de `react`, `zustand` ni del DOM, y no contiene `new Date(` sin argumentos ni `Date.now(` (test con búsqueda de texto).
- [ ] `country` no aparece en `score.ts` ni en `policy.ts`, ni siquiera en comentarios (test con búsqueda de texto).
- [ ] `isSuspiciousAnswer('trueno')`, `('trueque')` e `('incorrecto')` devuelven `false`.
