import { CheckCircle2, LockKeyhole } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useDemoStore } from '@/store/useDemoStore';

function formatUsd(amount: number): string {
  return amount.toLocaleString('es-PE', {
    minimumFractionDigits: amount % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  });
}

/**
 * Alerta externa al Círculo de Confianza (Carlos + dispositivo habitual de Rosa).
 * Se renderiza fuera del teléfono del atacante, debajo de la Vista Destinatario
 * (spec 11). Su botón es el único CTA rojo sólido de la pantalla.
 */
export function TrustCircleAlertCard() {
  const activeTransfer = useDemoStore((s) => s.activeTransfer);
  const cancelAndFreeze = useDemoStore((s) => s.cancelAndFreeze);

  if (
    !activeTransfer ||
    (activeTransfer.state !== 'ENFRIAMIENTO_ATO' &&
      activeTransfer.state !== 'CANCELADO_CONGELADO')
  ) {
    return null;
  }

  const { amount, telemetry } = activeTransfer.request;
  const isCancelled = activeTransfer.state === 'CANCELADO_CONGELADO';

  return (
    <section
      role="region"
      aria-label="Alerta al Círculo de Confianza"
      className="w-full max-w-[380px] overflow-hidden rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--surface-card)] shadow-[var(--shadow-card)]"
    >
      <div className="flex items-center gap-3 bg-[var(--brand-primary)] px-4 py-3 text-white">
        <img
          src="/apu-logo.svg"
          alt=""
          aria-hidden="true"
          className="h-8 w-8 shrink-0 rounded-lg bg-white/10"
        />
        <div className="min-w-0">
          <p className="font-[family-name:var(--font-display)] text-sm font-bold">
            Alerta al Círculo de Confianza
          </p>
          <p className="text-xs font-medium text-white/85">
            Notificación a Carlos (Madrid) y dispositivo habitual de Rosa
          </p>
        </div>
      </div>

      <div className="space-y-3 px-4 py-3.5">
        <p className="text-sm font-medium text-[var(--text-primary)]">
          Intento de envío de{' '}
          <span className="font-bold tabular-nums">${formatUsd(amount)}</span>{' '}
          desde{' '}
          <span className="font-[family-name:var(--font-mono)] text-[13px]">
            {telemetry.deviceId}
          </span>
        </p>

        {isCancelled ? (
          <div
            role="status"
            className="flex items-start gap-2 rounded-xl bg-[var(--brand-primary-soft)] p-3 text-sm font-semibold text-[var(--brand-primary)]"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Operación cancelada. El saldo de Rosa está intacto.</span>
          </div>
        ) : (
          <Button
            type="button"
            variant="destructive"
            onClick={() => cancelAndFreeze('@carlos.madrid')}
            className="min-h-12 w-full rounded-full"
          >
            <LockKeyhole className="h-4 w-4" aria-hidden="true" />
            <span>Cancelar y congelar</span>
          </Button>
        )}
      </div>
    </section>
  );
}
