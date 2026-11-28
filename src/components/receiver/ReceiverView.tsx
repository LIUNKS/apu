import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import {
  CheckCircle2,
  Clock,
  Hourglass,
  KeyRound,
  OctagonAlert,
  ShieldAlert,
  ShieldX,
  Smartphone,
  XCircle,
  type LucideIcon,
} from 'lucide-react';
import { Badge, type BadgeProps } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { DEMO_PRESETS } from '@/engine/seed';
import type { AnswerOutcome, ApuTag, Transfer, TransferState, World } from '@/shared/contracts';
import { useDemoStore } from '@/store/useDemoStore';

/** Máximo de caracteres de la respuesta (igual que el filtro del motor). */
const MAX_ANSWER_LENGTH = 40;

interface StateMeta {
  variant: BadgeProps['variant'];
  badge: string;
  icon: LucideIcon;
}

/** Nunca solo color: cada estado lleva variante + ícono + texto. */
const STATE_META: Record<TransferState, StateMeta> = {
  ACREDITADO: { variant: 'green', badge: 'Acreditado', icon: CheckCircle2 },
  EN_RESGUARDO_VENTANA: { variant: 'amber', badge: 'En verificación', icon: Clock },
  EN_RESGUARDO_LLAVE: { variant: 'red', badge: 'Pregunta de seguridad', icon: KeyRound },
  PENDIENTE_CONFIRMACION_REMITENTE: { variant: 'amber', badge: 'Esperando confirmación', icon: Hourglass },
  ENFRIAMIENTO_ATO: { variant: 'critical', badge: 'Retenida', icon: OctagonAlert },
  NO_COMPLETADO: { variant: 'default', badge: 'No completado', icon: XCircle },
  CANCELADO_CONGELADO: { variant: 'critical', badge: 'Cancelada', icon: ShieldX },
};

function money(value: number): string {
  return `$${value.toLocaleString('es-PE', { maximumFractionDigits: 2 })}`;
}

function firstName(aputag: ApuTag, world: World): string {
  return world.accounts[aputag]?.displayName.split(' ')[0] ?? aputag;
}

/** Tiempo restante legible, siempre contra el reloj de la demo. */
function remaining(untilIso: string | undefined, now: Date): string | null {
  if (!untilIso) return null;
  const ms = Math.max(0, Date.parse(untilIso) - now.getTime());
  const min = Math.ceil(ms / 60_000);
  if (min < 60) return `${min} min`;
  return `${Math.ceil(min / 60)} h`;
}

