import { useEffect, useState } from 'react';
import { Activity, FastForward, RotateCcw, Shield } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { DEMO_SCENARIOS } from '@/engine/seed';
import { cn } from '@/lib/utils';
import type { TransferState } from '@/shared/contracts';
import { useDemoStore } from '@/store/useDemoStore';

/** Estados con un vencimiento que «Simular vencimiento» puede adelantar. */
const EXPIRABLE: ReadonlySet<TransferState> = new Set([
  'EN_RESGUARDO_VENTANA',
  'EN_RESGUARDO_LLAVE',
  'PENDIENTE_CONFIRMACION_REMITENTE',
  'ENFRIAMIENTO_ATO',
]);

/** La barra se ve por defecto; solo `?demo=0` la oculta (para grabar tomas limpias). */
function isToolbarHidden(): boolean {
  if (typeof window === 'undefined') return false;
  return new URLSearchParams(window.location.search).get('demo') === '0';
}

/** No robar teclas mientras alguien escribe en un campo. */
function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
}

export function DemoToolbar() {
  const [hidden] = useState(isToolbarHidden);
  const activeScenario = useDemoStore((s) => s.activeScenario);
  const isMonitorOpen = useDemoStore((s) => s.isMonitorOpen);
  const usePresetTelemetry = useDemoStore((s) => s.usePresetTelemetry);
  const activeTransfer = useDemoStore((s) => s.activeTransfer);
  const loadScenario = useDemoStore((s) => s.loadScenario);
  const toggleMonitor = useDemoStore((s) => s.toggleMonitor);
  const togglePresetTelemetry = useDemoStore((s) => s.togglePresetTelemetry);
  const simulateNextExpiry = useDemoStore((s) => s.simulateNextExpiry);
  const reset = useDemoStore((s) => s.reset);

  const canExpire = !!activeTransfer && EXPIRABLE.has(activeTransfer.state);

  // Atajos: 1–5 cargan E1, E2, E3a, E3b, E4 · R reinicia.
  useEffect(() => {
    if (hidden) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey || isTypingTarget(event.target)) return;
      const index = Number(event.key) - 1;
      if (Number.isInteger(index) && index >= 0 && index < DEMO_SCENARIOS.length) {
        event.preventDefault();
        loadScenario(DEMO_SCENARIOS[index].id);
      } else if (event.key === 'r' || event.key === 'R') {
        event.preventDefault();
        reset();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [hidden, loadScenario, reset]);

  if (hidden) return null;

  return (
    <header className="sticky top-0 z-30 border-b border-[var(--engine-border)] bg-[var(--engine-bg)] text-[var(--engine-text)]">
      <div className="mx-auto flex min-h-14 max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-2">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--engine-border)] bg-[var(--engine-surface)] text-[var(--engine-accent)]">
            <Shield className="h-4 w-4" aria-hidden="true" />
          </span>
          <div className="leading-none">
            <span className="font-[family-name:var(--font-display)] text-sm font-bold tracking-tight">APU</span>
            <span className="ml-2 hidden font-[family-name:var(--font-mono)] text-xs text-[var(--engine-text-muted)] sm:inline">
              DEMO
            </span>
          </div>
        </div>

        <nav
          aria-label="Escenarios de demostración"
          className="flex flex-wrap items-center gap-1.5 rounded-xl border border-[var(--engine-border)] bg-[var(--engine-surface)] p-1"
        >
          {DEMO_SCENARIOS.map((scenario, i) => {
            const isActive = scenario.id === activeScenario;
            return (
              <button
                key={scenario.id}
                type="button"
                onClick={() => loadScenario(scenario.id)}
                aria-pressed={isActive}
                aria-keyshortcuts={String(i + 1)}
                title={`${scenario.label} (tecla ${i + 1})`}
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

        <div className="flex flex-wrap items-center gap-2">
          <label
            className="flex cursor-pointer items-center gap-2 rounded-lg border border-[var(--engine-border)] px-2.5 py-1 text-xs text-[var(--engine-text-muted)]"
            title="Usa la telemetría precargada del escenario en vez de la medida en vivo"
          >
            <span>Telemetría del escenario</span>
            <Switch
              checked={usePresetTelemetry}
              onCheckedChange={() => togglePresetTelemetry()}
              aria-label="Usar telemetría del escenario"
              className="h-5 w-9 [&>span]:h-3.5 [&>span]:w-3.5 [&>span[data-state=checked]]:translate-x-4"
            />
          </label>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={simulateNextExpiry}
            disabled={!canExpire}
            className="border border-[var(--engine-border)] text-[var(--engine-text-muted)] hover:bg-[var(--engine-surface)] hover:text-[var(--engine-text)]"
          >
            <FastForward className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Simular vencimiento</span>
          </Button>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={reset}
            aria-keyshortcuts="R"
            title="Reiniciar escenario (tecla R)"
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
