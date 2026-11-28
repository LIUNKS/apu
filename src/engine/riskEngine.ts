import type { RiskAssessment, TransferIntent } from '@/shared/contracts';

export function evaluateTransferRisk(_intent: TransferIntent): RiskAssessment {
  return {
    level: 'VERDE',
    score: 0,
    factors: [],
    evaluatedAt: new Date(0).toISOString(),
  };
}
