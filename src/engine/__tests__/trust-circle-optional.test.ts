// Spec 13 · Círculo de Confianza opcional.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createSeedWorld, DEFAULT_DEMO_NOW, DEMO_PRESETS } from '@/engine/seed';
import { useDemoStore } from '@/store/useDemoStore';

const sendE4 = () => {
  const p = DEMO_PRESETS['e4-ato'];
  useDemoStore.getState().startSend({ from: p.from, to: p.to, amount: p.amount, purpose: p.purpose, telemetry: p.telemetry });
};
const rosa = () => useDemoStore.getState().world.accounts['@rosa.lima'];

describe('Círculo de Confianza opcional (spec 13)', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new Error('sin red'))));
    useDemoStore.getState().setTrustCircleEnabled(true);
    useDemoStore.getState().loadScenario('e4-ato');
  });

  afterEach(() => {
    useDemoStore.getState().setTrustCircleEnabled(true);
    vi.unstubAllGlobals();
  });

  it('por defecto está activado, con Carlos como en el seed', () => {
    expect(useDemoStore.getState().trustCircleEnabled).toBe(true);
    expect(rosa().trustCircle).toEqual(['@carlos.madrid']);
    expect(useDemoStore.getState().world).toEqual(createSeedWorld(DEFAULT_DEMO_NOW));
  });

  it('desactivado deja el círculo vacío y lo conserva tras reset() y loadScenario()', () => {
    useDemoStore.getState().setTrustCircleEnabled(false);
    expect(rosa().trustCircle).toEqual([]);
    useDemoStore.getState().reset();
    expect(rosa().trustCircle).toEqual([]);
    useDemoStore.getState().loadScenario('e1-remesa');
    expect(rosa().trustCircle).toEqual([]);
    expect(useDemoStore.getState().trustCircleEnabled).toBe(false);
  });

  it('desactivado, Carlos ya no puede congelar; Rosa desde su celular habitual sí', () => {
    useDemoStore.getState().setTrustCircleEnabled(false);
    sendE4();
    expect(useDemoStore.getState().activeTransfer?.state).toBe('ENFRIAMIENTO_ATO');

    expect(() => useDemoStore.getState().cancelAndFreeze('@carlos.madrid')).toThrow();
    expect(useDemoStore.getState().activeTransfer?.state).toBe('ENFRIAMIENTO_ATO');

    useDemoStore.getState().cancelAndFreeze('@rosa.lima', 'dev-rosa-phone');
    expect(useDemoStore.getState().activeTransfer?.state).toBe('CANCELADO_CONGELADO');
    expect(rosa().balance).toBe(1500);
  });

  it('activado, Carlos puede congelar como siempre', () => {
    sendE4();
    useDemoStore.getState().cancelAndFreeze('@carlos.madrid');
    expect(useDemoStore.getState().activeTransfer?.state).toBe('CANCELADO_CONGELADO');
  });

  it('el círculo no cambia el nivel de riesgo: E4 sigue en CRITICO_ATO con o sin círculo', () => {
    useDemoStore.getState().setTrustCircleEnabled(false);
    sendE4();
    expect(useDemoStore.getState().activeTransfer?.assessment.level).toBe('CRITICO_ATO');
  });
});
