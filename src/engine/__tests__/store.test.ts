import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createSeedWorld, DEFAULT_DEMO_NOW, DEMO_PRESETS } from '@/engine/seed';
import { useDemoStore } from '@/store/useDemoStore';

describe('useDemoStore', () => {
  beforeEach(() => {
    useDemoStore.getState().loadScenario('e1-remesa');
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('reset() deja world exactamente igual al seed', () => {
    const store = useDemoStore.getState();
    store.startSend({
      from: '@rosa.lima',
      to: '@carlos.madrid',
      amount: 120,
      purpose: 'FAMILIA_AMIGO',
      telemetry: DEMO_PRESETS['e1-remesa'].telemetry,
    });
    expect(useDemoStore.getState().world.accounts['@rosa.lima'].balance).toBe(
      1380,
    );

    useDemoStore.getState().reset();
    const afterReset = useDemoStore.getState();
    expect(afterReset.activeTransfer).toBeNull();
    expect(afterReset.world).toEqual(createSeedWorld(DEFAULT_DEMO_NOW));
  });

  it('loadScenario() reinicia saldos entre escenarios y permite completar E3a y E4 sin deriva', async () => {
    useDemoStore.getState().loadScenario('e3a-familiar');
    useDemoStore.getState().startSend({
      from: '@rosa.lima',
      to: '@carlos.trabajo',
      amount: 400,
      purpose: 'FAMILIA_AMIGO',
      telemetry: DEMO_PRESETS['e3a-familiar'].telemetry,
    });

    expect(useDemoStore.getState().activeTransfer).toBeNull();
    expect(useDemoStore.getState().pendingAssessment?.initialState).toBe(
      'EN_RESGUARDO_LLAVE',
    );

    useDemoStore.getState().confirmKeyQuestion({
      question: '¿Cómo se llamaba nuestro perro?',
      answer: 'Toby',
      holdHours: 24,
    });
    expect(useDemoStore.getState().activeTransfer?.state).toBe(
      'EN_RESGUARDO_LLAVE',
    );

    const outcome = await useDemoStore.getState().submitAnswer('Tobi');
    expect(outcome).toBe('SEMANTIC_MATCH');
    expect(useDemoStore.getState().activeTransfer?.state).toBe(
      'PENDIENTE_CONFIRMACION_REMITENTE',
    );

    useDemoStore.getState().confirmSemanticMatch(true);
    expect(useDemoStore.getState().activeTransfer?.state).toBe('ACREDITADO');
    expect(useDemoStore.getState().world.accounts['@rosa.lima'].balance).toBe(
      1100,
    );

    // Al cambiar a e4-ato, Rosa vuelve a tener $1.500 y se evalúa con el seed limpio
    useDemoStore.getState().loadScenario('e4-ato');
    expect(useDemoStore.getState().world.accounts['@rosa.lima'].balance).toBe(
      1500,
    );
    useDemoStore.getState().startSend({
      from: '@rosa.lima',
      to: '@retiro.rapido',
      amount: 1380,
      purpose: 'FAMILIA_AMIGO',
      telemetry: DEMO_PRESETS['e4-ato'].telemetry,
    });
    expect(useDemoStore.getState().activeTransfer?.state).toBe(
      'ENFRIAMIENTO_ATO',
    );

    useDemoStore.getState().cancelAndFreeze('@carlos.madrid');
    expect(useDemoStore.getState().activeTransfer?.state).toBe(
      'CANCELADO_CONGELADO',
    );
    expect(useDemoStore.getState().world.accounts['@rosa.lima'].balance).toBe(
      1500,
    );
  });

  it('simulateNextExpiry() adelanta el reloj y resuelve el vencimiento', () => {
    useDemoStore.getState().loadScenario('e3b-freelancer');
    useDemoStore.getState().startSend({
      from: '@rosa.lima',
      to: '@diego.freelance',
      amount: 80,
      purpose: 'PAGO_NUEVO_SERVICIO',
      telemetry: DEMO_PRESETS['e3b-freelancer'].telemetry,
    });
    expect(useDemoStore.getState().activeTransfer?.state).toBe(
      'EN_RESGUARDO_VENTANA',
    );

    useDemoStore.getState().simulateNextExpiry();
    expect(useDemoStore.getState().activeTransfer?.state).toBe('ACREDITADO');
    expect(
      useDemoStore.getState().world.accounts['@diego.freelance'].balance,
    ).toBe(130);
  });

  it('reset() incrementa resetVersion aunque permanezca en el mismo escenario', () => {
    const before = useDemoStore.getState().resetVersion;
    useDemoStore.getState().reset();
    expect(useDemoStore.getState().resetVersion).toBe(before + 1);
  });

  it('startSend() conserva explanationSource: template cuando /api/ai-guard responde fallback y solo actualiza con groq', async () => {
    useDemoStore.getState().loadScenario('e3b-freelancer');

    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({
        ok: true,
        json: async () => ({
          task: 'EXPLAIN',
          text: 'Explicación de respaldo del servidor.',
          source: 'fallback',
        }),
      })),
    );

    useDemoStore.getState().startSend({
      from: '@rosa.lima',
      to: '@diego.freelance',
      amount: 80,
      purpose: 'PAGO_NUEVO_SERVICIO',
      telemetry: DEMO_PRESETS['e3b-freelancer'].telemetry,
    });

    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(useDemoStore.getState().activeTransfer?.assessment.explanationSource).toBe(
      'template',
    );

    useDemoStore.getState().reset();
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({
        ok: true,
        json: async () => ({
          task: 'EXPLAIN',
          text: 'Explicación redactada por Groq.',
          source: 'groq',
        }),
      })),
    );

    useDemoStore.getState().startSend({
      from: '@rosa.lima',
      to: '@diego.freelance',
      amount: 80,
      purpose: 'PAGO_NUEVO_SERVICIO',
      telemetry: DEMO_PRESETS['e3b-freelancer'].telemetry,
    });

    await vi.waitFor(() => {
      expect(
        useDemoStore.getState().activeTransfer?.assessment.explanationSource,
      ).toBe('groq');
    });
    expect(useDemoStore.getState().activeTransfer?.assessment.explanation).toBe(
      'Explicación redactada por Groq.',
    );
  });

  it('submitAnswer() ignora respuestas tardías si hubo reset() o cambio de escenario antes de resolver', async () => {
    useDemoStore.getState().loadScenario('e3a-familiar');
    useDemoStore.getState().startSend({
      from: '@rosa.lima',
      to: '@carlos.trabajo',
      amount: 400,
      purpose: 'FAMILIA_AMIGO',
      telemetry: DEMO_PRESETS['e3a-familiar'].telemetry,
    });
    useDemoStore.getState().confirmKeyQuestion({
      question: '¿Cómo se llamaba nuestro perro?',
      answer: 'Toby',
      holdHours: 24,
    });

    let resolveFetch!: (value: unknown) => void;
    const deferredFetch = new Promise((resolve) => {
      resolveFetch = resolve;
    });
    vi.stubGlobal('fetch', vi.fn(() => deferredFetch));

    const pendingOutcome = useDemoStore.getState().submitAnswer('Tobi');
    useDemoStore.getState().reset();

    resolveFetch({
      ok: true,
      json: async () => ({
        task: 'SEMANTIC_MATCH',
        similar: true,
        confidence: 0.95,
        source: 'groq',
      }),
    });

    await pendingOutcome;
    expect(useDemoStore.getState().activeTransfer).toBeNull();
    expect(useDemoStore.getState().world).toEqual(
      createSeedWorld(DEFAULT_DEMO_NOW),
    );
  });

  it('el Modo Accesible nunca se activa automáticamente al cambiar de escenario o enviar', () => {
    useDemoStore.getState().setAccessibleMode(false);
    useDemoStore.getState().loadScenario('e2-suplantacion');
    expect(useDemoStore.getState().isAccessibleMode).toBe(false);

    useDemoStore.getState().startSend({
      from: '@rosa.lima',
      to: '@carlos.nuevo99',
      amount: 450,
      purpose: 'FAMILIA_AMIGO',
      telemetry: DEMO_PRESETS['e2-suplantacion'].telemetry,
    });
    expect(useDemoStore.getState().isAccessibleMode).toBe(false);

    useDemoStore.getState().reset();
    expect(useDemoStore.getState().isAccessibleMode).toBe(false);

    useDemoStore.getState().setAccessibleMode(true);
    useDemoStore.getState().loadScenario('e1-remesa');
    useDemoStore.getState().reset();
    expect(useDemoStore.getState().isAccessibleMode).toBe(true);
  });
});
