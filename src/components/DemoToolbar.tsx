import { Activity, RotateCcw, Shield } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DEMO_SCENARIOS } from '@/engine/seed';
import { cn } from '@/lib/utils';
import { useDemoStore } from '@/store/useDemoStore';

export function DemoToolbar() {
  const activeScenario = useDemoStore((state) => state.activeScenario);
  const isMonitorOpen = useDemoStore((state) => state.isMonitorOpen);
  const loadScenario = useDemoStore((state) => state.loadScenario);
  const toggleMonitor = useDemoStore((state) => state.toggleMonitor);
  const reset = useDemoStore((state) => state.reset);

  return (
    <header className="sticky top-0 z-30 border-b border-[var(--engine-border)] bg-[var(--engine-bg)] text-[var(--engine-text)]">
      <div className="mx-auto flex min-h-14 max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-2">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--engine-border)] bg-[var(--engine-surface)] text-[var(--engine-accent)]">
            <Shield className="h-4 w-4" aria-hidden="true" />
          </span>
          <div className="leading-none">
            <span className="font-[family-name:var(--font-display)] text-sm font-bold tracking-tight">
              APU
            </span>
            <span className="ml-2 hidden font-[family-name:var(--font-mono)] text-xs text-[var(--engine-text-muted)] sm:inline">
              DEMO DUAL-SCREEN
            </span>
          </div>
        </div>

        <nav
          aria-label="Escenarios de demostración"
          className="flex flex-wrap items-center gap-1.5 rounded-xl border border-[var(--engine-border)] bg-[var(--engine-surface)] p-1"
        >
          {DEMO_SCENARIOS.map((scenario) => {
            const isActive = scenario.id === activeScenario;
            return (
              <button
                key={scenario.id}
                type="button"
                onClick={() => loadScenario(scenario.id)}
                aria-pressed={isActive}
                className={cn(
                  'cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--engine-accent)]',
                  isActive
                    ? 'bg-[var(--brand-primary)] text-white'
                    : 'text-[var(--engine-text-muted)] hover:bg-white/5 hover:text-[var(--engine-text)]',
                )}
              >
                {scenario.shortLabel}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={reset}
            className="border border-[var(--engine-border)] text-[var(--engine-text-muted)] hover:bg-[var(--engine-surface)] hover:text-[var(--engine-text)]"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Reset</span>
          </Button>

          <Button
            type="button"
            size="sm"
            onClick={toggleMonitor}
            aria-expanded={isMonitorOpen}
            aria-controls="apu-engine-drawer"
            className={cn(
              'border',
              isMonitorOpen
                ? 'border-[var(--engine-accent)] bg-[var(--engine-accent)] text-[#0E1211] hover:opacity-90'
                : 'border-[var(--engine-border)] bg-[var(--engine-surface)] text-[var(--engine-text)] hover:border-[var(--engine-accent)]',
            )}
          >
            <Activity className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Vista Motor APU</span>
          </Button>
        </div>
      </div>
    </header>
  );
}
