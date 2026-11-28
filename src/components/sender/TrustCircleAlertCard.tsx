import { CheckCircle2, Fingerprint, LockKeyhole, Smartphone, Users } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import type { Transfer } from '@/shared/contracts';
import { useDemoStore } from '@/store/useDemoStore';

function formatUsd(amount: number): string {
  return amount.toLocaleString('es-PE', {
    minimumFractionDigits: amount % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  });
}

/** El envío pasó por la retención de celular nuevo (aunque ya esté resuelto). */
function cameFromAtoHold(t: Transfer): boolean {
  return t.history.some((h) => h.to === 'ENFRIAMIENTO_ATO');
}

/**
 * Alertas externas a un envío retenido por celular nuevo, fuera del teléfono
 * que envía (spec 11):
 * 1. Celular habitual de Rosa (spec 12): el único que puede aprobar, o congelar.
 * 2. Círculo de Confianza (Carlos): solo puede cancelar, nunca aprobar.
 */
export function TrustCircleAlertCard() {
  const activeTransfer = useDemoStore((s) => s.activeTransfer);
  const world = useDemoStore((s) => s.world);
  const cancelAndFreeze = useDemoStore((s) => s.cancelAndFreeze);
  const approveFromUsualDevice = useDemoStore((s) => s.approveFromUsualDevice);

  if (!activeTransfer || !cameFromAtoHold(activeTransfer)) return null;

  const { amount, to, from, telemetry } = activeTransfer.request;
  const sender = world.accounts[from];
  const usualDevice = sender?.usualDevice ?? '';
  const firstName = sender?.displayName.split(' ')[0] ?? from;
  const circleMember = sender?.trustCircle[0];
  const circleName = circleMember
    ? (world.accounts[circleMember]?.displayName.split(' ')[0] ?? circleMember)
    : null;
  const state = activeTransfer.state;
  const pending = state === 'ENFRIAMIENTO_ATO';
  const amountStr = formatUsd(amount);

  return (
    <div className="flex w-full max-w-[380px] flex-col gap-3">
      <AlertShell
        icon={<Smartphone className="h-4 w-4" aria-hidden="true" />}
        title={`Celular habitual de ${firstName}`}
        subtitle={`Notificación en ${usualDevice}`}
        label={`Aprobación desde el celular habitual de ${firstName}`}
      >
        <p className="text-sm font-medium text-[var(--text-primary)]">
          Intento de enviar{' '}
          <span className="font-bold tabular-nums">${amountStr}</span> a{' '}
          <span className="font-[family-name:var(--font-mono)] text-[13px]">{to}</span>{' '}
          desde un celular nuevo{' '}
          <span className="font-[family-name:var(--font-mono)] text-[13px]">
            ({telemetry.deviceId})
          </span>
          . ¿Fuiste tú?
        </p>

        {pending ? (
          <div className="flex flex-col gap-2">
            <Button
              type="button"
              onClick={approveFromUsualDevice}
              className="min-h-12 w-full rounded-full"
            >
              <Fingerprint className="h-4 w-4" aria-hidden="true" />
              <span>Sí, fui yo</span>
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={() => cancelAndFreeze(from, usualDevice)}
              className="min-h-12 w-full rounded-full"
            >
              <LockKeyhole className="h-4 w-4" aria-hidden="true" />
              <span>No fui yo · Congelar</span>
            </Button>
          </div>
        ) : (
          <Outcome state={state} firstName={firstName} />
        )}
      </AlertShell>

      {circleName && circleMember && (
        <AlertShell
          icon={<Users className="h-4 w-4" aria-hidden="true" />}
          title="Círculo de Confianza"
          subtitle={`Aviso a ${circleName} · puede cancelar, no aprobar`}
          label="Alerta al Círculo de Confianza"
          muted
        >
          {pending ? (
            <Button
              type="button"
              variant="outline"
              onClick={() => cancelAndFreeze(circleMember)}
              className="min-h-11 w-full rounded-full border-[var(--risk-red-border)] text-[var(--risk-red-ink)]"
            >
              <LockKeyhole className="h-4 w-4" aria-hidden="true" />
              <span>Cancelar y congelar</span>
            </Button>
          ) : (
            <p className="text-xs font-medium text-[var(--text-secondary)]">
              Sin acción pendiente.
            </p>
          )}
        </AlertShell>
      )}
    </div>
  );
}

function Outcome({ state, firstName }: { state: Transfer['state']; firstName: string }) {
  const text =
    state === 'ACREDITADO'
      ? `Aprobado. El celular nuevo de ${firstName} quedó vinculado.`
      : state === 'CANCELADO_CONGELADO'
        ? `Operación cancelada. El saldo de ${firstName} está intacto.`
        : `Nadie aprobó a tiempo. El envío no salió y la plata sigue en el saldo de ${firstName}.`;
  return (
    <div
      role="status"
      className="flex items-start gap-2 rounded-xl bg-[var(--brand-primary-soft)] p-3 text-sm font-semibold text-[var(--brand-primary)]"
    >
      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <span>{text}</span>
    </div>
  );
}

function AlertShell({
  icon,
  title,
  subtitle,
  label,
  muted = false,
  children,
}: {
  icon: ReactNode;
  title: string;
  subtitle: string;
  label: string;
  muted?: boolean;
  children: ReactNode;
}) {
  return (
    <section
      role="region"
      aria-label={label}
      className="overflow-hidden rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--surface-card)] shadow-[var(--shadow-card)]"
    >
      <div
        className={
          muted
            ? 'flex items-center gap-3 border-b border-[var(--border-subtle)] bg-[var(--surface-subtle)] px-4 py-2.5 text-[var(--text-primary)]'
            : 'flex items-center gap-3 bg-[var(--brand-primary)] px-4 py-3 text-white'
        }
      >
        <span
          className={
            muted
              ? 'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--surface-card)]'
              : 'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/15'
          }
        >
          {icon}
        </span>
        <div className="min-w-0">
          <p className="font-[family-name:var(--font-display)] text-sm font-bold">{title}</p>
          <p className={muted ? 'text-xs text-[var(--text-secondary)]' : 'text-xs font-medium text-white/85'}>
            {subtitle}
          </p>
        </div>
      </div>
      <div className="space-y-3 px-4 py-3.5">{children}</div>
    </section>
  );
}