export function ReceiverView() {
  const world = useDemoStore((s) => s.world);
  const demoNow = useDemoStore((s) => s.demoNow);
  const activeScenario = useDemoStore((s) => s.activeScenario);
  const activeTransfer = useDemoStore((s) => s.activeTransfer);
  const pendingRequest = useDemoStore((s) => s.pendingRequest);
  const submitAppeal = useDemoStore((s) => s.submitAppeal);

  const receiver: ApuTag =
    activeTransfer?.request.to ?? pendingRequest?.to ?? DEMO_PRESETS[activeScenario].to;
  const account = world.accounts[receiver];
  const isFlagged = world.graph.nodes.some((n) => n.id === receiver && n.flagged);
  const hasAppealed = world.appeals.some((a) => a.target === receiver);
  const meta = activeTransfer ? STATE_META[activeTransfer.state] : null;
  const MetaIcon = meta?.icon;

  return (
    <section aria-labelledby="receiver-heading" className="flex flex-col items-center gap-3">
      <div className="flex w-full max-w-[380px] items-center justify-between gap-3 px-1">
        <span
          id="receiver-heading"
          className="inline-flex items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3.5 py-1.5 text-xs font-semibold text-[var(--text-primary)]"
        >
          <Smartphone className="h-3.5 w-3.5 text-[var(--brand-secondary)]" aria-hidden="true" />
          Vista Destinatario
        </span>
      </div>

      <div className="apu-device-surface w-full max-w-[380px] rounded-[var(--radius-device)] border-[8px] border-[#1C2220] bg-[var(--surface-app)] p-5 shadow-[var(--shadow-device)]">
        <div className="flex items-center justify-between gap-2 pb-4">
          <div className="flex min-w-0 items-center gap-2.5">
            <img
              src="/apu-logo.svg"
              alt=""
              aria-hidden="true"
              className="h-9 w-9 shrink-0 rounded-xl shadow-xs"
            />
            <div className="min-w-0">
              <p className="text-xs font-medium text-[var(--text-secondary)]">Tu cuenta</p>
              <p className="truncate font-[family-name:var(--font-mono)] text-sm font-semibold text-[var(--text-primary)]">
                {receiver}
              </p>
            </div>
          </div>
          {meta && MetaIcon && (
            <Badge variant={meta.variant}>
              <MetaIcon className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{meta.badge}</span>
            </Badge>
          )}
        </div>

        <div className="space-y-4">
          {isFlagged && (
            <div
              role="status"
              className="flex items-start gap-2 rounded-[var(--radius-alert)] border border-[var(--border-strong)] bg-[var(--surface-subtle)] p-3 text-xs text-[var(--text-secondary)]"
            >
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <div className="flex-1 space-y-2">
                <p>Tu cuenta está en revisión por alertas de seguridad.</p>
                {hasAppealed ? (
                  <p className="font-semibold text-[var(--text-primary)]">Recibimos tu apelación.</p>
                ) : (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="apu-touch-target"
                    onClick={() => submitAppeal(receiver)}
                  >
                    Esto es un error
                  </Button>
                )}
              </div>
            </div>
          )}

          <Card>
            <CardHeader>
              <CardDescription>Saldo disponible</CardDescription>
              <CardTitle className="tabular-nums text-3xl font-extrabold tracking-tight">
                {money(account?.balance ?? 0)}
              </CardTitle>
            </CardHeader>
          </Card>

          <Card aria-live="polite">
            <CardContent className="pt-6">
              {activeTransfer ? (
                <TransferPanel key={activeTransfer.request.id} transfer={activeTransfer} world={world} now={demoNow} />
              ) : (
                <Waiting>
                  {pendingRequest
                    ? `${firstName(pendingRequest.from, world)} está preparando un envío.`
                    : 'Aún no hay envíos entrantes.'}
                </Waiting>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </section>
  );
}

function Waiting({ children }: { children: ReactNode }) {
  return <p className="text-sm text-[var(--text-secondary)]">{children}</p>;
}

function Notice({ tone, title, children }: { tone: 'green' | 'amber' | 'red' | 'critical' | 'neutral'; title: string; children?: ReactNode }) {
  const palette = {
    green: 'border-[var(--risk-green-border)] bg-[var(--risk-green-tint)] text-[var(--risk-green-ink)]',
    amber: 'border-[var(--risk-amber-border)] bg-[var(--risk-amber-tint)] text-[var(--risk-amber-ink)]',
    red: 'border-[var(--risk-red-border)] bg-[var(--risk-red-tint)] text-[var(--risk-red-ink)]',
    critical: 'border-[var(--risk-critical-border)] bg-[var(--risk-critical-tint)] text-[var(--risk-critical-ink)]',
    neutral: 'border-[var(--border-subtle)] bg-[var(--surface-subtle)] text-[var(--text-primary)]',
  }[tone];
  return (
    <div className={`space-y-1.5 rounded-[var(--radius-alert)] border p-4 ${palette}`}>
      <p className="font-semibold">{title}</p>
      {children && <div className="text-sm">{children}</div>}
    </div>
  );
}

function TransferPanel({ transfer, world, now }: { transfer: Transfer; world: World; now: Date }) {
  const sender = firstName(transfer.request.from, world);
  const amount = money(transfer.request.amount);

  switch (transfer.state) {
    case 'ACREDITADO':
      return <Notice tone="green" title={`Recibiste ${amount} de ${sender}`} />;

    case 'EN_RESGUARDO_VENTANA': {
      // Sin monto ni nada parecido a un comprobante: evita estafas con capturas.
      const left = remaining(transfer.windowEndsAt, now);
      return (
        <Notice tone="amber" title="En verificación — aún no acreditado">
          <p>No entregues nada hasta ver «Recibiste».</p>
          {left && <p className="mt-1 tabular-nums">Se resuelve en {left}.</p>}
        </Notice>
      );
    }

    case 'EN_RESGUARDO_LLAVE':
    case 'PENDIENTE_CONFIRMACION_REMITENTE':
      return <KeyQuestionForm transfer={transfer} sender={sender} amount={amount} now={now} />;

    case 'ENFRIAMIENTO_ATO':
      return (
        <Notice tone="critical" title="Operación retenida por verificación de seguridad">
          <p>Aún no acreditado.</p>
        </Notice>
      );

    case 'NO_COMPLETADO':
      return <Notice tone="neutral" title="Este envío no se completó." />;

    case 'CANCELADO_CONGELADO':
      return <Notice tone="critical" title="Operación cancelada por seguridad." />;
  }
}

function KeyQuestionForm({ transfer, sender, amount, now }: { transfer: Transfer; sender: string; amount: string; now: Date }) {
  const submitAnswer = useDemoStore((s) => s.submitAnswer);
  const [answer, setAnswer] = useState('');
  const [busy, setBusy] = useState(false);
  const [lastOutcome, setLastOutcome] = useState<AnswerOutcome | null>(null);

  const kq = transfer.keyQuestion;
  const waitingSender = transfer.state === 'PENDIENTE_CONFIRMACION_REMITENTE';
  const attemptsLeft = kq?.attemptsLeft ?? 0;
  const failed = lastOutcome === 'WRONG' || lastOutcome === 'REJECTED_INPUT';

  // Rosa rechazó la similitud y volvió a la llave: limpia el campo.
  useEffect(() => {
    if (transfer.state === 'EN_RESGUARDO_LLAVE') setAnswer('');
  }, [transfer.state, attemptsLeft]);

  if (!kq) return null;

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy || waitingSender || answer.trim().length === 0) return;
    setBusy(true);
    try {
      setLastOutcome(await submitAnswer(answer));
    } finally {
      setBusy(false);
    }
  };

  const left = remaining(kq.expiresAt, now);
  const inputId = `kq-answer-${transfer.request.id}`;
  const hintId = `${inputId}-hint`;

  return (
    <form onSubmit={onSubmit} className="space-y-3">
      <p className="text-sm text-[var(--text-primary)]">
        {sender} te envió <strong className="tabular-nums">{amount}</strong>. Para cobrarlo, responde su pregunta.
      </p>

      <div className="rounded-[var(--radius-alert)] border border-[var(--risk-red-border)] bg-[var(--risk-red-tint)] p-3">
        <label htmlFor={inputId} className="flex items-start gap-2 text-sm font-semibold text-[var(--risk-red-ink)]">
          <KeyRound className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          {kq.question}
        </label>
      </div>

      <input
        id={inputId}
        type="text"
        value={answer}
        onChange={(e) => setAnswer(e.target.value)}
        maxLength={MAX_ANSWER_LENGTH}
        autoComplete="off"
        disabled={waitingSender || busy}
        aria-describedby={hintId}
        placeholder="Tu respuesta"
        className="apu-touch-target h-11 w-full rounded-[var(--radius-input)] border border-[var(--border-strong)] bg-[var(--surface-card)] px-3 text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] disabled:opacity-60"
      />

      <div id={hintId} className="space-y-1 text-xs text-[var(--text-secondary)]">
        {waitingSender ? (
          <p className="font-semibold text-[var(--text-primary)]">Tu respuesta está siendo confirmada por {sender}.</p>
        ) : failed ? (
          // Mismo mensaje para WRONG y REJECTED_INPUT: sin pistas.
          <p role="alert" className="font-semibold text-[var(--risk-red-ink)]">
            Respuesta no válida. {attemptsLeft === 1 ? 'Te queda 1 intento.' : `Te quedan ${attemptsLeft} intentos.`}
          </p>
        ) : (
          <p>{attemptsLeft === 1 ? 'Te queda 1 intento.' : `Tienes ${attemptsLeft} intentos.`}</p>
        )}
        {left && <p className="tabular-nums">Vence en {left}.</p>}
      </div>

      <Button type="submit" className="apu-touch-target w-full" disabled={waitingSender || busy || answer.trim().length === 0}>
        {busy ? 'Verificando…' : 'Enviar respuesta'}
      </Button>
    </form>
  );
}
