import type { RiskFactor, SendRequest, World } from '@/shared/contracts';

const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;
const TAB_RETURN_RUSH_MS = 10_000;
const PANIC_SPEED_MS = 2_000;

export interface ScoreResult {
  score: number;
  factors: RiskFactor[];
  isRecipientNew: boolean;
  hasMuleFanIn: boolean;
}

/**
 * Calcula el score determinístico (0–100) y los factores ordenados de mayor a menor.
 */
export function computeScore(
  req: SendRequest,
  world: World,
  now: Date,
): ScoreResult {
  const sender = world.accounts[req.from];
  const recipient = world.accounts[req.to];
  if (!sender) {
    throw new Error(`Cuenta remitente no encontrada: ${req.from}`);
  }
  if (!recipient) {
    throw new Error(`Cuenta receptora no encontrada: ${req.to}`);
  }

  const factors: RiskFactor[] = [];
  const nowMs = now.getTime();

  if (req.telemetry.pastedRecipient) {
    factors.push({
      code: 'PASTED_RECIPIENT',
      label: 'Pegaste el destinatario',
      points: 10,
    });
  }

  if (
    req.telemetry.returnedFromOtherTabMsBeforeConfirm !== null &&
    req.telemetry.returnedFromOtherTabMsBeforeConfirm <= TAB_RETURN_RUSH_MS
  ) {
    factors.push({
      code: 'TAB_RETURN_RUSH',
      label: 'Volviste de otra app y confirmaste rápido',
      points: 10,
    });
  }

  if (req.telemetry.msFormCompleteToConfirm < PANIC_SPEED_MS) {
    factors.push({
      code: 'PANIC_SPEED',
      label: 'Confirmaste muy rápido',
      points: 15,
    });
  }

  const hasPriorAccredited = world.transfers.some(
    (t) =>
      t.request.from === req.from &&
      t.request.to === req.to &&
      t.state === 'ACREDITADO',
  );
  const isRecipientNew =
    !hasPriorAccredited && !sender.frequentContacts.includes(req.to);

  if (isRecipientNew) {
    factors.push({
      code: 'RECIPIENT_NEW',
      label: 'Destinatario nuevo',
      points: 15,
    });
  }

  const recipientAgeMs = Math.max(0, nowMs - Date.parse(recipient.createdAt));
  if (recipientAgeMs < DAY_MS) {
    factors.push({
      code: 'RECIPIENT_AGE_24H',
      label: 'Cuenta destino creada hace menos de un día',
      points: 20,
    });
  } else if (recipientAgeMs < 7 * DAY_MS) {
    factors.push({
      code: 'RECIPIENT_AGE_7D',
      label: 'Cuenta destino creada esta semana',
      points: 10,
    });
  }

  if (sender.avgSendAmount > 0 && req.amount > 3 * sender.avgSendAmount) {
    factors.push({
      code: 'AMOUNT_ATYPICAL',
      label: 'Monto mucho mayor a tu promedio',
      points: 15,
    });
  }

  if (sender.balance > 0 && req.amount > 0.5 * sender.balance) {
    factors.push({
      code: 'AMOUNT_SHARE_50',
      label: 'Más de la mitad de tu saldo',
      points: 10,
    });
  }

  const recentUniqueSenders = new Set(
    world.transfers
      .filter(
        (t) =>
          t.request.to === req.to &&
          t.state !== 'NO_COMPLETADO' &&
          t.state !== 'CANCELADO_CONGELADO' &&
          nowMs - Date.parse(t.request.createdAt) >= 0 &&
          nowMs - Date.parse(t.request.createdAt) <= DAY_MS,
      )
      .map((t) => t.request.from),
  );
  const hasMuleFanIn = recentUniqueSenders.size >= 5;

  if (hasMuleFanIn) {
    factors.push({
      code: 'MULE_FAN_IN',
      label: 'Esta cuenta recibió de muchas personas hoy',
      points: 20,
    });
  }

  factors.sort((a, b) => b.points - a.points);
  const rawScore = factors.reduce((sum, f) => sum + f.points, 0);

  return {
    score: Math.min(100, rawScore),
    factors,
    isRecipientNew,
    hasMuleFanIn,
  };
}
