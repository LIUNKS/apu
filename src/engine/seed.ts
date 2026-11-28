import type { ScenarioMetadata, TelemetrySnapshot } from '@/shared/contracts';

export const DEMO_SCENARIOS: readonly ScenarioMetadata[] = [
  {
    id: 'verde',
    label: 'Escenario 1 · Verde',
    shortLabel: 'Verde',
    riskLevel: 'VERDE',
    description: 'Envío habitual a contacto frecuente sin fricción.',
  },
  {
    id: 'ambar',
    label: 'Escenario 2 · Ámbar',
    shortLabel: 'Ámbar',
    riskLevel: 'AMBAR',
    description: 'Retención preventiva con verificación ligera.',
  },
  {
    id: 'rojo',
    label: 'Escenario 3 · Rojo',
    shortLabel: 'Rojo',
    riskLevel: 'ROJO',
    description: 'Riesgo alto con Pregunta Llave y resguardo activo.',
  },
  {
    id: 'critico_ato',
    label: 'Escenario 4 · Crítico ATO',
    shortLabel: 'Crítico ATO',
    riskLevel: 'CRITICO_ATO',
    description: 'Anomalía de dispositivo / toma de cuenta bloqueada.',
  },
] as const;

export function createSeedSnapshot(): TelemetrySnapshot {
  return {
    hesitationMs: 0,
    pasteDetected: false,
    sessionEvents: 0,
  };
}
