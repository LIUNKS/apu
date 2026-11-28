import { describe, expect, it } from 'vitest';
import {
  assess,
  computeDecayedContribution,
  computeReportWeight,
  createTransfer,
  evaluateGraphFlag,
  getCommunityReputation,
  isBlockedBy,
  report,
  submitAnswer,
  submitAppeal,
} from '@/engine';
import {
  createSeedWorld,
  DEFAULT_DEMO_NOW,
  DEMO_PRESETS,
} from '@/engine/seed';
import type { CommunityReport, SendRequest } from '@/shared/contracts';

const DAY_MS = 86_400_000;

describe('Reputación comunitaria, apelaciones y contagio del grafo', () => {
  it('calcula pesos exactos, mitad en BLOQUEO y decaimiento a 30 días', () => {
    const world = createSeedWorld(DEFAULT_DEMO_NOW);

    // Cuenta nueva (<7d) sin KYC y sin relación -> 0.1
    expect(
      computeReportWeight(
        '@cambio.rapido24',
        '@diego.freelance',
        world,
        DEFAULT_DEMO_NOW,
      ),
    ).toBe(0.1);

    // Cuenta con KYC sin relación -> 0.3
    expect(
      computeReportWeight(
        '@diego.freelance',
        '@carlos.nuevo99',
        world,
        DEFAULT_DEMO_NOW,
      ),
    ).toBe(0.3);

    // >= 90 días + KYC + relación previa -> 1.5
    expect(
      computeReportWeight(
        '@rosa.lima',
        '@carlos.madrid',
        world,
        DEFAULT_DEMO_NOW,
      ),
    ).toBe(1.5);

    // Relación reciente (<90d) -> 1.0
    expect(
      computeReportWeight(
        '@carlos.trabajo',
        '@carlos.madrid',
        {
          ...world,
          transfers: [
            {
              ...world.transfers[0],
              request: {
                ...world.transfers[0].request,
                id: 'tx-rel',
                from: '@carlos.trabajo',
                to: '@carlos.madrid',
              },
            },
          ],
        },
        DEFAULT_DEMO_NOW,
      ),
    ).toBe(1.0);

    // BLOQUEO aporta la mitad y decaimiento a 30 días divide por 2
    const bloqueo: CommunityReport = {
      id: 'r-1',
      reporter: '@rosa.lima',
      target: '@carlos.nuevo99',
      kind: 'BLOQUEO',
      weight: 1.0,
      createdAt: DEFAULT_DEMO_NOW.toISOString(),
    };
    expect(computeDecayedContribution(bloqueo, DEFAULT_DEMO_NOW)).toBeCloseTo(
      0.5,
      5,
    );
    expect(
      computeDecayedContribution(
        bloqueo,
        new Date(DEFAULT_DEMO_NOW.getTime() + 30 * DAY_MS),
      ),
    ).toBeCloseTo(0.25, 5);
  });

  it('aplica pisos comunitarios, publicHint sin números (seguro con apu-graph) e isBlockedBy', () => {
    const world = createSeedWorld(DEFAULT_DEMO_NOW);
    const reports: CommunityReport[] = [
      {
        id: 'r-1',
        reporter: '@rosa.lima',
        target: '@diego.freelance',
        kind: 'REPORTE_ESTAFA',
        weight: 1.0,
        createdAt: DEFAULT_DEMO_NOW.toISOString(),
      },
      {
        id: 'r-2',
        reporter: 'apu-graph',
        target: '@diego.freelance',
        kind: 'REPORTE_ESTAFA',
        weight: 1.0,
        createdAt: DEFAULT_DEMO_NOW.toISOString(),
      },
      {
        id: 'r-3',
        reporter: '@rosa.lima',
        target: '@carlos.nuevo99',
        kind: 'BLOQUEO',
        weight: 1.5,
        createdAt: DEFAULT_DEMO_NOW.toISOString(),
      },
    ];
    const worldWithReports = { ...world, reports };

    const rep = getCommunityReputation(
      '@diego.freelance',
      worldWithReports,
      DEFAULT_DEMO_NOW,
    );
    expect(rep.effectiveWeight).toBe(2);
    expect(rep.strongReporters).toBe(2);
    expect(rep.publicHint).toBeTruthy();
    expect(rep.publicHint).not.toMatch(/\d/);

    expect(isBlockedBy('@rosa.lima', '@carlos.nuevo99', worldWithReports)).toBe(
      true,
    );

    const req: SendRequest = {
      id: 'tx-floor',
      from: '@rosa.lima',
      to: '@diego.freelance',
      amount: 10,
      purpose: 'FAMILIA_AMIGO',
      telemetry: DEMO_PRESETS['e1-remesa'].telemetry,
      createdAt: DEFAULT_DEMO_NOW.toISOString(),
    };
    const assessment = assess(req, worldWithReports, DEFAULT_DEMO_NOW);
    expect(assessment.level).toBe('ROJO');
  });

  it('no marca cuentas al fallar 2 veces con 1 remitente; sí marca al fallar frente a >= 2 remitentes', async () => {
    const world = createSeedWorld(DEFAULT_DEMO_NOW);
    const aiWrong = async () => ({
      task: 'SEMANTIC_MATCH' as const,
      similar: false,
      confidence: 0,
      source: 'fallback' as const,
    });

    const req1: SendRequest = {
      id: 'tx-r1',
      from: '@rosa.lima',
      to: '@carlos.nuevo99',
      amount: 450,
      purpose: 'FAMILIA_AMIGO',
      telemetry: DEMO_PRESETS['e2-suplantacion'].telemetry,
      createdAt: DEFAULT_DEMO_NOW.toISOString(),
    };
    const a1 = assess(req1, world, DEFAULT_DEMO_NOW);
    const t1 = createTransfer(
      req1,
      a1,
      { question: 'P?', answer: 'Toby', holdHours: 24 },
      DEFAULT_DEMO_NOW,
    ).transfer;
    const f1 = await submitAnswer(t1, 'No1', aiWrong, DEFAULT_DEMO_NOW);
    const f2 = await submitAnswer(f1.transfer, 'No2', aiWrong, DEFAULT_DEMO_NOW);

    const worldOneSender = {
      ...world,
      transfers: [...world.transfers, f2.transfer],
    };
    const eval1 = evaluateGraphFlag(
      '@carlos.nuevo99',
      worldOneSender,
      DEFAULT_DEMO_NOW,
    );
    expect(eval1.flagged).toEqual([]);

    // Un reporte sin relación previa tampoco marca ni contagia
    const noRelReport = report(
      {
        reporter: '@diego.freelance',
        target: '@carlos.nuevo99',
        kind: 'REPORTE_ESTAFA',
      },
      world,
      DEFAULT_DEMO_NOW,
    );
    expect(noRelReport.flagged).toEqual([]);
    expect(noRelReport.alert.priority).toBe('NORMAL');

    // Segundo remitente distinto falla ante @carlos.nuevo99
    const req2: SendRequest = {
      ...req1,
      id: 'tx-r2',
      from: '@carlos.madrid',
      amount: 200,
      telemetry: { ...req1.telemetry, deviceId: 'dev-carlos-phone' },
    };
    const a2 = assess(req2, worldOneSender, DEFAULT_DEMO_NOW);
    const t2 = createTransfer(
      req2,
      a2,
      { question: 'P?', answer: 'Sol', holdHours: 24 },
      DEFAULT_DEMO_NOW,
    ).transfer;
    const f3 = await submitAnswer(t2, 'Luna', aiWrong, DEFAULT_DEMO_NOW);

    const worldTwoSenders = {
      ...worldOneSender,
      transfers: [...worldOneSender.transfers, f3.transfer],
    };
    const eval2 = evaluateGraphFlag(
      '@carlos.nuevo99',
      worldTwoSenders,
      DEFAULT_DEMO_NOW,
    );
    expect(eval2.flagged).toContain('@carlos.nuevo99');
    expect(eval2.flagged).toContain('@cambio.rapido24');
  });

  it('submitAppeal crea Appeal con status RECIBIDA y sin usar Date.now()', () => {
    const appeal = submitAppeal('@cambio.rapido24', DEFAULT_DEMO_NOW, 'Error', 2);
    expect(appeal).toEqual({
      id: `apl-${DEFAULT_DEMO_NOW.getTime()}-2`,
      target: '@cambio.rapido24',
      reason: 'Error',
      status: 'RECIBIDA',
      createdAt: DEFAULT_DEMO_NOW.toISOString(),
    });
  });
});
