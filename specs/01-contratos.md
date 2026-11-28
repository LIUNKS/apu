# 01 · Contratos compartidos

**Archivo:** `src/shared/contracts.ts` · **Dueño final:** Dev 4 · **Lo usan:** todos

Este archivo es lo primero que se hace merge. Define los tipos que comparten UI, motor y función serverless, para que los 5 devs trabajen en paralelo sin romperse entre sí. No contiene lógica.

## Tipos

```ts
// ---------- Identidades ----------
export type Belotag = `@${string}`;
export type DeviceId = string;
export type Money = number;            // USD con 2 decimales
export type ISODate = string;          // new Date().toISOString()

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

// ---------- Telemetría (Capa 1) ----------
export interface TelemetrySnapshot {
  pastedRecipient: boolean;            // el belotag se pegó desde el portapapeles
  returnedFromOtherTabMsBeforeConfirm: number | null; // ms entre volver a la pestaña y confirmar
  msFormCompleteToConfirm: number;     // ms entre formulario completo y "Enviar"
  deviceId: DeviceId;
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
  explanation?: string;                // 1 frase; la redacta ai-guard o una plantilla
}

// ---------- Reputación comunitaria (Ander) ----------
export type ReportKind = 'BLOQUEO' | 'REPORTE_ESTAFA';

export interface CommunityReport {
  id: string;
  reporter: Belotag;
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

// ---------- Ledger y resguardo (Capa 3) ----------
export type TransferState =
  | 'ACREDITADO'
  | 'EN_RESGUARDO_VENTANA'             // ÁMBAR: ventana reversible de 10 min
  | 'EN_RESGUARDO_LLAVE'               // ROJO: esperando la Pregunta Llave
  | 'PENDIENTE_CONFIRMACION_REMITENTE' // ROJO: Groq vio similitud; Rosa confirma
  | 'ENFRIAMIENTO_ATO'                 // CRÍTICO: 30 min sin liberación posible
  | 'NO_COMPLETADO'                    // la plata sigue en el saldo del remitente
  | 'CANCELADO_CONGELADO';             // CRÍTICO cancelado por dueño o círculo

export type HoldHours = 1 | 6 | 12 | 24;

export interface KeyQuestion {
  question: string;
  answerNormalized: string;            // solo en el motor; nunca se envía a la UI del receptor
  attemptsLeft: 0 | 1 | 2;
  expiresAt: ISODate;
  lastCandidate?: string;              // última respuesta del receptor (para que Rosa confirme)
}

export interface Transfer {
  request: SendRequest;
  assessment: RiskAssessment;
  state: TransferState;
  keyQuestion?: KeyQuestion;           // solo en ROJO
  windowEndsAt?: ISODate;              // solo en ÁMBAR
  cooldownEndsAt?: ISODate;            // solo en CRÍTICO
  history: { at: ISODate; from: TransferState | null; to: TransferState; by: string }[];
}

// ---------- Grafo (Capa 4) ----------
export interface GraphNode {
  id: Belotag | DeviceId;
  type: 'ACCOUNT' | 'DEVICE';
  country?: string;
  flagged: boolean;                    // tinte rojo en React Flow
}
export interface GraphEdge { from: Belotag; to: DeviceId; }

// ---------- ai-guard ----------
export type AiGuardRequest =
  | { task: 'SEMANTIC_MATCH'; question: string; expected: string; candidate: string }
  | { task: 'EXPLAIN'; level: RiskLevel; factors: string[]; locale: 'es' };

export type AiGuardResponse =
  | { task: 'SEMANTIC_MATCH'; similar: boolean; confidence: number; source: 'groq' | 'fallback' }
  | { task: 'EXPLAIN'; text: string; source: 'groq' | 'fallback' };

// ---------- Resultado de un intento de Pregunta Llave ----------
export type AnswerOutcome =
  | 'EXACT_MATCH'      // acredita directo, sin IA
  | 'SEMANTIC_MATCH'   // pasa a PENDIENTE_CONFIRMACION_REMITENTE
  | 'WRONG'            // descuenta un intento
  | 'REJECTED_INPUT';  // entrada inválida (muy larga, parece instrucción); descuenta un intento
```

## Reglas del contrato

- Los nombres de estados y niveles (`'AMBAR'`, `'ROJO'`, …) son fijos: la UI los usa para colores y textos.
- `answerNormalized` **nunca** sale del motor hacia la vista del receptor ni hacia logs.
- `country` existe solo para mostrarse en el grafo; está prohibido usarlo en `src/engine/score.ts`.
- Cualquier cambio en este archivo requiere avisar al equipo y actualizar este spec.
