import type {
  Account,
  BalanceDelta,
  ApuTag,
  DeviceId,
  HoldHours,
  KeyQuestion,
  LedgerResult,
  RiskAssessment,
  SendRequest,
  Transfer,
  TransferState,
  TransitionActor,
} from '@/shared/contracts';
import { normalizeAnswer } from '@/shared/inputGuard';

const WINDOW_MINUTES = 10;
const ATO_COOLDOWN_MINUTES = 30;
const HOUR_MS = 3_600_000;
const MINUTE_MS = 60_000;

export function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

function appendTransition(
  t: Transfer,
  to: TransferState,
  by: TransitionActor,
  deltas: BalanceDelta[],
  now: Date,
  extra?: Partial<Pick<Transfer, 'keyQuestion'>>,
): Transfer {
  return {
    ...t,
    ...extra,
    state: to,
    history: [
      ...t.history,
      {
        at: now.toISOString(),
        from: t.state,
        to,
        by,
        deltas,
      },
    ],
  };
}

/**
 * Crea un Transfer en su estado inicial y emite los deltas contables correspondientes.
 */
export function createTransfer(
  req: SendRequest,
  assessment: RiskAssessment,
  opts: { question?: string; answer?: string; holdHours?: HoldHours },
  now: Date,
): LedgerResult {
  const amount = roundMoney(req.amount);
  const state = assessment.initialState;
  const nowIso = now.toISOString();

  if (state === 'ACREDITADO') {
    const deltas: BalanceDelta[] = [
      { aputag: req.from, delta: -amount },
      { aputag: req.to, delta: amount },
    ];
    return {
      transfer: {
        request: req,
        assessment,
        state,
        history: [{ at: nowIso, from: null, to: state, by: 'engine', deltas }],
      },
      deltas,
    };
  }

  const reserveDeltas: BalanceDelta[] = [{ aputag: req.from, delta: -amount }];

  if (state === 'EN_RESGUARDO_VENTANA') {
    const windowEndsAt = new Date(
      now.getTime() + WINDOW_MINUTES * MINUTE_MS,
    ).toISOString();
    return {
      transfer: {
        request: req,
        assessment,
        state,
        windowEndsAt,
        history: [
          { at: nowIso, from: null, to: state, by: 'engine', deltas: reserveDeltas },
        ],
      },
      deltas: reserveDeltas,
    };
  }

  if (state === 'EN_RESGUARDO_LLAVE') {
    const question = opts.question?.trim() ?? '';
    const answer = opts.answer?.trim() ?? '';
    if (!question || !answer) {
      throw new Error('La Pregunta Llave requiere pregunta y respuesta');
    }
    const holdHours: HoldHours = opts.holdHours ?? 24;
    const keyQuestion: KeyQuestion = {
      question,
      answerNormalized: normalizeAnswer(answer),
      attemptsLeft: 2,
      expiresAt: new Date(now.getTime() + holdHours * HOUR_MS).toISOString(),
    };
    return {
      transfer: {
        request: req,
        assessment,
        state,
        keyQuestion,
        history: [
          { at: nowIso, from: null, to: state, by: 'engine', deltas: reserveDeltas },
        ],
      },
      deltas: reserveDeltas,
    };
  }

  const cooldownEndsAt = new Date(
    now.getTime() + ATO_COOLDOWN_MINUTES * MINUTE_MS,
  ).toISOString();
  return {
    transfer: {
      request: req,
      assessment,
      state: 'ENFRIAMIENTO_ATO',
      cooldownEndsAt,
      history: [
        {
          at: nowIso,
          from: null,
          to: 'ENFRIAMIENTO_ATO',
          by: 'engine',
          deltas: reserveDeltas,
        },
      ],
    },
    deltas: reserveDeltas,
  };
}

/**
 * Confirmación explícita del remitente tras una coincidencia semántica en Pregunta Llave.
 */
