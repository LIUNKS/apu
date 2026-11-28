import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useDemoStore } from '@/store/useDemoStore';
import { GraphSection } from './GraphSection';
import { HistorySection } from './HistorySection';
import { MetricsSection } from './MetricsSection';
import { ReputationSection } from './ReputationSection';
import { ScoreSection } from './ScoreSection';

/**
 * Panel «Vista Motor APU» (spec 06). Muestra por qué decidió el motor.
 * Solo lee del store y de metrics.json: no tiene números escritos a mano
 * ni acciones que cambien la demo, así abrirlo o cerrarlo no pierde estado.
 */
export function EngineMonitorDrawer() {
  const isMonitorOpen = useDemoStore((s) => s.isMonitorOpen);
  const setMonitorOpen = useDemoStore((s) => s.setMonitorOpen);
  const world = useDemoStore((s) => s.world);
  const demoNow = useDemoStore((s) => s.demoNow);
  const activeTransfer = useDemoStore((s) => s.activeTransfer);
  const pendingAssessment = useDemoStore((s) => s.pendingAssessment);
  const pendingRequest = useDemoStore((s) => s.pendingRequest);
  const lastReportResult = useDemoStore((s) => s.lastReportResult);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!isMonitorOpen) return;
    const previousFocus = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMonitorOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      previousFocus?.focus?.();
    };
  }, [isMonitorOpen, setMonitorOpen]);

  if (!isMonitorOpen) return null;

  // El envío que se está mirando: el activo o el que espera la Pregunta Llave.
  const assessment = activeTransfer?.assessment ?? pendingAssessment;
  const target =
    activeTransfer?.request.to ?? pendingRequest?.to ?? lastReportResult?.report.target ?? null;

  return (
    <div className="fixed inset-0 z-40 flex justify-end">
      <div className="fixed inset-0 bg-black/45" aria-hidden="true" onClick={() => setMonitorOpen(false)} />

      <aside
        id="apu-engine-drawer"
        role="dialog"
        aria-modal="true"
        aria-label="Vista Motor APU"
        className="relative z-50 flex h-full w-full flex-col border-l border-[var(--engine-border)] bg-[var(--engine-bg)] text-[var(--engine-text)] shadow-[var(--shadow-drawer)] sm:w-[480px] lg:w-[540px]"
      >
        <div className="flex items-center justify-between border-b border-[var(--engine-border)] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <img
              src="/apu-logo.svg"
              alt=""
              aria-hidden="true"
              className="h-6 w-6 rounded-md object-cover"
            />
            <h2 className="font-[family-name:var(--font-display)] text-base font-bold">Vista Motor APU</h2>
            <span className="rounded-full border border-[var(--engine-border)] bg-[var(--engine-surface)] px-2.5 py-0.5 font-[family-name:var(--font-mono)] text-[11px] text-[var(--engine-text-muted)]">
              DATOS SINTÉTICOS
            </span>
          </div>

          <Button
            ref={closeRef}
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
          <ScoreSection assessment={assessment} />
          <ReputationSection target={target} world={world} now={demoNow} />
          <GraphSection world={world} lastReportResult={lastReportResult} focus={target} />
          <HistorySection transfer={activeTransfer} now={demoNow} />
          <MetricsSection />
        </div>
      </aside>
    </div>
  );
}
