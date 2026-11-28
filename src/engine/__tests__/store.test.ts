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

  describe('modo «Sin APU» (spec 10)', () => {
    const sendPreset = (id: 'e1-remesa' | 'e2-suplantacion' | 'e4-ato') => {
      const p = DEMO_PRESETS[id];
      useDemoStore.getState().startSend({
        from: p.from,
        to: p.to,
        amount: p.amount,
        purpose: p.purpose,
        telemetry: p.telemetry,
      });
    };

    afterEach(() => {
      useDemoStore.getState().setApuEnabled(true);
    });

    it('apuEnabled inicia en true', () => {
      expect(useDemoStore.getState().apuEnabled).toBe(true);
    });

    it.each([
      ['e2-suplantacion', '@carlos.nuevo99', 450],
      ['e4-ato', '@retiro.rapido', 1380],
    ] as const)('sin APU, %s acredita al instante y no llama a /api/ai-guard', (id, to, amount) => {
      const fetchSpy = vi.fn();
      vi.stubGlobal('fetch', fetchSpy);
      useDemoStore.getState().loadScenario(id);
      useDemoStore.getState().setApuEnabled(false);
      const before = useDemoStore.getState().world.accounts[to].balance;

      sendPreset(id);

      const state = useDemoStore.getState();
      expect(state.activeTransfer?.state).toBe('ACREDITADO');
      expect(state.activeTransfer?.assessment.policyVersion).toBe('apu-disabled');
      expect(state.pendingAssessment).toBeNull();
      expect(state.world.accounts['@rosa.lima'].balance).toBe(1500 - amount);
      expect(state.world.accounts[to].balance).toBe(before + amount);
      expect(fetchSpy).not.toHaveBeenCalled();
    });

    it('loadScenario() y reset() conservan apuEnabled', () => {
      useDemoStore.getState().setApuEnabled(false);
      useDemoStore.getState().loadScenario('e2-suplantacion');
      expect(useDemoStore.getState().apuEnabled).toBe(false);
      useDemoStore.getState().reset();
      expect(useDemoStore.getState().apuEnabled).toBe(false);
      useDemoStore.getState().toggleApuEnabled();
      expect(useDemoStore.getState().apuEnabled).toBe(true);
    });

    it('retryWithApu() vuelve a $1.500, enciende APU y el mismo envío queda protegido', () => {
      vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new Error('sin red'))));
      useDemoStore.getState().loadScenario('e2-suplantacion');
      useDemoStore.getState().setApuEnabled(false);
      sendPreset('e2-suplantacion');
      expect(useDemoStore.getState().world.accounts['@rosa.lima'].balance).toBe(1050);

      useDemoStore.getState().retryWithApu();
      const after = useDemoStore.getState();
      expect(after.apuEnabled).toBe(true);
      expect(after.activeTransfer).toBeNull();
      expect(after.activeScenario).toBe('e2-suplantacion');
      expect(after.world.accounts['@rosa.lima'].balance).toBe(1500);

      sendPreset('e2-suplantacion');
      expect(useDemoStore.getState().pendingAssessment?.level).toBe('ROJO');
      expect(useDemoStore.getState().activeTransfer).toBeNull();
    });

    it('la remesa habitual (E1) termina igual con y sin APU', () => {
      vi.stubGlobal('fetch', vi.fn());
      useDemoStore.getState().loadScenario('e1-remesa');
      sendPreset('e1-remesa');
      const conApu = useDemoStore.getState().activeTransfer?.state;

      useDemoStore.getState().loadScenario('e1-remesa');
      useDemoStore.getState().setApuEnabled(false);
      sendPreset('e1-remesa');
      expect(useDemoStore.getState().activeTransfer?.state).toBe(conApu);
      expect(conApu).toBe('ACREDITADO');
    });
  });

  it('reset() conserva el estado del interruptor Telemetría del escenario', () => {
    useDemoStore.getState().loadScenario('e2-suplantacion');
    expect(useDemoStore.getState().usePresetTelemetry).toBe(true);

    useDemoStore.getState().togglePresetTelemetry();
    expect(useDemoStore.getState().usePresetTelemetry).toBe(false);
    useDemoStore.getState().startSend({
      from: '@rosa.lima',
      to: '@carlos.nuevo99',
      amount: 450,
      purpose: 'FAMILIA_AMIGO',
      telemetry: DEMO_PRESETS['e2-suplantacion'].telemetry,
    });
    useDemoStore.getState().reset();
    expect(useDemoStore.getState().usePresetTelemetry).toBe(false);

    useDemoStore.getState().loadScenario('e1-remesa');
    expect(useDemoStore.getState().usePresetTelemetry).toBe(false);
    useDemoStore.getState().togglePresetTelemetry();
    expect(useDemoStore.getState().usePresetTelemetry).toBe(true);
    useDemoStore.getState().reset();
    expect(useDemoStore.getState().usePresetTelemetry).toBe(true);
  });
});