export function confirmSemanticMatch(
  t: Transfer,
  accept: boolean,
  now: Date,
): LedgerResult {
  if (t.state !== 'PENDIENTE_CONFIRMACION_REMITENTE' || !t.keyQuestion) {
    throw new Error('Estado inválido para confirmar coincidencia');
  }

  const amount = roundMoney(t.request.amount);

  if (now.getTime() >= Date.parse(t.keyQuestion.expiresAt)) {
    const deltas: BalanceDelta[] = [{ aputag: t.request.from, delta: amount }];
    return {
      transfer: appendTransition(t, 'NO_COMPLETADO', 'clock', deltas, now, {
        keyQuestion: { ...t.keyQuestion, attemptsLeft: 0 },
      }),
      deltas,
    };
  }

  if (accept) {
    const deltas: BalanceDelta[] = [{ aputag: t.request.to, delta: amount }];
    return {
      transfer: appendTransition(t, 'ACREDITADO', 'sender', deltas, now),
      deltas,
    };
  }

  const nextAttempts = Math.max(0, t.keyQuestion.attemptsLeft - 1) as 0 | 1;
  if (nextAttempts === 0) {
    const deltas: BalanceDelta[] = [{ aputag: t.request.from, delta: amount }];
    return {
      transfer: appendTransition(t, 'NO_COMPLETADO', 'sender', deltas, now, {
        keyQuestion: { ...t.keyQuestion, attemptsLeft: 0 },
      }),
      deltas,
    };
  }

  return {
    transfer: appendTransition(t, 'EN_RESGUARDO_LLAVE', 'sender', [], now, {
      keyQuestion: { ...t.keyQuestion, attemptsLeft: nextAttempts },
    }),
    deltas: [],
  };
}

/**
 * Liberación anticipada de la ventana reversible (biometría simulada del remitente).
 */
export function releaseEarly(t: Transfer, now: Date): LedgerResult {
  if (t.state !== 'EN_RESGUARDO_VENTANA') {
    throw new Error('Solo se puede liberar anticipadamente desde ventana reversible');
  }

  const amount = roundMoney(t.request.amount);
  const deltas: BalanceDelta[] = [{ aputag: t.request.to, delta: amount }];

  return {
    transfer: appendTransition(t, 'ACREDITADO', 'sender', deltas, now),
    deltas,
  };
}

/**
 * «Recuperar mi plata ahora»: permitido en ventana o Pregunta Llave; prohibido en ATO y terminales.
 */
export function recoverNow(t: Transfer, now: Date): LedgerResult {
  if (
    t.state !== 'EN_RESGUARDO_VENTANA' &&
    t.state !== 'EN_RESGUARDO_LLAVE' &&
    t.state !== 'PENDIENTE_CONFIRMACION_REMITENTE'
  ) {
    throw new Error('No se puede recuperar fondos desde el estado actual');
  }

  const amount = roundMoney(t.request.amount);
  const deltas: BalanceDelta[] = [{ aputag: t.request.from, delta: amount }];

  return {
    transfer: appendTransition(t, 'NO_COMPLETADO', 'sender', deltas, now),
    deltas,
  };
}

/**
 * Cancela y congela una operación en ENFRIAMIENTO_ATO (solo Círculo o dueño desde su dispositivo habitual).
 */
export function cancelAndFreeze(
  t: Transfer,
  by: ApuTag,
  senderAccount: Account,
  now: Date,
  deviceId?: DeviceId,
): LedgerResult {
  if (t.state !== 'ENFRIAMIENTO_ATO') {
    throw new Error('Solo se puede cancelar y congelar en ENFRIAMIENTO_ATO');
  }

  let actor: TransitionActor | null = null;
  if (senderAccount.trustCircle.includes(by)) {
    actor = 'trust-circle';
  } else if (
    by === t.request.from &&
    deviceId !== undefined &&
    deviceId === senderAccount.usualDevice
  ) {
    actor = 'sender';
  }

  if (!actor) {
    throw new Error('Actor no autorizado para cancelar operación ATO');
  }

  const amount = roundMoney(t.request.amount);
  const deltas: BalanceDelta[] = [{ aputag: t.request.from, delta: amount }];

  return {
    transfer: appendTransition(t, 'CANCELADO_CONGELADO', actor, deltas, now),
    deltas,
  };
}

