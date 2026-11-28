import { beforeEach, describe, expect, it } from 'vitest';
import { createSeedWorld, DEFAULT_DEMO_NOW, DEMO_PRESETS } from '@/engine/seed';
import { useDemoStore } from '@/store/useDemoStore';

describe('useDemoStore', () => {
  beforeEach(() => {
    useDemoStore.getState().loadScenario('e1-remesa');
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
});
