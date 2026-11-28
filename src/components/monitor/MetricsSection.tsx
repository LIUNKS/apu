import { BarChart3 } from 'lucide-react';
import type { MetricsSummary, RiskLevel } from '@/shared/contracts';
import { EmptyNote, MonitorSection, Mono } from './MonitorSection';
import { LEVEL_STYLE, METRICS, formatShare } from './monitorUtils';

const LEVELS: RiskLevel[] = ['VERDE', 'AMBAR', 'ROJO', 'CRITICO_ATO'];

/** Todas las cifras vienen de src/engine/metrics.json (scripts/simulate.ts). */
export function MetricsSection({ metrics = METRICS }: { metrics?: MetricsSummary | null }) {
  return (
    <MonitorSection
      id="apu-monitor-metrics"
      title="Métricas sintéticas"
      icon={BarChart3}
      aside={<span className="text-[10px] font-semibold tracking-wide text-[var(--engine-text-muted)]">DATOS SINTÉTICOS</span>}
    >
      {!metrics ? (
        <EmptyNote>
          Aún no hay métricas. Se generan con <Mono>npm run simulate</Mono>.
        </EmptyNote>
      ) : (
        <MetricsBody metrics={metrics} />
      )}
    </MonitorSection>
  );
}

function MetricsBody({ metrics }: { metrics: MetricsSummary }) {
  const total = metrics.total || 1;
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-3">
        <Tile label="Legítimos sin fricción" value={formatShare(metrics.legitWithoutFriction)} accent />
        <Tile label="Estafas interceptadas" value={formatShare(metrics.scamsIntercepted)} />
        <Tile label="Falsos positivos" value={String(metrics.falsePositives)} />
      </div>

      <div>
        <div className="flex h-3 overflow-hidden rounded-full" aria-hidden="true">
          {LEVELS.map((lvl) => (
            <div key={lvl} style={{ width: `${(metrics.byLevel[lvl] / total) * 100}%`, background: LEVEL_STYLE[lvl].solid }} />
          ))}
        </div>
        <ul className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
          {LEVELS.map((lvl) => {
            const Icon = LEVEL_STYLE[lvl].icon;
            return (
              <li key={lvl} className="flex items-center justify-between">
                <span className="flex items-center gap-1.5">
                  <Icon className="h-3 w-3" style={{ color: LEVEL_STYLE[lvl].solid }} aria-hidden="true" />
                  {LEVEL_STYLE[lvl].label}
                </span>
                <Mono>{metrics.byLevel[lvl]}</Mono>
              </li>
            );
          })}
        </ul>
      </div>

      <p className="text-[11px] text-[var(--engine-text-muted)]">
        {metrics.total} envíos simulados · semilla <Mono>{metrics.seed}</Mono> · <Mono>{metrics.policyVersion}</Mono>
      </p>
    </div>
  );
}

function Tile({ label, value, accent = false }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className="rounded-lg bg-[var(--engine-bg)] p-3">
      <p className="text-[11px] leading-tight text-[var(--engine-text-muted)]">{label}</p>
      <Mono className={`mt-1 block text-xl font-semibold ${accent ? 'text-[var(--engine-accent)]' : ''}`}>{value}</Mono>
    </div>
  );
}
