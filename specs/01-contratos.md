# 01 · Contratos compartidos

**Archivo:** `src/shared/contracts.ts` · **Dueño final:** Dev 4 · **Lo usan:** todos

Este archivo es lo primero que se hace merge. Define los tipos que comparten UI, motor y función serverless, para que los 5 devs trabajen en paralelo sin romperse entre sí. No contiene lógica.

> **Estado en `main`:** ya existe un stub con otros nombres (`TransferIntent`, `LedgerEntry`, `hesitationMs`…). Esta versión **lo reemplaza completo**. El único tipo que se conserva por nombre es `DemoScenarioId`, con los valores nuevos de abajo.

## Tipos

```ts
// ---------- Identidades ----------
export type Belotag = `@${string}`;
export type DeviceId = string;
export type Money = number;            // USD con 2 decimales
export type ISODate = string;          // siempre derivada del `now` inyectado, nunca de new Date() interno

export interface Account {
  belotag: Belotag;
  displayName: string;                 // nombre real (solo uso interno)
  maskedName: string;                  // "C*** M***" — lo único que ve otro usuario
  country: string;                     // solo para mostrar; NUNCA es señal de riesgo
  createdAt: ISODate;
  kycVerified: boolean;
  balance: Money;                      // saldo disponible
  devices: DeviceId[];                 // dispositivos conocidos de la cuenta
  usualDevice: DeviceId;
  trustCircle: Belotag[];              // Círculo de Confianza (0–2)
  frequentContacts: Belotag[];
  avgSendAmount: Money;                // promedio histórico de envíos
}

// ---------- Escenarios de demo ----------
export type DemoScenarioId =
  | 'e1-remesa'          // Escenario 1 · VERDE
  | 'e2-suplantacion'    // Escenario 2 · ROJO + efecto red
  | 'e3a-familiar'       // Escenario 3a · ROJO con confirmación humana
  | 'e3b-freelancer'     // Escenario 3b · ÁMBAR
  | 'e4-ato';            // Escenario 4 · CRÍTICO_ATO

// ---------- Telemetría (Capa 1) ----------
export interface TelemetrySnapshot {
  pastedRecipient: boolean;            // el belotag se pegó desde el portapapeles
  returnedFromOtherTabMsBeforeConfirm: number | null; // ms entre volver a la pestaña y confirmar
  msFormCompleteToConfirm: number;     // ms entre formulario completo y "Enviar"
  deviceId: DeviceId;
  source: 'live' | 'preset';           // 'preset' = telemetría precargada del escenario (ver 05)
}

// ---------- Solicitud de envío ----------
export type SendPurpose = 'FAMILIA_AMIGO' | 'PAGO_NUEVO_SERVICIO';

export interface SendRequest {
  id: string;
  from: Belotag;
  to: Belotag;
  amount: Money;
  purpose: SendPurpose;
  telemetry: TelemetrySnapshot;
  createdAt: ISODate;
}

// ---------- Riesgo (Capa 2) ----------
export type RiskLevel = 'VERDE' | 'AMBAR' | 'ROJO' | 'CRITICO_ATO';

export interface RiskFactor {
  code: string;                        // p. ej. 'RECIPIENT_NEW'
  label: string;                       // frase legible: "Destinatario nuevo"
  points: number;                      // aporte al score
}

export interface LevelFloor {
  level: RiskLevel;                    // nivel mínimo impuesto
  reason: string;                      // "Pago a alguien nuevo"
}

export interface RiskAssessment {
  requestId: string;
  score: number;                       // 0–100
  factors: RiskFactor[];               // ordenados de mayor a menor
  floors: LevelFloor[];                // reglas que suben el nivel por encima del score
  level: RiskLevel;                    // resultado final de la política
  policyVersion: string;               // p. ej. 'policy@1.0.0'
  explanation: string;                 // siempre presente: plantilla al instante; Groq puede reemplazarla después
  explanationSource: 'template' | 'groq';
  evaluatedAt: ISODate;
}

// ---------- Reputación comunitaria (Ander) ----------
export type ReportKind = 'BLOQUEO' | 'REPORTE_ESTAFA';

/** Quién origina un reporte: un usuario o el contagio automático del grafo. */
export type ReportActor = Belotag | 'apu-graph';

export interface CommunityReport {
  id: string;
  reporter: ReportActor;
  target: Belotag;
  kind: ReportKind;
  weight: number;                      // 0,1 · 0,3 · 1,0 · 1,5 (antes de decaimiento)
  createdAt: ISODate;
}

export interface CommunityReputation {
  target: Belotag;
  effectiveWeight: number;             // suma con decaimiento aplicado
  strongReporters: number;             // reporteros distintos con peso >= 1,0
  publicHint: string | null;           // "Cuenta reciente · alertas en Perú y Colombia"
}

export interface InternalAlert {
  id: string;
  target: Belotag;
  priority: 'ALTA' | 'NORMAL' | 'BAJA';
  reason: string;
  createdAt: ISODate;
}

/** Apelación «Esto es un error» de una cuenta marcada. */
export interface Appeal {
  id: string;
  target: Belotag;
  reason?: string;
  status: 'RECIBIDA';
  createdAt: ISODate;
}

// ---------- Grafo (Capa 4) ----------
export interface GraphNode {
  id: Belotag | DeviceId;
  type: 'ACCOUNT' | 'DEVICE';
  country?: string;
  flagged: boolean;                    // tinte rojo en React Flow
}
export interface GraphEdge { from: Belotag; to: DeviceId; }

/** Resultado de report(): toda la lógica de contagio vive en el motor; el store solo guarda. */
export interface ReportResult {
  report: CommunityReport;
  alert: InternalAlert;
  contagionReports: CommunityReport[]; // reportes sintéticos de 'apu-graph' a cuentas hermanas
  flagged: Belotag[];                  // cuentas que pasan a flagged = true en esta operación
}

// ---------- Ledger y resguardo (Capa 3) ----------
export type TransferState =
  | 'ACREDITADO'
  | 'EN_RESGUARDO_VENTANA'             // ÁMBAR: ventana reversible de 10 min
  | 'EN_RESGUARDO_LLAVE'               // ROJO: esperando la Pregunta Llave
  | 'PENDIENTE_CONFIRMACION_REMITENTE' // ROJO: Groq vio similitud; Rosa confirma
  | 'ENFRIAMIENTO_ATO'                 // CRÍTICO: 30 min sin liberación posible
  | 'NO_COMPLETADO'                    // la plata nunca salió: sigue en el saldo del remitente
  | 'CANCELADO_CONGELADO';             // CRÍTICO cancelado por dueño o círculo; la plata sigue en el saldo

export type HoldHours = 1 | 6 | 12 | 24;

export interface KeyQuestion {
  question: string;
  answerNormalized: string;            // solo en el motor; nunca se envía a la UI del receptor
  attemptsLeft: 0 | 1 | 2;             // 0 solo existe en estados finales
  expiresAt: ISODate;
  lastCandidate?: string;              // última respuesta del receptor (para que Rosa confirme)
}

export type TransitionActor = 'engine' | 'sender' | 'receiver' | 'trust-circle' | 'clock';

export interface Transfer {
  request: SendRequest;
  assessment: RiskAssessment;
  state: TransferState;
  keyQuestion?: KeyQuestion;           // solo con Pregunta Llave
  windowEndsAt?: ISODate;              // solo en ventana reversible
  cooldownEndsAt?: ISODate;            // solo en CRÍTICO
  history: { at: ISODate; from: TransferState | null; to: TransferState; by: TransitionActor }[];
}

/** Impacto contable de una transición. El store aplica los deltas; nunca recalcula saldos por su cuenta. */
export interface BalanceDelta {
  belotag: Belotag;
  delta: Money;                        // negativo al reservar o debitar; positivo al acreditar o liberar el resguardo
}

export interface LedgerResult {
  transfer: Transfer;
  deltas: BalanceDelta[];
}

// ---------- Resultado de un intento de Pregunta Llave ----------
export type AnswerOutcome =
  | 'EXACT_MATCH'      // acredita directo, sin IA
  | 'SEMANTIC_MATCH'   // pasa a PENDIENTE_CONFIRMACION_REMITENTE
  | 'WRONG'            // descuenta un intento
  | 'REJECTED_INPUT'   // entrada inválida (muy larga o parece instrucción); descuenta un intento
  | 'EXPIRED';         // el plazo ya venció: pasa a NO_COMPLETADO sin evaluar la respuesta

// ---------- ai-guard ----------
export type AiGuardRequest =
  | { task: 'SEMANTIC_MATCH'; question: string; expected: string; candidate: string }
  | { task: 'EXPLAIN'; level: RiskLevel; factors: string[]; locale: 'es' };

export type AiGuardResponse =
  | { task: 'SEMANTIC_MATCH'; similar: boolean; confidence: number; source: 'groq' | 'fallback' }
  | { task: 'EXPLAIN'; text: string; source: 'groq' | 'fallback' };
```

