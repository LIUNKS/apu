// Spec 12 · Aprobación desde el celular habitual.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { approveFromUsualDevice, assess, cancelAndFreeze, createTransfer } from '@/engine';
import { createSeedWorld, DEFAULT_DEMO_NOW, DEMO_PRESETS } from '@/engine/seed';
import type { SendRequest } from '@/shared/contracts';
import { useDemoStore } from '@/store/useDemoStore';

const MIN = 60_000;

function request(presetId: 'e4-ato' | 'e4b-celular-nuevo', id: string): SendRequest {
  const p = DEMO_PRESETS[presetId];
  return {
    id,
    from: p.from,
    to: p.to,
    amount: p.amount,
    purpose: p.purpose,
    telemetry: p.telemetry,
    createdAt: DEFAULT_DEMO_NOW.toISOString(),
  };
}

function heldTransfer(presetId: 'e4-ato' | 'e4b-celular-nuevo') {
  const world = createSeedWorld(DEFAULT_DEMO_NOW);
  const req = request(presetId, `tx-${presetId}`);
  const assessment = assess(req, world, DEFAULT_DEMO_NOW);
  const created = createTransfer(req, assessment, {}, DEFAULT_DEMO_NOW);
  return { world, assessment, transfer: created.transfer, rosa: world.accounts['@rosa.lima'] };
}

describe('approveFromUsualDevice (motor)', () => {
  it('E4b: el celular nuevo de Rosa cae en CRITICO_ATO y queda retenido', () => {
    const { assessment, transfer } = heldTransfer('e4b-celular-nuevo');
    expect(assessment.level).toBe('CRITICO_ATO');
    expect(transfer.state).toBe('ENFRIAMIENTO_ATO');
  });

  it('desde el celular habitual acredita al instante, con delta al receptor y el celular nuevo para registrar', () => {
    const { transfer, rosa } = heldTransfer('e4b-celular-nuevo');
    const result = approveFromUsualDevice(transfer, rosa, 'dev-rosa-phone', new Date(DEFAULT_DEMO_NOW.getTime() + MIN));

    expect(result.transfer.state).toBe('ACREDITADO');
    expect(result.deltas).toEqual([{ aputag: '@carlos.madrid', delta: 120 }]);
    expect(result.registerDevice).toBe('dev-rosa-nuevo');
    expect(result.transfer.history.at(-1)).toMatchObject({
      from: 'ENFRIAMIENTO_ATO',
      to: 'ACREDITADO',
      by: 'sender',
    });
  });

  it.each(['dev-rosa-nuevo', 'dev-unknown-77'])('desde otro celular (%s) lanza error y no cambia nada', (deviceId) => {
    const { transfer, rosa } = heldTransfer('e4-ato');
    expect(() => approveFromUsualDevice(transfer, rosa, deviceId, DEFAULT_DEMO_NOW)).toThrow(
      'Solo el celular habitual puede aprobar',
    );
    expect(transfer.state).toBe('ENFRIAMIENTO_ATO');
  });

  it('el Círculo de Confianza solo puede cancelar: no existe vía para que apruebe', () => {
    const { transfer, rosa } = heldTransfer('e4-ato');
    const carlosPhone = 'dev-carlos-phone';
    expect(() => approveFromUsualDevice(transfer, rosa, carlosPhone, DEFAULT_DEMO_NOW)).toThrow();
    const cancelled = cancelAndFreeze(transfer, '@carlos.madrid', rosa, DEFAULT_DEMO_NOW);
    expect(cancelled.transfer.state).toBe('CANCELADO_CONGELADO');
  });

  it('vencido el enfriamiento, aprobar no acredita: pasa a NO_COMPLETADO', () => {
    const { transfer, rosa } = heldTransfer('e4b-celular-nuevo');
    const late = new Date(DEFAULT_DEMO_NOW.getTime() + 31 * MIN);
    const result = approveFromUsualDevice(transfer, rosa, 'dev-rosa-phone', late);
    expect(result.transfer.state).toBe('NO_COMPLETADO');
    expect(result.deltas).toEqual([{ aputag: '@rosa.lima', delta: 120 }]);
  });

  it('fuera de ENFRIAMIENTO_ATO lanza error', () => {
    const { transfer, rosa } = heldTransfer('e4b-celular-nuevo');
    const approved = approveFromUsualDevice(transfer, rosa, 'dev-rosa-phone', DEFAULT_DEMO_NOW).transfer;
    expect(() => approveFromUsualDevice(approved, rosa, 'dev-rosa-phone', DEFAULT_DEMO_NOW)).toThrow();
  });
});

describe('approveFromUsualDevice (store)', () => {
  const send = (id: 'e4-ato' | 'e4b-celular-nuevo') => {
    const p = DEMO_PRESETS[id];
    useDemoStore.getState().startSend({ from: p.from, to: p.to, amount: p.amount, purpose: p.purpose, telemetry: p.telemetry });
  };

  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new Error('sin red'))));
    useDemoStore.getState().loadScenario('e4b-celular-nuevo');
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('E4b: Rosa aprueba, Carlos recibe y el celular nuevo queda vinculado', () => {
    send('e4b-celular-nuevo');
    expect(useDemoStore.getState().activeTransfer?.state).toBe('ENFRIAMIENTO_ATO');

    useDemoStore.getState().approveFromUsualDevice();
    const { activeTransfer, world } = useDemoStore.getState();
    expect(activeTransfer?.state).toBe('ACREDITADO');
    expect(world.accounts['@rosa.lima'].balance).toBe(1380);
    expect(world.accounts['@carlos.madrid'].balance).toBe(420);
    expect(world.accounts['@rosa.lima'].devices).toContain('dev-rosa-nuevo');
    expect(world.graph.edges).toContainEqual({ from: '@rosa.lima', to: 'dev-rosa-nuevo' });
  });

  it('tras aprobar, el siguiente envío desde el mismo celular nuevo ya no se retiene', () => {
    send('e4b-celular-nuevo');
    useDemoStore.getState().approveFromUsualDevice();
    send('e4b-celular-nuevo');
    const second = useDemoStore.getState().activeTransfer;
    expect(second?.assessment.level).not.toBe('CRITICO_ATO');
    expect(second?.state).toBe('ACREDITADO');
  });

  it('reset() desvincula el celular nuevo (vuelve al seed)', () => {
    send('e4b-celular-nuevo');
    useDemoStore.getState().approveFromUsualDevice();
    useDemoStore.getState().reset();
    expect(useDemoStore.getState().world.accounts['@rosa.lima'].devices).toEqual(['dev-rosa-phone']);
  });
});
