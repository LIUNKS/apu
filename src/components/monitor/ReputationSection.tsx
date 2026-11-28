import { BellRing, MessageSquareWarning, Users } from 'lucide-react';
import type { Belotag, World } from '@/shared/contracts';
import { EmptyNote, MonitorSection, Mono } from './MonitorSection';
import { buildReputationView, formatWeight, reporterLabel, timeAgo } from './monitorUtils';

const PRIORITY_STYLE = {
  ALTA: { bg: 'var(--risk-red-solid)', fg: '#ffffff' },
  NORMAL: { bg: 'var(--risk-amber-solid)', fg: '#141817' },
  BAJA: { bg: 'var(--engine-border)', fg: 'var(--engine-text)' },
} as const;

interface ReputationSectionProps {
  target: Belotag | null;
  world: World;
  now: Date;
}

export function ReputationSection({ target, world, now }: ReputationSectionProps) {
  return (
    <MonitorSection
      id="apu-monitor-reputation"
      title="Reputación comunitaria"
      icon={Users}
      aside={target && <Mono className="text-[11px] text-[var(--engine-text-muted)]">{target}</Mono>}
    >
      {!target ? (
        <EmptyNote>Elige un destinatario para ver su reputación.</EmptyNote>
      ) : (
        <ReputationBody target={target} world={world} now={now} />
      )}
    </MonitorSection>
  );
}

function ReputationBody({ target, world, now }: { target: Belotag; world: World; now: Date }) {
  const view = buildReputationView(target, world, now);
  const alerts = world.alerts.filter((a) => a.target === target);
  const appeals = world.appeals.filter((a) => a.target === target);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <Stat label="Peso efectivo" value={formatWeight(view.effectiveWeight)} />
        <Stat label="Reporteros fuertes" value={String(view.strongReporters)} />
      </div>

      <p className="text-xs text-[var(--engine-text-muted)]">
        Lo que ve el usuario:{' '}
        <span className="text-[var(--engine-text)]">{view.publicHint ?? 'sin aviso público'}</span>
      </p>

      <div>
        <p className="mb-1.5 text-[11px] font-medium uppercase tracking-wide text-[var(--engine-text-muted)]">
          Reportes
        </p>
        {view.reports.length === 0 ? (
          <EmptyNote>Sin reportes ni bloqueos.</EmptyNote>
        ) : (
          <table className="w-full text-xs">
            <thead className="text-left text-[var(--engine-text-muted)]">
              <tr>
                <th className="pb-1 font-medium">Quién</th>
                <th className="pb-1 font-medium">Tipo</th>
                <th className="pb-1 text-right font-medium">Peso</th>
                <th className="pb-1 text-right font-medium">Cuándo</th>
              </tr>
            </thead>
            <tbody>
              {view.reports.map((r) => (
                <tr key={r.id} className="border-t border-[var(--engine-border)]">
                  <td className="py-1.5">
                    <Mono className={r.reporter === 'apu-graph' ? 'text-[var(--engine-accent)]' : ''}>
                      {reporterLabel(r.reporter, world)}
                    </Mono>
                  </td>
                  <td className="py-1.5">{r.kind === 'BLOQUEO' ? 'Bloqueo' : 'Reporte de estafa'}</td>
                  <td className="py-1.5 text-right">
                    <Mono>{formatWeight(r.weight)}</Mono>
                    {Math.abs(r.effective - r.weight) > 0.005 && (
                      <Mono className="ml-1 text-[var(--engine-text-muted)]">→ {formatWeight(r.effective)}</Mono>
                    )}
                  </td>
                  <td className="py-1.5 text-right text-[var(--engine-text-muted)]">{timeAgo(r.createdAt, now)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div>
        <p className="mb-1.5 flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wide text-[var(--engine-text-muted)]">
          <BellRing className="h-3 w-3" aria-hidden="true" /> Alertas internas a Belo
        </p>
        {alerts.length === 0 ? (
          <EmptyNote>Sin alertas.</EmptyNote>
        ) : (
          <ul className="space-y-1.5">
            {alerts.map((a) => (
              <li key={a.id} className="flex items-center gap-2 text-xs">
                <span
                  className="rounded px-1.5 py-0.5 text-[10px] font-bold"
                  style={{ background: PRIORITY_STYLE[a.priority].bg, color: PRIORITY_STYLE[a.priority].fg }}
                >
                  {a.priority}
                </span>
                <span className="flex-1">{a.reason}</span>
                <span className="text-[var(--engine-text-muted)]">{timeAgo(a.createdAt, now)}</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div>
        <p className="mb-1.5 flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wide text-[var(--engine-text-muted)]">
          <MessageSquareWarning className="h-3 w-3" aria-hidden="true" /> Apelaciones «Esto es un error»
        </p>
        {appeals.length === 0 ? (
          <EmptyNote>Sin apelaciones.</EmptyNote>
        ) : (
          <ul className="space-y-1.5" aria-live="polite">
            {appeals.map((a) => (
              <li key={a.id} className="flex items-center gap-2 text-xs">
                <span className="rounded border border-[var(--engine-accent)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--engine-accent)]">
                  {a.status}
                </span>
                <span className="flex-1">{a.reason ?? 'Sin motivo escrito'}</span>
                <span className="text-[var(--engine-text-muted)]">{timeAgo(a.createdAt, now)}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-[var(--engine-bg)] p-3">
      <p className="text-[11px] text-[var(--engine-text-muted)]">{label}</p>
      <Mono className="mt-0.5 block text-xl font-semibold">{value}</Mono>
    </div>
  );
}