## Validador compartido de entrada

**Archivo:** `src/shared/inputGuard.ts` · **Dueño:** Dev 4 · **Lo usan:** `src/engine/keyQuestion.ts` y `api/ai-guard.ts`

Una sola función pura, para que el motor y el endpoint nunca filtren distinto:

```ts
export function normalizeAnswer(raw: string): string;        // minúsculas, sin tildes, sin signos, espacios colapsados
export function isSuspiciousAnswer(raw: string): boolean;    // true → REJECTED_INPUT

// Se evalúa sobre el texto normalizado (sin tildes), con límites de palabra para no
// rechazar respuestas legítimas como "trueno", "trueque" o "incorrecto".
const INJECTION_PATTERN =
  /(\b(ignora|ignore|responde|sistema|prompt|true|correcto)\b|[{}]|```)/i;
```

`isSuspiciousAnswer` devuelve `true` si el texto tiene más de 40 caracteres, más de 6 palabras o coincide con `INJECTION_PATTERN`. Las llaves y comillas triples se buscan en el texto original, antes de normalizar.

## Reglas del contrato

- Los nombres de estados y niveles (`'AMBAR'`, `'ROJO'`, …) son fijos: la UI los usa para colores y textos.
- `answerNormalized` **nunca** sale del motor hacia la vista del receptor ni hacia logs.
- Toda respuesta enmascarada se muestra como `••••` (cuatro puntos), en todas las vistas.
- `country` existe solo para mostrarse en el grafo; está prohibido usarlo en `src/engine/score.ts` y `src/engine/policy.ts`.
- Toda fecha (`ISODate`) que produzca el motor sale del `now` que recibe. Ninguna función de `src/engine/` llama a `new Date()` ni a `Date.now()`.
- Cualquier cambio en este archivo requiere avisar al equipo y actualizar este spec.