/**
 * Spec 12 · Aprobación desde el celular habitual.
 * La dueña aprueba un envío retenido por celular nuevo desde su `usualDevice`.
 * Es la ÚNICA salida de ENFRIAMIENTO_ATO hacia ACREDITADO: nunca por tiempo,
 * por el Círculo de Confianza ni por la IA. Devuelve el celular nuevo para
 * que el store lo registre y su próximo envío ya no se retenga.
 */
export function approveFromUsualDevice(
  t: Transfer,
  senderAccount: Account,
  deviceId: DeviceId,
  now: Date,
): LedgerResult & { registerDevice?: DeviceId } {
  if (t.state !== 'ENFRIAMIENTO_ATO') {
    throw new Error('Solo se puede aprobar un envío en ENFRIAMIENTO_ATO');
  }
  if (senderAccount.aputag !== t.request.from) {
    throw new Error('La cuenta no corresponde al remitente del envío');
  }
  if (deviceId !== senderAccount.usualDevice) {
    throw new Error('Solo el celular habitual puede aprobar');
  }

  // Vencido el enfriamiento, aprobar ya no acredita: aplica el vencimiento.
  if (t.cooldownEndsAt && now.getTime() >= Date.parse(t.cooldownEndsAt)) {
    return tick(t, now);
  }

  const amount = roundMoney(t.request.amount);
  const deltas: BalanceDelta[] = [{ aputag: t.request.to, delta: amount }];
  const newDevice = t.request.telemetry.deviceId;

  return {
    transfer: appendTransition(t, 'ACREDITADO', 'sender', deltas, now),
    deltas,
    registerDevice: senderAccount.devices.includes(newDevice) ? undefined : newDevice,
  };
}

/**
 * Evalúa vencimientos de ventana reversible, plazo de Pregunta Llave y enfriamiento ATO.
 */
export function tick(t: Transfer, now: Date): LedgerResult {
  const nowMs = now.getTime();
  const amount = roundMoney(t.request.amount);

  if (
    t.state === 'EN_RESGUARDO_VENTANA' &&
    t.windowEndsAt &&
    nowMs >= Date.parse(t.windowEndsAt)
  ) {
    const deltas: BalanceDelta[] = [{ aputag: t.request.to, delta: amount }];
    return {
      transfer: appendTransition(t, 'ACREDITADO', 'clock', deltas, now),
      deltas,
    };
  }

  if (
    (t.state === 'EN_RESGUARDO_LLAVE' ||
      t.state === 'PENDIENTE_CONFIRMACION_REMITENTE') &&
    t.keyQuestion &&
    nowMs >= Date.parse(t.keyQuestion.expiresAt)
  ) {
    const deltas: BalanceDelta[] = [{ aputag: t.request.from, delta: amount }];
    return {
      transfer: appendTransition(t, 'NO_COMPLETADO', 'clock', deltas, now, {
        keyQuestion: { ...t.keyQuestion, attemptsLeft: 0 },
      }),
      deltas,
    };
  }

  if (
    t.state === 'ENFRIAMIENTO_ATO' &&
    t.cooldownEndsAt &&
    nowMs >= Date.parse(t.cooldownEndsAt)
  ) {
    const deltas: BalanceDelta[] = [{ aputag: t.request.from, delta: amount }];
    return {
      transfer: appendTransition(t, 'NO_COMPLETADO', 'clock', deltas, now),
      deltas,
      alert: {
        id: `alt-ato-${nowMs}-${t.request.id}`,
        target: t.request.to,
        priority: 'ALTA',
        reason: 'Enfriamiento ATO vencido sin confirmación — pendiente de revisión',
        createdAt: now.toISOString(),
      },
    };
  }

  return { transfer: t, deltas: [] };
}
