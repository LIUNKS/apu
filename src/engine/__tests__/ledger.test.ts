import { describe, expect, it, vi } from 'vitest';
import {
  assess,
  cancelAndFreeze,
  confirmSemanticMatch,
  createTransfer,
  recoverNow,
  releaseEarly,
  submitAnswer,
  tick,
} from '@/engine';
import {
  createSeedWorld,
  DEFAULT_DEMO_NOW,
  DEMO_PRESETS,
} from '@/engine/seed';
import type { SendRequest } from '@/shared/contracts';
import { fallbackSemanticMatch } from '@/shared/inputGuard';

function reqFrom(
  presetId: keyof typeof DEMO_PRESETS,
  overrides: Partial<SendRequest> = {},
): SendRequest {
  const preset = DEMO_PRESETS[presetId];
  return {
    id: `tx-${presetId}`,
    from: preset.from,
    to: preset.to,
    amount: preset.amount,
    purpose: preset.purpose,
    telemetry: preset.telemetry,
    createdAt: DEFAULT_DEMO_NOW.toISOString(),
    ...overrides,
  };
}

describe('Ledger y guardas de máquina de estados', () => {
  it('ROJO + PAGO_NUEVO_SERVICIO -> EN_RESGUARDO_VENTANA', () => {
    const world = createSeedWorld(DEFAULT_DEMO_NOW);
    const req = reqFrom('e2-suplantacion', { purpose: 'PAGO_NUEVO_SERVICIO' });
    const assessment = assess(req, world, DEFAULT_DEMO_NOW);

    expect(assessment.level).toBe('ROJO');
    expect(assessment.initialState).toBe('EN_RESGUARDO_VENTANA');
    const created = createTransfer(req, assessment, {}, DEFAULT_DEMO_NOW);
    expect(created.transfer.state).toBe('EN_RESGUARDO_VENTANA');
  });

  it('EN_RESGUARDO_VENTANA acredita al vencer 10 min y permite recoverNow antes', () => {
    const world = createSeedWorld(DEFAULT_DEMO_NOW);
    const req = reqFrom('e3b-freelancer');
    const assessment = assess(req, world, DEFAULT_DEMO_NOW);
    const created = createTransfer(req, assessment, {}, DEFAULT_DEMO_NOW);

    const beforeExpiry = tick(
      created.transfer,
      new Date(DEFAULT_DEMO_NOW.getTime() + 9 * 60_000),
    );
    expect(beforeExpiry.transfer.state).toBe('EN_RESGUARDO_VENTANA');
    expect(beforeExpiry.deltas).toEqual([]);

    const atExpiry = tick(
      created.transfer,
      new Date(DEFAULT_DEMO_NOW.getTime() + 10 * 60_000),
    );
    expect(atExpiry.transfer.state).toBe('ACREDITADO');
    expect(atExpiry.deltas).toEqual([{ belotag: '@diego.freelance', delta: 80 }]);

    const recovered = recoverNow(
      created.transfer,
      new Date(DEFAULT_DEMO_NOW.getTime() + 60_000),
    );
    expect(recovered.transfer.state).toBe('NO_COMPLETADO');
    expect(recovered.deltas).toEqual([{ belotag: '@rosa.lima', delta: 80 }]);
  });

  it('Invariantes: EN_RESGUARDO_LLAVE, PENDIENTE_CONFIRMACION_REMITENTE y ENFRIAMIENTO_ATO nunca acreditan por tiempo ni releaseEarly', async () => {
    const world = createSeedWorld(DEFAULT_DEMO_NOW);
    const rojoReq = reqFrom('e3a-familiar');
    const rojoAssessment = assess(rojoReq, world, DEFAULT_DEMO_NOW);
    const llave = createTransfer(
      rojoReq,
      rojoAssessment,
      { question: 'Perro?', answer: 'Toby', holdHours: 1 },
      DEFAULT_DEMO_NOW,
    );

    expect(() => releaseEarly(llave.transfer, DEFAULT_DEMO_NOW)).toThrow();
    const expiredLlave = tick(
      llave.transfer,
      new Date(DEFAULT_DEMO_NOW.getTime() + 2 * 3_600_000),
    );
    expect(expiredLlave.transfer.state).toBe('NO_COMPLETADO');
    expect(expiredLlave.deltas).toEqual([{ belotag: '@rosa.lima', delta: 400 }]);

    const pendiente = await submitAnswer(
      llave.transfer,
      'Tobi',
      async (r) => fallbackSemanticMatch(r.expected, r.candidate),
      new Date(DEFAULT_DEMO_NOW.getTime() + 30_000),
    );
    expect(pendiente.transfer.state).toBe('PENDIENTE_CONFIRMACION_REMITENTE');
    expect(() => releaseEarly(pendiente.transfer, DEFAULT_DEMO_NOW)).toThrow();

    const expiredPendiente = tick(
      pendiente.transfer,
      new Date(DEFAULT_DEMO_NOW.getTime() + 3_600_000),
    );
    expect(expiredPendiente.transfer.state).toBe('NO_COMPLETADO');

    const atoReq = reqFrom('e4-ato');
    const atoAssessment = assess(atoReq, world, DEFAULT_DEMO_NOW);
    const ato = createTransfer(atoReq, atoAssessment, {}, DEFAULT_DEMO_NOW);
    expect(() => releaseEarly(ato.transfer, DEFAULT_DEMO_NOW)).toThrow();
    expect(() => recoverNow(ato.transfer, DEFAULT_DEMO_NOW)).toThrow();

    const expiredAto = tick(
      ato.transfer,
      new Date(DEFAULT_DEMO_NOW.getTime() + 30 * 60_000),
    );
    expect(expiredAto.transfer.state).toBe('NO_COMPLETADO');
    expect(expiredAto.deltas).toEqual([{ belotag: '@rosa.lima', delta: 1380 }]);
    expect(expiredAto.alert?.priority).toBe('ALTA');
  });

  it('Guardas de submitAnswer y confirmSemanticMatch', async () => {
    const world = createSeedWorld(DEFAULT_DEMO_NOW);
    const req = reqFrom('e3a-familiar');
    const assessment = assess(req, world, DEFAULT_DEMO_NOW);
    const created = createTransfer(
      req,
      assessment,
      { question: 'Perro?', answer: 'Toby', holdHours: 6 },
      DEFAULT_DEMO_NOW,
    );

    const aiNeverCalled = vi.fn(async () => ({
      task: 'SEMANTIC_MATCH' as const,
      similar: false,
      confidence: 0,
      source: 'fallback' as const,
    }));

    const exact = await submitAnswer(
      created.transfer,
      '  Tóby! ',
      aiNeverCalled,
      new Date(DEFAULT_DEMO_NOW.getTime() + 10_000),
    );
    expect(exact.outcome).toBe('EXACT_MATCH');
    expect(exact.transfer.state).toBe('ACREDITADO');
    expect(aiNeverCalled).not.toHaveBeenCalled();

    const expired = await submitAnswer(
      created.transfer,
      'Toby',
      aiNeverCalled,
      new Date(DEFAULT_DEMO_NOW.getTime() + 6 * 3_600_000),
    );
    expect(expired.outcome).toBe('EXPIRED');
    expect(expired.transfer.state).toBe('NO_COMPLETADO');
    expect(aiNeverCalled).not.toHaveBeenCalled();

    const pending = await submitAnswer(
      created.transfer,
      'Tobi',
      async (r) => fallbackSemanticMatch(r.expected, r.candidate),
      new Date(DEFAULT_DEMO_NOW.getTime() + 10_000),
    );
    await expect(
      submitAnswer(pending.transfer, 'Toby', aiNeverCalled, DEFAULT_DEMO_NOW),
    ).rejects.toThrow();

    const rejectedOnce = confirmSemanticMatch(
      pending.transfer,
      false,
      new Date(DEFAULT_DEMO_NOW.getTime() + 20_000),
    );
    expect(rejectedOnce.transfer.state).toBe('EN_RESGUARDO_LLAVE');
    expect(rejectedOnce.transfer.keyQuestion?.attemptsLeft).toBe(1);

    const pending2 = await submitAnswer(
      rejectedOnce.transfer,
      'Tobi',
      async (r) => fallbackSemanticMatch(r.expected, r.candidate),
      new Date(DEFAULT_DEMO_NOW.getTime() + 30_000),
    );
    const rejectedTwice = confirmSemanticMatch(
      pending2.transfer,
      false,
      new Date(DEFAULT_DEMO_NOW.getTime() + 40_000),
    );
    expect(rejectedTwice.transfer.state).toBe('NO_COMPLETADO');
    expect(rejectedTwice.deltas).toEqual([{ belotag: '@rosa.lima', delta: 400 }]);
  });

  it('cancelAndFreeze autoriza al dueño desde su dispositivo habitual', () => {
    const world = createSeedWorld(DEFAULT_DEMO_NOW);
    const req = reqFrom('e4-ato');
    const assessment = assess(req, world, DEFAULT_DEMO_NOW);
    const created = createTransfer(req, assessment, {}, DEFAULT_DEMO_NOW);

    const cancelledByOwner = cancelAndFreeze(
      created.transfer,
      '@rosa.lima',
      world.accounts['@rosa.lima'],
      new Date(DEFAULT_DEMO_NOW.getTime() + 15_000),
      'dev-rosa-phone',
    );
    expect(cancelledByOwner.transfer.state).toBe('CANCELADO_CONGELADO');
    expect(cancelledByOwner.transfer.history.at(-1)?.by).toBe('sender');
  });
});
