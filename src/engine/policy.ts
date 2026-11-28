import type {
  Account,
  CommunityReputation,
  LevelFloor,
  RiskLevel,
  SendRequest,
  TransferState,
} from '@/shared/contracts';

export const POLICY_VERSION = 'policy@1.0.0';

const LEVEL_RANK: Record<RiskLevel, number> = {
  VERDE: 0,
  AMBAR: 1,
  ROJO: 2,
  CRITICO_ATO: 3,
};

export interface PolicyDecision {
  level: RiskLevel;
  floors: LevelFloor[];
  initialState: TransferState;
}

function levelFromScore(score: number): RiskLevel {
  if (score < 30) return 'VERDE';
  if (score < 60) return 'AMBAR';
  return 'ROJO';
}

function resolveInitialState(
  level: RiskLevel,
  purpose: SendRequest['purpose'],
): TransferState {
  if (level === 'VERDE') return 'ACREDITADO';
  if (level === 'CRITICO_ATO') return 'ENFRIAMIENTO_ATO';
  if (level === 'ROJO' && purpose === 'FAMILIA_AMIGO') {
    return 'EN_RESGUARDO_LLAVE';
  }
  return 'EN_RESGUARDO_VENTANA';
}

/**
 * Política determinística de riesgo: aplica regla ATO, umbrales por score,
 * pisos mínimos y estado inicial del resguardo.
 */
export function evaluatePolicy(
  req: SendRequest,
  sender: Account,
  score: number,
  isRecipientNew: boolean,
  reputation: CommunityReputation,
): PolicyDecision {
  const floors: LevelFloor[] = [];
  let level: RiskLevel = levelFromScore(score);

  const isUnknownDevice = !sender.devices.includes(req.telemetry.deviceId);
  const isExcessiveShare = sender.balance > 0 && req.amount > 0.9 * sender.balance;

  if (isUnknownDevice || isExcessiveShare) {
    const reason =
      isUnknownDevice && isExcessiveShare
        ? 'Dispositivo no reconocido y monto > 90% del saldo'
        : isUnknownDevice
          ? 'Dispositivo no reconocido'
          : 'Monto superior al 90% del saldo disponible';
    floors.push({ level: 'CRITICO_ATO', reason });
    level = 'CRITICO_ATO';
  }

  if (req.purpose === 'PAGO_NUEVO_SERVICIO' && isRecipientNew) {
    const floor: LevelFloor = { level: 'AMBAR', reason: 'Pago a alguien nuevo' };
    floors.push(floor);
    if (LEVEL_RANK.AMBAR > LEVEL_RANK[level]) {
      level = 'AMBAR';
    }
  }

  if (reputation.effectiveWeight >= 1.0) {
    const floor: LevelFloor = {
      level: 'AMBAR',
      reason: 'Alerta comunitaria reciente',
    };
    floors.push(floor);
    if (LEVEL_RANK.AMBAR > LEVEL_RANK[level]) {
      level = 'AMBAR';
    }
  }

  if (reputation.strongReporters >= 2) {
    const floor: LevelFloor = {
      level: 'ROJO',
      reason: 'Múltiples reportes comunitarios confirmados',
    };
    floors.push(floor);
    if (LEVEL_RANK.ROJO > LEVEL_RANK[level]) {
      level = 'ROJO';
    }
  }

  return {
    level,
    floors,
    initialState: resolveInitialState(level, req.purpose),
  };
}
