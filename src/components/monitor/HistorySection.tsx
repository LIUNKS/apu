import { History, UserCheck } from 'lucide-react';
import type { Transfer } from '@/shared/contracts';
import { EmptyNote, MonitorSection, Mono } from './MonitorSection';
import { ACTOR_LABEL, STATE_LABEL, formatMoney, timeAgo } from './monitorUtils';

/** Transiciones disparadas por personas: prueban el control humano. */
const HUMAN_ACTORS = new Set(['sender', 'trust-circle']);

export function HistorySection({ transfer, now }: { transfer: Transfer | null; now: Date }) {
  return (
    <MonitorSection id="apu-monitor-history" title="Historial del envío" icon={History}>
      {!transfer || transfer.history.length === 0 ? (
        <EmptyNote>Todavía no hay transiciones.</EmptyNote>
      ) : (
        <ol className="space-y-2">
          {transfer.history.map((h, i) => {
            const human = HUMAN_ACTORS.has(h.by);
            return (
              <li
                key={`${h.at}-${i}`}
                className="rounded-lg border px-3 py-2 text-xs"
                style={{
                  borderColor: human ? 'var(--engine-accent)' : 'var(--engine-border)',
                  background: human ? 'rgba(45, 212, 191, 0.07)' : 'transparent',
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span>
                    <span className="text-[var(--engine-text-muted)]">{h.from ? STATE_LABEL[h.from] : 'Nuevo'}</span>
                    {' → '}
                    <strong>{STATE_LABEL[h.to]}</strong>
                  </span>
                  <span className="shrink-0 text-[var(--engine-text-muted)]">{timeAgo(h.at, now)}</span>
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[var(--engine-text-muted)]">
                  <span className={human ? 'flex items-center gap-1 font-semibold text-[var(--engine-accent)]' : ''}>
                    {human && <UserCheck className="h-3 w-3" aria-hidden="true" />}
                    {ACTOR_LABEL[h.by] ?? h.by}
                    {human && ' · control humano'}
                  </span>
                  {h.deltas.map((d) => (
                    <Mono key={d.belotag} className={d.delta < 0 ? 'text-[#fca5a5]' : 'text-[#86efac]'}>
                      {d.belotag} {formatMoney(d.delta)}
                    </Mono>
                  ))}
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </MonitorSection>
  );
}
