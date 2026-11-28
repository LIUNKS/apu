import { useEffect } from 'react';
import { Background, ReactFlow } from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { Activity, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useDemoStore } from '@/store/useDemoStore';

export function EngineMonitorDrawer() {
  const isMonitorOpen = useDemoStore((state) => state.isMonitorOpen);
  const activeScenario = useDemoStore((state) => state.activeScenario);
  const setMonitorOpen = useDemoStore((state) => state.setMonitorOpen);

  useEffect(() => {
    if (!isMonitorOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMonitorOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isMonitorOpen, setMonitorOpen]);

  if (!isMonitorOpen) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-40 flex justify-end">
      <div
        className="fixed inset-0 bg-black/45"
        aria-hidden="true"
        onClick={() => setMonitorOpen(false)}
      />

      <aside
        id="apu-engine-drawer"
        role="dialog"
        aria-modal="true"
        aria-label="Vista Motor APU"
        className="relative z-50 flex h-full w-full flex-col border-l border-[var(--engine-border)] bg-[var(--engine-bg)] text-[var(--engine-text)] shadow-[var(--shadow-drawer)] sm:w-[480px] lg:w-[540px]"
      >
        <div className="flex items-center justify-between border-b border-[var(--engine-border)] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <Activity
              className="h-4 w-4 text-[var(--engine-accent)]"
              aria-hidden="true"
            />
            <h2 className="font-[family-name:var(--font-display)] text-base font-bold">
              Vista Motor APU
            </h2>
            <span className="rounded-full border border-[var(--engine-border)] bg-[var(--engine-surface)] px-2.5 py-0.5 font-[family-name:var(--font-mono)] text-[11px] text-[var(--engine-text-muted)]">
              DATOS SINTÉTICOS
            </span>
          </div>

          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => setMonitorOpen(false)}
            aria-label="Cerrar Vista Motor APU"
            className="text-[var(--engine-text-muted)] hover:bg-[var(--engine-surface)] hover:text-[var(--engine-text)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-xl border border-[var(--engine-border)] bg-[var(--engine-surface)] p-3">
              <p className="text-xs text-[var(--engine-text-muted)]">
                Sin fricción
              </p>
              <p className="tabular-nums mt-1 font-[family-name:var(--font-mono)] text-xl font-semibold text-[var(--engine-accent)]">
                —
              </p>
            </div>
            <div className="rounded-xl border border-[var(--engine-border)] bg-[var(--engine-surface)] p-3">
              <p className="text-xs text-[var(--engine-text-muted)]">
                Verificación
              </p>
              <p className="tabular-nums mt-1 font-[family-name:var(--font-mono)] text-xl font-semibold">
                —
              </p>
            </div>
            <div className="rounded-xl border border-[var(--engine-border)] bg-[var(--engine-surface)] p-3">
              <p className="text-xs text-[var(--engine-text-muted)]">
                Detenidas
              </p>
              <p className="tabular-nums mt-1 font-[family-name:var(--font-mono)] text-xl font-semibold">
                —
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-[var(--engine-border)] bg-[var(--engine-surface)] p-4">
            <p className="text-xs font-medium text-[var(--engine-text-muted)]">
              Escenario seleccionado:{' '}
              <span className="font-[family-name:var(--font-mono)] text-[var(--engine-text)]">
                {activeScenario}
              </span>
            </p>
            <p className="mt-1 text-xs text-[var(--engine-text-muted)]">
              Placeholder del motor antifraude y grafo forense por{' '}
              <span className="font-[family-name:var(--font-mono)]">
                device_id
              </span>
              .
            </p>
          </div>

          <div className="overflow-hidden rounded-xl border border-[var(--engine-border)] bg-[#0B0E0D]">
            <div className="border-b border-[var(--engine-border)] px-3 py-2 font-[family-name:var(--font-mono)] text-xs text-[var(--engine-text-muted)]">
              Lienzo React Flow (placeholder)
            </div>
            <div className="h-72 w-full">
              <ReactFlow nodes={[]} edges={[]} fitView colorMode="dark">
                <Background color="#25302E" gap={18} />
              </ReactFlow>
            </div>
          </div>
        </div>
      </aside>
    </div>
  );
}
