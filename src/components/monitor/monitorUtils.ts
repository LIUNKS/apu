import {
  Clock,
  KeyRound,
  OctagonAlert,
  ShieldCheck,
  type LucideIcon,
} from 'lucide-react';
import { computeDecayedContribution, getCommunityReputation } from '@/engine/reputation';
import type {
  Belotag,
  CommunityReport,
  CommunityReputation,
  ISODate,
  MetricsSummary,
  ReportActor,
  RiskLevel,
  TransferState,
  World,
} from '@/shared/contracts';

// ---------- Niveles: nunca solo color (color + ícono + texto) ----------

export interface LevelStyle {
  label: string;
  icon: LucideIcon;
  solid: string;   // relleno del badge
  onSolid: string; // texto sobre el relleno (contraste AA)
}

export const LEVEL_STYLE: Record<RiskLevel, LevelStyle> = {
  VERDE: { label: 'Verde', icon: ShieldCheck, solid: 'var(--risk-green-solid)', onSolid: '#ffffff' },
  AMBAR: { label: 'Ámbar', icon: Clock, solid: 'var(--risk-amber-solid)', onSolid: '#141817' },
  ROJO: { label: 'Rojo', icon: KeyRound, solid: 'var(--risk-red-solid)', onSolid: '#ffffff' },
  CRITICO_ATO: { label: 'Crítico · robo de cuenta', icon: OctagonAlert, solid: 'var(--risk-critical-solid)', onSolid: '#ffffff' },
};

export const STATE_LABEL: Record<TransferState, string> = {
  ACREDITADO: 'Acreditado',
  EN_RESGUARDO_VENTANA: 'Resguardo · ventana 10 min',
  EN_RESGUARDO_LLAVE: 'Resguardo · Pregunta Llave',
  PENDIENTE_CONFIRMACION_REMITENTE: 'Esperando confirmación de quien envía',
  ENFRIAMIENTO_ATO: 'Enfriamiento 30 min',
  NO_COMPLETADO: 'No completado · la plata nunca salió',
  CANCELADO_CONGELADO: 'Cancelado y congelado',
};

export const ACTOR_LABEL: Record<string, string> = {
  engine: 'Motor',
  sender: 'Remitente',
  receiver: 'Destinatario',
  'trust-circle': 'Círculo de Confianza',
  clock: 'Reloj',
};

// ---------- Formatos ----------

/** «hace 3 min» relativo al reloj de la demo (nunca al reloj del sistema). */
export function timeAgo(at: ISODate, now: Date): string {
  const diff = Math.max(0, now.getTime() - Date.parse(at));
  const min = Math.floor(diff / 60_000);
  if (min < 1) return 'hace segundos';
  if (min < 60) return `hace ${min} min`;
  const h = Math.floor(min / 60);
  if (h < 48) return `hace ${h} h`;
  return `hace ${Math.floor(h / 24)} d`;
}

export function formatMoney(value: number): string {
  const sign = value < 0 ? '−' : '+';
  return `${sign}$${Math.abs(value).toLocaleString('es-PE', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
}

export function formatWeight(value: number): string {
  return value.toLocaleString('es-PE', { minimumFractionDigits: 1, maximumFractionDigits: 2 });
}

/** Fracción 0–1 → «91%». Si ya viene como porcentaje (> 1) lo deja tal cual. */
export function formatShare(value: number): string {
  const pct = value <= 1 ? value * 100 : value;
  return `${Math.round(pct)}%`;
}

/** Reportero enmascarado o «APU · contagio» si viene del grafo. */
export function reporterLabel(reporter: ReportActor, world: World): string {
  if (reporter === 'apu-graph') return 'APU · contagio';
  return world.accounts[reporter]?.maskedName ?? '••••';
}

// ---------- Reputación (vista interna de Belo) ----------

export interface ReputationView extends CommunityReputation {
  reports: (CommunityReport & { effective: number })[];
}

/** Usa las mismas funciones del motor: el panel y el motor nunca calculan distinto. */
export function buildReputationView(target: Belotag, world: World, now: Date): ReputationView {
  const reports = world.reports
    .filter((r) => r.target === target)
    .map((r) => ({ ...r, effective: computeDecayedContribution(r, now) }))
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  return { ...getCommunityReputation(target, world, now), reports };
}

// ---------- Métricas sintéticas ----------

/**
 * Lee src/engine/metrics.json (lo genera `npm run simulate`, de Gonzalo).
 * Se usa import.meta.glob para que el build no falle mientras el archivo no exista.
 */
const metricsModules = import.meta.glob<MetricsSummary>('/src/engine/metrics.json', {
  eager: true,
  import: 'default',
});

export const METRICS: MetricsSummary | null = Object.values(metricsModules)[0] ?? null;
