import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';

interface MonitorSectionProps {
  id: string;
  title: string;
  icon: LucideIcon;
  aside?: ReactNode;
  children: ReactNode;
}

/** Tarjeta bento de la consola oscura con título accesible. */
export function MonitorSection({ id, title, icon: Icon, aside, children }: MonitorSectionProps) {
  const headingId = `${id}-title`;
  return (
    <section
      aria-labelledby={headingId}
      className="rounded-xl border border-[var(--engine-border)] bg-[var(--engine-surface)]"
    >
      <div className="flex items-center justify-between gap-2 border-b border-[var(--engine-border)] px-4 py-2.5">
        <h3
          id={headingId}
          className="flex items-center gap-2 font-[family-name:var(--font-display)] text-sm font-semibold"
        >
          <Icon className="h-4 w-4 text-[var(--engine-accent)]" aria-hidden="true" />
          {title}
        </h3>
        {aside}
      </div>
      <div className="p-4">{children}</div>
    </section>
  );
}

export function EmptyNote({ children }: { children: ReactNode }) {
  return <p className="text-xs text-[var(--engine-text-muted)]">{children}</p>;
}

export function Mono({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <span className={`font-[family-name:var(--font-mono)] tabular-nums ${className}`}>{children}</span>
  );
}
