import type {
  AiGuardRequest,
  AiGuardResponse,
  AnswerOutcome,
  BalanceDelta,
  LedgerResult,
  Transfer,
} from '@/shared/contracts';
import { isSuspiciousAnswer, normalizeAnswer } from '@/shared/inputGuard';
import { roundMoney } from './ledger';

export type SemanticChecker = (
  req: Extract<AiGuardRequest, { task: 'SEMANTIC_MATCH' }>,
) => Promise<Extract<AiGuardResponse, { task: 'SEMANTIC_MATCH' }>>;

const SEMANTIC_CONFIDENCE_THRESHOLD = 0.7;

function applyFailure(
  t: Transfer,
  now: Date,
  outcome: 'WRONG' | 'REJECTED_INPUT',
): LedgerResult & { outcome: AnswerOutcome } {
  const kq = t.keyQuestion!;
  const nextAttempts = Math.max(0, kq.attemptsLeft - 1) as 0 | 1;
  const nextState = nextAttempts === 0 ? 'NO_COMPLETADO' : 'EN_RESGUARDO_LLAVE';
  const amount = roundMoney(t.request.amount);
  const deltas: BalanceDelta[] =
    nextAttempts === 0 ? [{ belotag: t.request.from, delta: amount }] : [];

  return {
    transfer: {
      ...t,
      state: nextState,
      keyQuestion: {
        ...kq,
        attemptsLeft: nextAttempts,
      },
      history: [
        ...t.history,
        {
          at: now.toISOString(),
          from: t.state,
          to: nextState,
          by: 'receiver',
          deltas,
        },
      ],
    },
    deltas,
    outcome,
  };
}

/**
 * Evalúa una respuesta del receptor siguiendo estrictamente el orden de guardas:
 * estado -> expiración -> filtro anti-inyección -> coincidencia exacta -> IA semántica -> descuento.
 */
export async function submitAnswer(
  t: Transfer,
  candidate: string,
  ai: SemanticChecker,
  now: Date,
): Promise<LedgerResult & { outcome: AnswerOutcome }> {
  if (t.state !== 'EN_RESGUARDO_LLAVE' || !t.keyQuestion) {
    throw new Error('Estado inválido para responder');
  }

  const kq = t.keyQuestion;
  const amount = roundMoney(t.request.amount);

  if (now.getTime() >= Date.parse(kq.expiresAt)) {
    const deltas: BalanceDelta[] = [{ belotag: t.request.from, delta: amount }];
    return {
      transfer: {
        ...t,
        state: 'NO_COMPLETADO',
        keyQuestion: { ...kq, attemptsLeft: 0 },
        history: [
          ...t.history,
          {
            at: now.toISOString(),
            from: t.state,
            to: 'NO_COMPLETADO',
            by: 'clock',
            deltas,
          },
        ],
      },
      deltas,
      outcome: 'EXPIRED',
    };
  }

  if (isSuspiciousAnswer(candidate)) {
    return applyFailure(t, now, 'REJECTED_INPUT');
  }

  if (normalizeAnswer(candidate) === kq.answerNormalized) {
    const deltas: BalanceDelta[] = [{ belotag: t.request.to, delta: amount }];
    return {
      transfer: {
        ...t,
        state: 'ACREDITADO',
        history: [
          ...t.history,
          {
            at: now.toISOString(),
            from: t.state,
            to: 'ACREDITADO',
            by: 'receiver',
            deltas,
          },
        ],
      },
      deltas,
      outcome: 'EXACT_MATCH',
    };
  }

  const semantic = await ai({
    task: 'SEMANTIC_MATCH',
    question: kq.question,
    expected: kq.answerNormalized,
    candidate,
  });

  if (semantic.similar && semantic.confidence >= SEMANTIC_CONFIDENCE_THRESHOLD) {
    return {
      transfer: {
        ...t,
        state: 'PENDIENTE_CONFIRMACION_REMITENTE',
        keyQuestion: {
          ...kq,
          lastCandidate: candidate.trim(),
        },
        history: [
          ...t.history,
          {
            at: now.toISOString(),
            from: t.state,
            to: 'PENDIENTE_CONFIRMACION_REMITENTE',
            by: 'receiver',
            deltas: [],
          },
        ],
      },
      deltas: [],
      outcome: 'SEMANTIC_MATCH',
    };
  }

  return applyFailure(t, now, 'WRONG');
}
