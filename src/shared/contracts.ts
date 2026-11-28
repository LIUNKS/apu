export type DemoScenarioId = 'verde' | 'ambar' | 'rojo' | 'critico_ato';

export type RiskLevel = 'VERDE' | 'AMBAR' | 'ROJO' | 'CRITICO_ATO';

export interface ScenarioMetadata {
  id: DemoScenarioId;
  label: string;
  shortLabel: string;
  riskLevel: RiskLevel;
  description: string;
}

export interface TransferIntent {
  id: string;
  senderTag: string;
  receiverTag: string;
  amount: number;
  currency: string;
  deviceId: string;
  timestamp: string;
}

export interface RiskFactor {
  code: string;
  label: string;
  weight: number;
}

export interface RiskAssessment {
  level: RiskLevel;
  score: number;
  factors: RiskFactor[];
  evaluatedAt: string;
}

export interface LedgerEntry {
  id: string;
  intent: TransferIntent;
  assessment: RiskAssessment;
  status: 'pending' | 'released' | 'held' | 'recovered' | 'blocked';
}

export interface GraphNodeData {
  id: string;
  kind: 'account' | 'device';
  label: string;
  riskState?: 'healthy' | 'reported' | 'contagion';
}

export interface GraphEdgeData {
  id: string;
  source: string;
  target: string;
  relation: 'uses_device' | 'transfer' | 'contagion';
}

export interface TelemetrySnapshot {
  hesitationMs: number;
  pasteDetected: boolean;
  sessionEvents: number;
}

export interface AiGuardRequest {
  scenarioId: DemoScenarioId;
  intent: TransferIntent;
  telemetry?: TelemetrySnapshot;
}

export interface AiGuardResponse {
  status: 'ok' | 'error';
  implemented: boolean;
  service: string;
  message: string;
}
